import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { creditReferralPoints } from "@/lib/referral";
import { toServerEventData } from "@/lib/analytics";
import { requireAdminRole, getAdminRole, checkCSRF } from "@/lib/admin-auth";
import { audit } from "@/lib/admin-audit";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { blockIfTesting } from "@/lib/test-guard";
import {
  errorToResponse,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
} from "@/lib/errors";
import {
  HANDOFF_CONTRACT_VERSION,
  handoffIdempotencyKey,
} from "@/lib/handoff";

export const runtime = "nodejs";

/**
 * POST /api/members/[id]/invite — admin marks the member as INVITED (community
 * status) and APPROVED (profile status). Records an analytics event. Returns
 * a site-tracked join link (via /api/community/join) that the admin can
 * copy/paste into a personal message — never the raw WhatsApp URL, so every
 * join is visible on the admin dashboard.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    if (!(await requireAdminRole(req, "operator"))) {
      throw new ForbiddenError("Opérateur requis.");
    }
    // CSRF protection
    if (!checkCSRF(req)) {
      throw new ForbiddenError("CSRF validation failed.");
    }
    // Anti-abus : 20 invitations par IP toutes les 10 minutes.
    const rl = await rateLimit(`admin-invite:${rateKey(req)}`, {
      capacity: 20,
      windowMs: 600000, // 10 minutes
    });
    if (!rl.ok) {
      throw new RateLimitError("Trop de requêtes. Réessaie dans quelques minutes.", rl.retryAfterMs);
    }
    const { id } = await params;
    const member = await db.member.findUnique({
      where: { id },
      select: { id: true, firstName: true, email: true, profileStatus: true, communityStatus: true, invitationStatus: true },
    });
    if (!member) {
      throw new NotFoundError("Membre introuvable.");
    }

    // Conversion atomique (#210 p2) : statut membre + trace analytics dans
    // une seule transaction — plus de membre INVITÉ sans événement (ni
    // l'inverse) en cas de panne entre les deux écritures.
    const [updated] = await db.$transaction([
      db.member.update({
        where: { id },
        data: {
          profileStatus: "APPROVED",
          communityStatus: "INVITED",
          accessLane: "immediate",
          ...(member.profileStatus !== "APPROVED" ? { approvedAt: new Date() } : {}),
          ...(member.invitationStatus === "NOT_INVITED"
            ? {
                invitationStatus: "INVITED",
                invitedAt: new Date(),
              }
            : {}),
        },
      }),
      db.analyticsEvent.create({
        data: toServerEventData({
          type: "admin_invite",
          memberId: id,
          ref: `member.invite:${id}`,
        }),
      }),
    ]);

    if (member.profileStatus !== "APPROVED") {
      await creditReferralPoints(id);
    }
    // #212 : recu d'audit SANS PII (ni email, ni nom). La cle
    // d'idempotence handoff (memberId + approvedAt) permet de dedupliquer
    // les rejouements cote operateur sans reidentifier le membre.
    void audit(
      "member.invite",
      "member",
      id,
      {
        profileStatus: "APPROVED",
        communityStatus: "INVITED",
        contractVersion: HANDOFF_CONTRACT_VERSION,
        idempotencyKey: handoffIdempotencyKey(id, updated.approvedAt ?? null),
      },
      { type: "admin", role: (await getAdminRole(req)) ?? "operator" },
    );

    const siteBase =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_URL ||
      "https://reboot.joinhashcode.com";
    const joinUrl = `${siteBase.replace(/\/$/, "")}/login?next=${encodeURIComponent("/api/community/join")}`;

    return NextResponse.json({
      ok: true,
      member: updated,
      joinUrl,
      inviteMessage:
        `Bonjour ${member.firstName}, tu fais partie des premiers membres du Reboot HASHCODE. Rejoins la communauté officielle ici :`,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}