import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { REFERRAL_POINTS } from "@/lib/referral";
import { AuthError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const TOP_N = 10;

type ReferralCount = { memberId: string; validated: number };

/**
 * Agrégat coûteux (parrain → filleuls validés), mis en cache 60 s.
 *
 * Seul cet agrégat est mis en cache : il est identique pour tous les membres.
 * La réponse complète, elle, dépend du membre connecté (rang `me`) et des
 * prénoms : elle est recalculée à chaque requête.
 */
const getReferralCounts = unstable_cache(
  async (): Promise<ReferralCount[]> => {
    const grouped = await db.referral.groupBy({
      by: ["referrerId"],
      where: { status: "validated" },
      _count: { referrerId: true },
    });

    return grouped
      .map((g) => ({ memberId: g.referrerId, validated: g._count.referrerId }))
      .sort((a, b) => b.validated - a.validated);
  },
  ["referral-leaderboard-counts"],
  { revalidate: 60, tags: ["referral-leaderboard"] },
);

/**
 * GET /api/referral/leaderboard[?limit=1-50] — classement des parrains.
 *
 * N'expose que le prénom (jamais l'email) et des compteurs agrégés.
 * Le rang du membre connecté est renvoyé séparément (`me`).
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;

    const limitParam = req.nextUrl.searchParams.get("limit");
    const rawLimit = limitParam === null ? Number.NaN : Number(limitParam);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : TOP_N;

    const counts = await getReferralCounts();

    // Résout les membres actifs AVANT de classer : un compte supprimé ne doit
    // ni apparaître dans le top, ni décaler les rangs affichés (le rang de
    // `me` et celui du leaderboard partagent ainsi la même liste).
    const activeMembers = await db.member.findMany({
      where: { id: { in: counts.map((c) => c.memberId) }, deletedAt: null },
      select: { id: true, firstName: true },
    });
    const nameById = new Map(activeMembers.map((m) => [m.id, m.firstName]));

    const ranked = counts.filter((c) => nameById.has(c.memberId));
    const top = ranked.slice(0, limit);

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

    return NextResponse.json({ ok: true, leaderboard, me, total: ranked.length });
  } catch (err) {
    return errorToResponse(err);
  }
}
