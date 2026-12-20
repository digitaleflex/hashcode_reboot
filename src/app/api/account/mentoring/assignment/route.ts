import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { blockIfTesting } from "@/lib/test-guard";
import { bodyLimit } from "@/lib/body-limit";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { audit } from "@/lib/admin-audit";
import { nextMentorshipStatus } from "@/lib/mentoring";
import {
  AuthError,
  ConflictError,
  NotFoundError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    mentorshipId: z.string().min(1),
    action: z.enum(["accept", "decline"]),
  })
  .strict();

/**
 * PATCH /api/account/mentoring/assignment
 *
 * Le MENTOR confirme ou refuse une affectation proposée par un admin.
 * - accept  : PENDING → ACTIVE
 * - decline : PENDING → DECLINED et la demande du mentoré repasse PENDING
 *             (un autre mentor pourra être proposé).
 */
export async function PATCH(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;

    const rl = await rateLimit(`mentoring-assignment:${rateKey(req)}`, {
      capacity: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError("Trop de requêtes. Réessaie dans quelques minutes.", rl.retryAfterMs);
    }

    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const parsed = bodySchema.safeParse(await parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Données invalides.",
        parsed.error.flatten(),
      );
    }

    const { mentorshipId, action } = parsed.data;
    const mentorship = await db.mentorship.findFirst({
      where: { id: mentorshipId, mentorId: session.memberId },
      select: { id: true, status: true, menteeId: true },
    });
    if (!mentorship) throw new NotFoundError("Affectation introuvable.");

    const next = nextMentorshipStatus(mentorship.status, action);
    if (!next) {
      throw new ConflictError("Cette affectation a déjà été traitée.");
    }

    await db.$transaction(async (tx) => {
      await tx.mentorship.update({
        where: { id: mentorship.id },
        data: { status: next },
      });
      if (action === "decline") {
        await tx.mentorshipRequest.updateMany({
          where: {
            memberId: mentorship.menteeId,
            status: "MATCHED",
            matchedMentorshipId: mentorship.id,
          },
          data: { status: "PENDING", matchedMentorshipId: null, matchedAt: null },
        });
      }
    });

    await audit(
      action === "accept" ? "mentoring.mentor-accept" : "mentoring.mentor-decline",
      "mentorship",
      mentorship.id,
      { menteeId: mentorship.menteeId },
    );

    return NextResponse.json({ ok: true, status: next });
  } catch (err) {
    return errorToResponse(err);
  }
}
