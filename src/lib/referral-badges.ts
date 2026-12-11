/**
 * Badges de parrainage — module PUR (aucune I/O).
 *
 * Un badge est débloqué dès que le nombre de parrainages VALIDÉS atteint
 * son seuil. Les seuils vivent ici, source unique pour l'API et l'UI.
 */

export interface ReferralBadgeDefinition {
  key: string;
  label: string;
  threshold: number;
}

export interface ReferralBadge extends ReferralBadgeDefinition {
  unlocked: boolean;
}

export const REFERRAL_BADGES: readonly ReferralBadgeDefinition[] = [
  { key: "first", label: "Premier parrainage", threshold: 1 },
  { key: "connector", label: "Connecteur", threshold: 5 },
  { key: "ambassador", label: "Ambassadeur", threshold: 10 },
  { key: "legend", label: "Légende", threshold: 25 },
] as const;

/** Badges avec leur état de déblocage pour un nombre de parrainages validés. */
export function computeReferralBadges(validatedCount: number): ReferralBadge[] {
  const n = Number.isFinite(validatedCount) ? Math.max(0, Math.floor(validatedCount)) : 0;
  return REFERRAL_BADGES.map((b) => ({ ...b, unlocked: n >= b.threshold }));
}

/** Prochain badge à débloquer (ou null si tous débloqués). */
export function nextReferralBadge(validatedCount: number): ReferralBadgeDefinition | null {
  // Même normalisation que computeReferralBadges : NaN/Infini → 0, jamais
  // un « null » trompeur qui ferait croire que tous les badges sont acquis.
  const n = Number.isFinite(validatedCount) ? Math.max(0, Math.floor(validatedCount)) : 0;
  return REFERRAL_BADGES.find((b) => n < b.threshold) ?? null;
}
