/**
 * HASHCODE REBOOT — règles de maîtrise des compétences (#289).
 *
 * Logique PURE, sans I/O : la participation ne donne jamais de maîtrise.
 * Seules les preuves VALIDATED comptent, une fois par source, avec un poids
 * borné. Une preuve REJECTED n'ajoute rien mais reste visible dans l'historique.
 */

export const COMPETENCY_LEVELS = [
  "none",
  "discovered",
  "practiced",
  "validated",
  "mastered",
] as const;
export type CompetencyLevel = (typeof COMPETENCY_LEVELS)[number];

/** Seuils explicites de score cumulé (poids de preuves validées). */
export const MASTERY_THRESHOLDS = {
  discovered: 1,
  practiced: 2,
  validated: 3,
  mastered: 5,
} as const;

/** Plafond : au-delà, un gros volume ne change plus le niveau. */
export const MASTERY_MAX_SCORE = 10;

/** Poids d'une preuve borné (une activité ne vaut jamais 10 à elle seule). */
export const EVIDENCE_MIN_WEIGHT = 1;
export const EVIDENCE_MAX_WEIGHT = 3;

export interface CompetencyEvidenceLike {
  sourceType: string;
  sourceId: string;
  status: string; // VALIDATED | REJECTED
  weight?: number | null;
  createdAt?: Date | string;
  evaluatedAt?: Date | string | null;
}

export interface MasteryResult {
  level: CompetencyLevel;
  score: number;
  validatedCount: number;
  /** Sources dont la dernière preuve est un rejet (sans validation). */
  rejectedOnlyCount: number;
  reasons: string[];
}

/** Niveau correspondant à un score cumulé (règles explicites). */
export function levelForScore(score: number): CompetencyLevel {
  const n = Number.isFinite(score) ? Math.max(0, score) : 0;
  if (n >= MASTERY_THRESHOLDS.mastered) return "mastered";
  if (n >= MASTERY_THRESHOLDS.validated) return "validated";
  if (n >= MASTERY_THRESHOLDS.practiced) return "practiced";
  if (n >= MASTERY_THRESHOLDS.discovered) return "discovered";
  return "none";
}

function clampWeight(raw: number | null | undefined): number {
  const n = Number.isFinite(raw) ? Math.floor(raw as number) : EVIDENCE_MIN_WEIGHT;
  return Math.min(EVIDENCE_MAX_WEIGHT, Math.max(EVIDENCE_MIN_WEIGHT, n));
}

/**
 * Agrège des preuves en niveau de maîtrise.
 *
 * Règles :
 *  - une source (`sourceType:sourceId`) vaut au plus une fois (meilleur poids) ;
 *  - une validation historique reste acquise même si une tentative ultérieure
 *    est rejetée (récidive) ;
 *  - une source seulement rejetée ne compte pas, mais est comptée à part ;
 *  - score plafonné à MASTERY_MAX_SCORE.
 */
export function computeMastery(evidences: CompetencyEvidenceLike[]): MasteryResult {
  const validatedBySource = new Map<string, number>();
  const rejectedSources = new Set<string>();

  for (const e of evidences) {
    const key = `${e.sourceType}:${e.sourceId}`;
    const status = String(e.status ?? "").toUpperCase();
    if (status === "VALIDATED") {
      const w = clampWeight(e.weight);
      validatedBySource.set(key, Math.max(validatedBySource.get(key) ?? 0, w));
    } else if (status === "REJECTED") {
      rejectedSources.add(key);
    }
  }

  const rejectedOnly = [...rejectedSources].filter((k) => !validatedBySource.has(k));
  const rawScore = [...validatedBySource.values()].reduce((s, w) => s + w, 0);
  const score = Math.min(MASTERY_MAX_SCORE, rawScore);
  const level = levelForScore(score);

  const reasons = [
    `validated-sources=${validatedBySource.size}`,
    `rejected-only-sources=${rejectedOnly.length}`,
    `score=${score}`,
    `level=${level}`,
  ];
  if (rawScore > MASTERY_MAX_SCORE) reasons.push("score-capped");

  return {
    level,
    score,
    validatedCount: validatedBySource.size,
    rejectedOnlyCount: rejectedOnly.length,
    reasons,
  };
}

/** Libellés FR pour l'UI membre. */
export const COMPETENCY_LEVEL_LABELS: Record<CompetencyLevel, string> = {
  none: "Non évaluée",
  discovered: "Découverte",
  practiced: "Pratiquée",
  validated: "Validée",
  mastered: "Maîtrisée",
};
