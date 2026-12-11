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
  NotFoundError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    costPoints: z.number().int().min(1).max(100000).optional(),
    stock: z.number().int().min(-1).max(1000000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Aucun champ à mettre à jour.");

/** PATCH /api/admin/rewards/[id] — met à jour une récompense. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params;
    const existing = await db.reward.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Récompense introuvable.");

    const body = await parseJsonBody(req);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Données invalides.", parsed.error.flatten());
    }

    const updated = await db.reward.update({ where: { id }, data: parsed.data });
    void audit(
      "reward.update",
      "reward",
      id,
      { fields: Object.keys(parsed.data) },
      { type: "admin", role: (await getAdminRole(req)) ?? "operator" },
    ).catch(() => {});

    return NextResponse.json({ ok: true, reward: updated });
  } catch (err) {
    return errorToResponse(err);
  }
}

/** DELETE /api/admin/rewards/[id] — supprime une récompense (historique conservé, rewardId → null). */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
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

    const { id } = await params;
    const existing = await db.reward.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Récompense introuvable.");

    await db.reward.delete({ where: { id } });
    void audit(
      "reward.delete",
      "reward",
      id,
      { key: existing.key },
      { type: "admin", role: (await getAdminRole(req)) ?? "operator" },
    ).catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorToResponse(err);
  }
}
