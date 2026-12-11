import { NextResponse } from "next/server";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { AuthError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/rewards — catalogue actif + solde du membre connecté. */
export async function GET() {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;

    const [rewards, agg] = await Promise.all([
      db.reward.findMany({
        where: { isActive: true, OR: [{ stock: -1 }, { stock: { gt: 0 } }] },
        orderBy: { costPoints: "asc" },
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          costPoints: true,
          stock: true,
        },
      }),
      db.pointsLedger.aggregate({
        where: { memberId },
        _sum: { delta: true },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      balance: agg._sum.delta ?? 0,
      rewards,
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
