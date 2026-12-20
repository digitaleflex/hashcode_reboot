import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/account-auth";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { DISCORD_COLOR_OK, sendDiscordAlert } from "@/lib/discord";
import { exchangeReward } from "@/lib/rewards";
import { sendRewardExchangeEmail } from "@/lib/email/builders";
import {
  AuthError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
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

    const result = await exchangeReward(memberId, parsed.data.rewardId);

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

    // Confirmation membre (best-effort, jamais bloquante).
    try {
      const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
      void sendRewardExchangeEmail({
        to: memberEmail,
        firstName: memberName,
        rewardName: result.reward.name,
        costPoints: result.reward.costPoints,
        newBalance: result.newBalance,
        rewardsUrl: `${base.replace(/\/$/, "")}/dashboard/rewards`,
      }).catch(() => {});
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
