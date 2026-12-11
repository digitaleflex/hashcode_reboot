import { NextResponse } from "next/server";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { REFERRAL_POINTS } from "@/lib/referral";
import { AuthError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const TOP_N = 10;

/**
 * GET /api/referral/leaderboard — classement des parrains.
 *
 * N'expose que le prénom (jamais l'email) et des compteurs agrégés.
 * Le rang du membre connecté est renvoyé séparément (`me`).
 */
export async function GET() {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;

    const grouped = await db.referral.groupBy({
      by: ["referrerId"],
      where: { status: "validated" },
      _count: { referrerId: true },
    });

    const counts = grouped
      .map((g) => ({ memberId: g.referrerId, validated: g._count.referrerId }))
      .sort((a, b) => b.validated - a.validated);

    // Résout les membres actifs AVANT de classer : un compte supprimé ne doit
    // ni apparaître dans le top, ni décaler les rangs affichés (le rang de
    // `me` et celui du leaderboard partagent ainsi la même liste).
    const activeMembers = await db.member.findMany({
      where: { id: { in: counts.map((c) => c.memberId) }, deletedAt: null },
      select: { id: true, firstName: true },
    });
    const nameById = new Map(activeMembers.map((m) => [m.id, m.firstName]));

    const ranked = counts.filter((c) => nameById.has(c.memberId));
    const top = ranked.slice(0, TOP_N);

    const leaderboard = top.map((t, i) => ({
      rank: i + 1,
      firstName: nameById.get(t.memberId) ?? "Membre",
      validatedCount: t.validated,
      points: t.validated * REFERRAL_POINTS,
    }));

    const myIndex = ranked.findIndex((c) => c.memberId === memberId);
    const me =
      myIndex === -1
        ? { rank: null, validatedCount: 0, points: 0 }
        : {
            rank: myIndex + 1,
            validatedCount: ranked[myIndex].validated,
            points: ranked[myIndex].validated * REFERRAL_POINTS,
          };

    return NextResponse.json({ ok: true, leaderboard, me });
  } catch (err) {
    return errorToResponse(err);
  }
}
