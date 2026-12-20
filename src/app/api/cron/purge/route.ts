import { NextRequest, NextResponse } from "next/server";
import { isCronAuthed } from "@/lib/cron-auth";
import { db } from "@/lib/db";
import { toServerEventData } from "@/lib/analytics";
import { purgeExpired } from "@/lib/retention";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/cron/purge — purge de rétention (#153, #291).
 * Supprime les données techniques expirées (brouillons obsolètes, mesures
 * brutes > 13 mois). Ne touche jamais : AuditLog, Consent, Qualification,
 * RateLimit.
 *
 * Members inactifs (> 3 ans) : COMPTÉS par défaut (dry-run). La purge réelle
 * (soft-delete + révocation sessions/2FA) n'est activée que par
 * MEMBER_RETENTION_PURGE=1, hors test. Aucune suppression physique.
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET && !process.env.CRON_SECRET_PREVIOUS) {
    return NextResponse.json(
      { ok: false, error: "purge non configurée (CRON_SECRET manquant)" },
      { status: 401 },
    );
  }
  if (!isCronAuthed(req)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // Purge réelle des members : opt-in explicite, jamais en test.
  const isTest =
    process.env.NODE_ENV === "test" ||
    process.env.TESTING === "1" ||
    process.env.TESTING === "true";
  const memberPurgeEnabled =
    process.env.MEMBER_RETENTION_PURGE === "1" && !isTest;
  const purged = await purgeExpired(db, new Date(), {
    purgeMembers: memberPurgeEnabled,
  });
  // Heartbeat (comme event-reminders) : le dashboard détecte les passages
  // manqués via expectedEveryH. Best-effort, jamais bloquant.
  try {
    await db.analyticsEvent.create({
      data: toServerEventData({ type: "cron_purge", ref: "cron-purge" }),
    });
  } catch {
    /* ignore */
  }
  // Trace d'audit des volumes purgés (preuve de traitement RGPD).
  try {
    await db.auditLog.create({
      data: {
        actor: "system",
        action: "retention.purge",
        entityType: "system",
        metadata: JSON.stringify({ ...purged, memberPurgeEnabled }),
      },
    });
  } catch {
    /* ignore */
  }
  return NextResponse.json({ ok: true, at: new Date().toISOString(), purged });
}
