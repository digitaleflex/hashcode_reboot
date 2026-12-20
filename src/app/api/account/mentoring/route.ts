import { NextRequest, NextResponse } from "next/server";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { blockIfTesting } from "@/lib/test-guard";
import { bodyLimit } from "@/lib/body-limit";
import { audit } from "@/lib/admin-audit";
import {
  AuthError,
  ConflictError,
  NotFoundError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";
import {
  MENTORING_DOMAIN_LABELS,
  parseMentoringDomains,
  serializeMentoringDomains,
} from "@/lib/mentoring-options";
import { mentoringRequestSchema } from "@/lib/mentoring-request";
import { sendMentoringRequestReceivedEmail } from "@/lib/email/builders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/account/mentoring
 *
 * État mentorat du membre connecté :
 *  - mentorship actif (mentor, fréquence, séances)
 *  - dernière demande (PENDING/MATCHED/CANCELLED) + préférences
 *  - historique des suivis terminés
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const [mentorship, request, history, mentees] = await Promise.all([
      db.mentorship.findFirst({
        where: { menteeId: session.memberId, status: { in: ["PENDING", "ACTIVE", "PAUSED"] } },
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          status: true,
          frequency: true,
          startedAt: true,
          mentor: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              primaryDomain: true,
              profileArchetype: true,
            },
          },
          sessions: {
            orderBy: { scheduledAt: "desc" },
            take: 10,
            select: {
              id: true,
              scheduledAt: true,
              completedAt: true,
              summary: true,
              actions: true,
              notes: true,
              rating: true,
            },
          },
        },
      }),
      db.mentorshipRequest.findFirst({
        where: { memberId: session.memberId },
        orderBy: { createdAt: "desc" },
      }),
      db.mentorship.findMany({
        where: { menteeId: session.memberId, status: "ENDED" },
        orderBy: { endedAt: "desc" },
        take: 5,
        select: {
          id: true,
          frequency: true,
          startedAt: true,
          endedAt: true,
          mentor: { select: { firstName: true, lastName: true } },
        },
      }),
      // Espace mentor : les suivis où le membre accompagne quelqu'un.
      db.mentorship.findMany({
        where: { mentorId: session.memberId, status: { in: ["PENDING", "ACTIVE", "PAUSED"] } },
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          status: true,
          frequency: true,
          startedAt: true,
          mentee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              primaryDomain: true,
              profileArchetype: true,
            },
          },
          sessions: {
            orderBy: { scheduledAt: "asc" },
            take: 10,
            select: {
              id: true,
              scheduledAt: true,
              completedAt: true,
              summary: true,
              actions: true,
              notes: true,
              rating: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json(
      {
        mentorship,
        request: request
          ? { ...request, domains: parseMentoringDomains(request.domains) }
          : null,
        history,
        mentees,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}

/**
 * POST /api/account/mentoring
 *
 * Enregistre (ou met à jour) la demande de mentorat du membre :
 * domaines, objectif, disponibilité, fréquence, format. La demande reste
 * PENDING jusqu'à assignation par un operator.
 */
export async function POST(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;

    const rl = await rateLimit(`account-mentoring:${rateKey(req)}`, {
      capacity: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError(
        "Trop de demandes. Réessaie dans quelques minutes.",
        rl.retryAfterMs,
      );
    }

    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const parsed = mentoringRequestSchema.safeParse(await parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Données invalides.",
        parsed.error.flatten(),
      );
    }
    const { domains, goals, availability, frequency, format } = parsed.data;

    const active = await db.mentorship.findFirst({
      where: { menteeId: session.memberId, status: { in: ["PENDING", "ACTIVE", "PAUSED"] } },
      select: { id: true },
    });
    if (active) {
      throw new ConflictError("Tu as déjà un mentor actif.");
    }

    const request = await db.$transaction(async (tx) => {
      const existing = await tx.mentorshipRequest.findFirst({
        where: { memberId: session.memberId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });

      const data = {
        domains: serializeMentoringDomains(domains),
        goals,
        availability,
        frequency,
        format,
      };

      const saved = existing
        ? await tx.mentorshipRequest.update({ where: { id: existing.id }, data })
        : await tx.mentorshipRequest.create({
            data: { memberId: session.memberId, ...data },
          });

      // Maintient les champs historiques du Member (leads / matching admin)
      // synchronisés avec la demande explicite du membre.
      await tx.member.update({
        where: { id: session.memberId },
        data: {
          mentoringInterest: "yes",
          mentoringFrequency: frequency,
          mentoringDomain: domains[0],
        },
      });

      return saved;
    });

    await audit("mentoring.request", "member", session.memberId, {
      domains,
      availability,
      frequency,
      format,
      requestId: request.id,
    });

    // Confirmation best-effort : une panne email ne casse pas la demande.
    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
    void sendMentoringRequestReceivedEmail({
      to: session.member.email,
      firstName: session.member.firstName,
      domains: domains.map((d) => MENTORING_DOMAIN_LABELS[d]).join(", "),
      goals,
      dashboardUrl: `${base.replace(/\/$/, "")}/dashboard/mentoring`,
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      request: { ...request, domains: parseMentoringDomains(request.domains) },
    });
  } catch (err) {
    return errorToResponse(err);
  }
}

/**
 * DELETE /api/account/mentoring
 *
 * Annule la demande PENDING du membre. Idempotent si aucune demande.
 */
export async function DELETE(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;

    const rl = await rateLimit(`account-mentoring-cancel:${rateKey(req)}`, {
      capacity: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError(
        "Trop de requêtes. Réessaie dans quelques minutes.",
        rl.retryAfterMs,
      );
    }

    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const pending = await db.mentorshipRequest.findFirst({
      where: { memberId: session.memberId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (!pending) {
      return NextResponse.json({ ok: true, cancelled: false });
    }

    await db.mentorshipRequest.update({
      where: { id: pending.id },
      data: { status: "CANCELLED" },
    });
    await audit("mentoring.request-cancel", "member", session.memberId, {
      requestId: pending.id,
    });

    return NextResponse.json({ ok: true, cancelled: true });
  } catch (err) {
    if (err instanceof Error && err.message.includes("introuvable")) {
      return errorToResponse(new NotFoundError("Demande introuvable."));
    }
    return errorToResponse(err);
  }
}
