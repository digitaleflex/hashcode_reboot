import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { DISCORD_COLOR_OK, sendDiscordAlert } from "@/lib/discord";
import {
  AuthError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
  AppError,
} from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const bodySchema = z.object({
  rewardId: z.string().min(1).max(40),
});

/**
 * POST /api/rewards/exchange — échange des points contre une récompense.
 * Transaction atomique : vérification solde + stock + décrément + écriture
 * ledger en une seule transaction (pas de double dépense en cas de
 * double-clic).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;
    const memberEmail = session.member.email;
    const memberName = session.member.firstName;

    const rl = await rateLimit(`reward-exchange:${rateKey(req)}`, {
      capacity: 10,
      windowMs: 600_000,
    });
    if (!rl.ok) throw new RateLimitError("Trop de tentatives.", rl.retryAfterMs);

    const body = await parseJsonBody(req);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Données invalides.", parsed.error.flatten());
    }

    const result = await db.$transaction(async (tx) => {
      // Sérialise les échanges concurrents du MÊME membre : sans ce verrou,
      // deux transactions pourraient lire le même solde et toutes deux créer
      // une dépense → solde négatif. Le stock est déjà protégé par updateMany.
      await tx.$queryRaw`SELECT id FROM "Member" WHERE id = ${memberId} FOR UPDATE`;

      const reward = await tx.reward.findUnique({
        where: { id: parsed.data.rewardId },
      });
      if (!reward || !reward.isActive) {
        throw new AppError("Récompense indisponible.", { status: 404, code: "NOT_FOUND" });
      }
      if (reward.stock === 0) {
        throw new AppError("Récompense épuisée.", { status: 409, code: "OUT_OF_STOCK" });
      }

      const agg = await tx.pointsLedger.aggregate({
        where: { memberId },
        _sum: { delta: true },
      });
      const balance = agg._sum.delta ?? 0;
      if (balance < reward.costPoints) {
        throw new AppError("Solde insuffisant.", { status: 409, code: "INSUFFICIENT_BALANCE" });
      }

      if (reward.stock > 0) {
        const updated = await tx.reward.updateMany({
          where: { id: reward.id, stock: { gt: 0 } },
          data: { stock: { decrement: 1 } },
        });
        if (updated.count === 0) {
          throw new AppError("Récompense épuisée.", { status: 409, code: "OUT_OF_STOCK" });
        }
      }

      const entry = await tx.pointsLedger.create({
        data: {
          memberId,
          delta: -reward.costPoints,
          reason: "reward_exchange",
          rewardId: reward.id,
        },
      });

      const newAgg = await tx.pointsLedger.aggregate({
        where: { memberId },
        _sum: { delta: true },
      });

      return {
        reward,
        entryId: entry.id,
        newBalance: newAgg._sum.delta ?? 0,
      };
    });

    // Notification admin (best-effort, jamais bloquante).
    try {
      await sendDiscordAlert({
        title: "Récompense échangée",
        description:
          `${memberName} (${memberEmail}) a échangé « ${result.reward.name} » ` +
          `pour ${result.reward.costPoints} points. Nouveau solde : ${result.newBalance}.`,
        color: DISCORD_COLOR_OK,
      });
    } catch {
      /* ignore */
    }

    return NextResponse.json({
      ok: true,
      reward: { key: result.reward.key, name: result.reward.name },
      newBalance: result.newBalance,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
