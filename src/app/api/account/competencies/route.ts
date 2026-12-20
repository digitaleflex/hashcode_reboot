import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { computeMastery, type CompetencyEvidenceLike } from "@/lib/competencies";
import { AuthError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/account/competencies
 *
 * Acquis du membre connecté : compétences prouvées (preuves validées/rejetées),
 * niveau de maîtrise calculé par les règles pures de `lib/competencies`.
 * Jamais d'exposition publique : la route exige la session.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");

    const evidences = await db.competencyEvidence.findMany({
      where: { memberId: session.member.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        sourceType: true,
        sourceId: true,
        status: true,
        weight: true,
        feedback: true,
        criterionVersion: true,
        evaluatedAt: true,
        createdAt: true,
        competency: {
          select: {
            key: true,
            label: true,
            domain: true,
            skill: true,
            level: true,
            evidenceCriteria: true,
          },
        },
      },
    });

    const groups = new Map<
      string,
      {
        competency: (typeof evidences)[number]["competency"];
        evidences: {
          id: string;
          sourceType: string;
          sourceId: string;
          status: string;
          weight: number;
          feedback: string | null;
          criterionVersion: string;
          evaluatedAt: Date | null;
          createdAt: Date;
        }[];
      }
    >();

    for (const e of evidences) {
      const key = e.competency.key;
      const group = groups.get(key) ?? { competency: e.competency, evidences: [] };
      group.evidences.push({
        id: e.id,
        sourceType: e.sourceType,
        sourceId: e.sourceId,
        status: e.status,
        weight: e.weight,
        feedback: e.feedback,
        criterionVersion: e.criterionVersion,
        evaluatedAt: e.evaluatedAt,
        createdAt: e.createdAt,
      });
      groups.set(key, group);
    }

    const competencies = [...groups.values()]
      .map((g) => ({
        ...g.competency,
        mastery: computeMastery(g.evidences satisfies CompetencyEvidenceLike[]),
        evidences: g.evidences,
      }))
      .sort((a, b) => b.mastery.score - a.mastery.score || a.label.localeCompare(b.label));

    return NextResponse.json(
      { competencies },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}
