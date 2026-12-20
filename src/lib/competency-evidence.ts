/**
 * HASHCODE REBOOT — écriture des preuves de compétence (#289).
 *
 * Adaptateur DB fin : pour une activité évaluée, crée/met à jour une preuve
 * par mapping de compétence. Aucune règle de maîtrise ici (cf. competencies.ts).
 */

import { db } from "@/lib/db";

export type CompetencyActivityType = "WORKSHOP" | "SESSION" | "QUIZ" | "MISSION";
export type CompetencySourceType =
  | "WORKSHOP_SUBMISSION"
  | "QUIZ_ATTEMPT"
  | "MISSION_SUBMISSION";

export interface CompetencyTarget {
  activityType: CompetencyActivityType;
  activityId: string;
}

export interface RecordEvidenceInput {
  memberId: string;
  sourceType: CompetencySourceType;
  sourceId: string;
  status: "VALIDATED" | "REJECTED";
  targets: CompetencyTarget[];
  evaluator?: string | null;
  feedback?: string | null;
}

/**
 * Crée/met à jour les preuves des compétences mappées aux cibles.
 * Retourne le nombre de preuves écrites. Idempotent par
 * (compétence, membre, source).
 */
export async function recordCompetencyEvidence(
  input: RecordEvidenceInput,
): Promise<number> {
  const seen = new Set<string>();
  const targets = input.targets.filter((t) => {
    const key = `${t.activityType}:${t.activityId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (targets.length === 0) return 0;

  const mappings = await db.competencyActivity.findMany({
    where: {
      OR: targets.map((t) => ({
        activityType: t.activityType,
        activityId: t.activityId,
      })),
    },
    select: { competencyId: true, weight: true, criterionVersion: true },
  });
  if (mappings.length === 0) return 0;

  const now = new Date();
  await Promise.all(
    mappings.map(async (m) => {
      // Append-only : une nouvelle décision crée une ligne, sauf si la
      // dernière est identique (idempotence sans perdre l'historique).
      const latest = await db.competencyEvidence.findFirst({
        where: {
          competencyId: m.competencyId,
          memberId: input.memberId,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
        orderBy: { createdAt: "desc" },
        select: { status: true, criterionVersion: true, feedback: true },
      });
      if (
        latest &&
        latest.status === input.status &&
        latest.criterionVersion === m.criterionVersion &&
        (latest.feedback ?? null) === (input.feedback ?? null)
      ) {
        return;
      }

      await db.competencyEvidence.create({
        data: {
          competencyId: m.competencyId,
          memberId: input.memberId,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          status: input.status,
          weight: m.weight,
          evaluator: input.evaluator ?? null,
          feedback: input.feedback ?? null,
          criterionVersion: m.criterionVersion,
          evaluatedAt: now,
        },
      });
    }),
  );

  return mappings.length;
}
