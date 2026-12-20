import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { blockIfTesting } from "@/lib/test-guard";
import { bodyLimit } from "@/lib/body-limit";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { audit } from "@/lib/admin-audit";
import { sendMentoringSessionScheduledEmail } from "@/lib/email/builders";
import {
  AuthError,
  NotFoundError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AHEAD_MS = 180 * 24 * 60 * 60 * 1000;
const TZ = "Africa/Porto-Novo";

const postSchema = z
  .object({
    mentorshipId: z.string().min(1),
    scheduledAt: z.string().min(1),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

const patchSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("complete"),
      sessionId: z.string().min(1),
      notes: z.string().trim().max(500).optional(),
      summary: z.string().trim().max(2000).optional(),
      actions: z.string().trim().max(2000).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("rate"),
      sessionId: z.string().min(1),
      rating: z.number().int().min(1).max(5),
    })
    .strict(),
]);

function formatMoment(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: TZ,
  }).format(date);
}

/**
 * POST /api/account/mentoring/sessions
 * Planifie une séance (mentor du suivi uniquement).
 */
export async function POST(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;

    const rl = await rateLimit(`mentoring-session:${rateKey(req)}`, {
      capacity: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError("Trop de requêtes. Réessaie dans quelques minutes.", rl.retryAfterMs);
    }

    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const parsed = postSchema.safeParse(await parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Données invalides.",
        parsed.error.flatten(),
      );
    }

    const scheduledAt = new Date(parsed.data.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new ValidationError("Date de séance invalide.");
    }
    const now = Date.now();
    if (scheduledAt.getTime() <= now) {
      throw new ValidationError("La séance doit être planifiée dans le futur.");
    }
    if (scheduledAt.getTime() > now + MAX_AHEAD_MS) {
      throw new ValidationError("La séance doit être planifiée dans les 6 prochains mois.");
    }

    const mentorship = await db.mentorship.findFirst({
      where: {
        id: parsed.data.mentorshipId,
        mentorId: session.memberId,
        status: { in: ["ACTIVE", "PAUSED"] },
      },
      select: {
        id: true,
        mentee: { select: { firstName: true, email: true } },
        mentor: { select: { firstName: true, lastName: true } },
      },
    });
    if (!mentorship) throw new NotFoundError("Suivi de mentorat introuvable.");

    const created = await db.mentorshipSession.create({
      data: {
        mentorshipId: mentorship.id,
        scheduledAt,
        notes: parsed.data.notes,
      },
      select: { id: true, scheduledAt: true, notes: true },
    });

    await audit("mentoring.session-scheduled", "mentorship", mentorship.id, {
      sessionId: created.id,
      scheduledAt: scheduledAt.toISOString(),
    });

    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
    void sendMentoringSessionScheduledEmail({
      to: mentorship.mentee.email,
      firstName: mentorship.mentee.firstName,
      mentorName: `${mentorship.mentor.firstName}${
        mentorship.mentor.lastName ? ` ${mentorship.mentor.lastName}` : ""
      }`,
      scheduledAtLabel: formatMoment(scheduledAt),
      mentoringUrl: `${base.replace(/\/$/, "")}/dashboard/mentoring`,
    }).catch(() => {});

    return NextResponse.json({ ok: true, session: created }, { status: 201 });
  } catch (err) {
    return errorToResponse(err);
  }
}

/**
 * PATCH /api/account/mentoring/sessions
 * - { action: "complete", sessionId, notes? } : le mentor clôt une séance.
 * - { action: "rate", sessionId, rating } : le mentoré note une séance terminée.
 */
export async function PATCH(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;

    const rl = await rateLimit(`mentoring-session-update:${rateKey(req)}`, {
      capacity: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError("Trop de requêtes. Réessaie dans quelques minutes.", rl.retryAfterMs);
    }

    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const parsed = patchSchema.safeParse(await parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Données invalides.",
        parsed.error.flatten(),
      );
    }

    if (parsed.data.action === "complete") {
      const target = await db.mentorshipSession.findFirst({
        where: { id: parsed.data.sessionId, mentorship: { mentorId: session.memberId } },
        select: { id: true, mentorshipId: true, completedAt: true, scheduledAt: true },
      });
      if (!target) throw new NotFoundError("Séance introuvable.");
      if (!target.completedAt && target.scheduledAt.getTime() > Date.now()) {
        throw new ValidationError("Impossible de clôturer une séance à venir.");
      }

      const updated = await db.mentorshipSession.update({
        where: { id: target.id },
        data: {
          completedAt: target.completedAt ?? new Date(),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          ...(parsed.data.summary !== undefined ? { summary: parsed.data.summary } : {}),
          ...(parsed.data.actions !== undefined ? { actions: parsed.data.actions } : {}),
        },
        select: { id: true, completedAt: true },
      });
      await audit("mentoring.session-completed", "mentorship", target.mentorshipId, {
        sessionId: target.id,
      });
      return NextResponse.json({ ok: true, session: updated });
    }

    // rate : réservé au mentoré de la séance, une fois terminée.
    const target = await db.mentorshipSession.findFirst({
      where: {
        id: parsed.data.sessionId,
        completedAt: { not: null },
        mentorship: { menteeId: session.memberId },
      },
      select: { id: true, mentorshipId: true },
    });
    if (!target) throw new NotFoundError("Séance terminée introuvable.");

    const updated = await db.mentorshipSession.update({
      where: { id: target.id },
      data: { rating: parsed.data.rating },
      select: { id: true, rating: true },
    });
    await audit("mentoring.session-rated", "mentorship", target.mentorshipId, {
      sessionId: target.id,
      rating: parsed.data.rating,
    });
    return NextResponse.json({ ok: true, session: updated });
  } catch (err) {
    return errorToResponse(err);
  }
}
