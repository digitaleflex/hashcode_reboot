import { NextRequest, NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { computeMastery, type CompetencyEvidenceLike } from "@/lib/competencies";
import { ForbiddenError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/competencies[?memberId=…] — référentiel + acquis d'un membre.
 *
 * AUTH : admin operator. Lecture seule.
 */
export async function GET(req: NextRequest) {
  try {
    if (!(await requireAdminRole(req, "operator"))) {
      throw new ForbiddenError("Accès refusé.");
    }

    const memberId = req.nextUrl.searchParams.get("memberId");

    const competencies = await db.competency.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ domain: "asc" }, { skill: "asc" }, { key: "asc" }],
      select: {
        id: true,
        key: true,
        domain: true,
        skill: true,
        label: true,
        description: true,
        level: true,
        evidenceCriteria: true,
        _count: { select: { mappings: true, evidences: true } },
      },
    });

    let member: {
      id: string;
      firstName: string;
      email: string;
      competencies: unknown[];
    } | null = null;

    if (memberId) {
      const [profile, evidences] = await Promise.all([
        db.member.findUnique({
          where: { id: memberId },
          select: { id: true, firstName: true, email: true },
        }),
        db.competencyEvidence.findMany({
          where: { memberId },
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
            competency: { select: { key: true, label: true, domain: true, skill: true } },
          },
        }),
      ]);

      if (profile) {
        const groups = new Map<string, typeof evidences>();
        for (const e of evidences) {
          const list = groups.get(e.competency.key) ?? [];
          list.push(e);
          groups.set(e.competency.key, list);
        }
        member = {
          ...profile,
          competencies: [...groups.values()].map((list) => ({
            ...list[0].competency,
            mastery: computeMastery(list satisfies CompetencyEvidenceLike[]),
            evidences: list,
          })),
        };
      }
    }

    return NextResponse.json({ competencies, member });
  } catch (err) {
    return errorToResponse(err);
  }
}
