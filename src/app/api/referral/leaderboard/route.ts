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
 *
 * `unstable_cache` fonctionne dans une route `force-dynamic` : le cache
 * incrémental est disponible au moment de la requête (même usage que
 * `/api/workshops`). En cas de contexte sans cache incrémental, l'appel
 * échouerait explicitement plutôt que de servir des données périmées.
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
 * GET /api/referral/leaderboard — classement des parrains.
 *
 * N'expose que le prénom (jamais l'email) et des compteurs agrégés.
 * Le rang du membre connecté est renvoyé séparément (`me`).
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;

    const rawLimit = Number(req.nextUrl.searchParams.get("limit"));
    const limit = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : TOP_N;

    const counts = await getReferralCounts();

    const top = counts.slice(0, limit);
    const topMembers = await db.member.findMany({
      where: { id: { in: top.map((t) => t.memberId) }, deletedAt: null },
      select: { id: true, firstName: true },
    });
    const nameById = new Map(topMembers.map((m) => [m.id, m.firstName]));

    const leaderboard = top
      .filter((t) => nameById.has(t.memberId))
      .map((t, i) => ({
        rank: i + 1,
        firstName: nameById.get(t.memberId) ?? "Membre",
        validatedCount: t.validated,
        points: t.validated * REFERRAL_POINTS,
      }));

    const myIndex = counts.findIndex((c) => c.memberId === memberId);
    const me =
      myIndex === -1
        ? { rank: null, validatedCount: 0, points: 0 }
        : {
            rank: myIndex + 1,
            validatedCount: counts[myIndex].validated,
            points: counts[myIndex].validated * REFERRAL_POINTS,
          };

    return NextResponse.json({ ok: true, leaderboard, me, total: counts.length });
  } catch (err) {
    return errorToResponse(err);
  }
}
