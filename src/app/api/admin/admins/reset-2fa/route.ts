import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkCSRF, getAdminIdentity, requireAdminRole } from "@/lib/admin-auth";
import { normalizeAdminRole } from "@/lib/admin-roles";
import { db } from "@/lib/db";
import { blockIfTesting } from "@/lib/test-guard";
import { rateLimit, rateKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({ memberId: z.string().min(1) }).strict();

/**
 * POST /api/admin/admins/reset-2fa
 *
 * Parcours de récupération : un operator réinitialise la 2FA d'un AUTRE admin
 * (secret TOTP supprimé, `twoFactorEnabled=false`). Jamais sur soi-même :
 * on utilise ses codes de secours. Action auditée.
 */
export async function POST(req: NextRequest) {
  if (!checkCSRF(req)) {
    return NextResponse.json({ error: "CSRF validation failed." }, { status: 403 });
  }
  if (!(await requireAdminRole(req, "operator"))) {
    return NextResponse.json({ error: "FORBIDDEN", code: "FORBIDDEN" }, { status: 403 });
  }
  const blocked = blockIfTesting();
  if (blocked) return blocked;

  const rl = await rateLimit(`admin-reset-2fa:${rateKey(req)}`, {
    capacity: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.ok) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const actor = await getAdminIdentity(req);

  try {
    const target = await db.member.findUnique({
      where: { id: parsed.data.memberId },
      select: { id: true, email: true, adminRole: true, deletedAt: true },
    });
    if (!target || target.deletedAt || !normalizeAdminRole(target.adminRole)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (target.email.toLowerCase() === actor.trim().toLowerCase()) {
      return NextResponse.json(
        {
          error: "SELF_RESET",
          code: "SELF_RESET",
          message: "Utilise tes codes de secours pour ta propre 2FA.",
        },
        { status: 409 },
      );
    }

    const user = await db.user.findUnique({
      where: { email: target.email },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    await db.$transaction([
      db.twoFactor.deleteMany({ where: { userId: user.id } }),
      db.user.update({
        where: { id: user.id },
        data: { twoFactorEnabled: false },
      }),
      db.auditLog.create({
        data: {
          actor,
          action: "admin.2fa-reset",
          entityType: "member",
          entityId: target.id,
          metadata: JSON.stringify({ email: target.email }),
        },
      }),
      // Le secret est supprimé : on coupe aussi les sessions ouvertes pour
      // forcer un nouveau login + ré-enrôlement.
      db.session.deleteMany({ where: { user: { email: target.email } } }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
}
