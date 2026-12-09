import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminRole, getAdminRole, checkCSRF } from "@/lib/admin-auth";
import { audit } from "@/lib/admin-audit";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { blockIfTesting } from "@/lib/test-guard";
import { bodyLimit } from "@/lib/body-limit";
import {
  ForbiddenError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const createSchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_-]+$/, "Clé invalide (minuscules, chiffres, - et _)."),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().default(""),
  costPoints: z.number().int().min(1).max(100000),
  stock: z.number().int().min(-1).max(1000000).optional().default(-1),
  isActive: z.boolean().optional().default(true),
});

/**
 * GET /api/admin/rewards — catalogue complet + historique des échanges.
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await requireAdminRole(req, "viewer"))) {
      throw new ForbiddenError("Accès refusé.");
    }
    const rl = await rateLimit(`admin-rewards-list:${rateKey(req)}`, {
      capacity: 120,
      windowMs: 60_000,
    });
    if (!rl.ok) throw new RateLimitError("Trop de requêtes.", rl.retryAfterMs);

    const [rewards, exchanges] = await Promise.all([
      db.reward.findMany({ orderBy: { costPoints: "asc" } }),
      db.pointsLedger.findMany({
        where: { reason: "reward_exchange" },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          member: { select: { firstName: true, email: true } },
          reward: { select: { key: true, name: true } },
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      rewards,
      exchanges: exchanges.map((e) => ({
        id: e.id,
        createdAt: e.createdAt,
        delta: e.delta,
        memberName: e.member.firstName,
        memberEmail: e.member.email,
        rewardKey: e.reward?.key ?? null,
        rewardName: e.reward?.name ?? null,
      })),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}

/** POST /api/admin/rewards — crée une récompense. */
export async function POST(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;
    if (!(await requireAdminRole(req, "operator"))) {
      throw new ForbiddenError("Opérateur requis.");
    }
    if (!checkCSRF(req)) {
      throw new ForbiddenError("CSRF validation failed.");
    }
    const rl = await rateLimit(`admin-rewards-write:${rateKey(req)}`, {
      capacity: 30,
      windowMs: 60_000,
    });
    if (!rl.ok) throw new RateLimitError("Trop de requêtes.", rl.retryAfterMs);

    const body = await parseJsonBody(req);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Données invalides.", parsed.error.flatten());
    }

    const created = await db.reward.create({ data: parsed.data });
    void audit("reward.create", "reward", created.id, { key: created.key }, { type: "admin", role: (await getAdminRole(req)) ?? "operator" }).catch(() => {});

    return NextResponse.json({ ok: true, reward: created }, { status: 201 });
  } catch (err) {
    return errorToResponse(err);
  }
}
