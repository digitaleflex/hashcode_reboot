/**
 * Règles métier du parrainage et de l'échange de récompenses.
 *
 * Module PUR (aucun import, aucune I/O) : les décisions sont testables
 * sans base de données et réutilisées par les routes API.
 */

// ────────────────────────────────────────────────────────────────
// Attribution des points de parrainage
// ────────────────────────────────────────────────────────────────

export type ReferralCreditReason =
  | "SELF_REFERRAL"
  | "REFERRAL_NOT_PENDING"
  | "REFEREE_NOT_APPROVED";

export type ReferralCreditDecision =
  | { ok: true }
  | { ok: false; reason: ReferralCreditReason };

/**
 * Peut-on créditer les points d'un parrainage ?
 *
 * Règles :
 * - un membre ne peut jamais se parrainer lui-même (défense en profondeur,
 *   même si la création du lien refuse déjà `ref === nouvel id`) ;
 * - seuls les parrainages `pending` sont créditables : un lien déjà
 *   `validated` ne doit jamais produire une seconde attribution, et un
 *   lien `rejected` ne doit jamais en produire une ;
 * - le filleul doit être APPROVED (le crédit ne doit pas dépendre du seul
 *   fait que l'appelant ait invoqué la fonction).
 */
export function canCreditReferral(input: {
  referrerId: string;
  refereeId: string;
  referralStatus: string;
  refereeProfileStatus: string;
}): ReferralCreditDecision {
  if (!input.referrerId || input.referrerId === input.refereeId) {
    return { ok: false, reason: "SELF_REFERRAL" };
  }
  if (input.referralStatus !== "pending") {
    return { ok: false, reason: "REFERRAL_NOT_PENDING" };
  }
  if (input.refereeProfileStatus !== "APPROVED") {
    return { ok: false, reason: "REFEREE_NOT_APPROVED" };
  }
  return { ok: true };
}

// ────────────────────────────────────────────────────────────────
// Échange de points contre une récompense
// ────────────────────────────────────────────────────────────────

export type ExchangeReason =
  | "REWARD_INACTIVE"
  | "OUT_OF_STOCK"
  | "INSUFFICIENT_BALANCE";

export type ExchangeDecision =
  | { ok: true }
  | { ok: false; reason: ExchangeReason };

/**
 * Peut-on échanger cette récompense avec ce solde ?
 *
 * `stock === -1` signifie « illimité » (convention du modèle Reward) ; tout
 * autre stock négatif ou nul est traité comme épuisé. Le solde peut être
 * négatif (données historiques) : il est alors simplement insuffisant.
 *
 * ⚠️ Cette fonction ne remplace pas la transaction : la route verrouille la
 * ligne membre puis relit le solde avant d'appeler la décision, pour que
 * deux échanges simultanés ne dépensent pas les mêmes points.
 */
export function canExchangeReward(input: {
  isActive: boolean;
  stock: number;
  costPoints: number;
  balance: number;
}): ExchangeDecision {
  if (!input.isActive) return { ok: false, reason: "REWARD_INACTIVE" };
  if (input.stock !== -1 && input.stock <= 0) {
    return { ok: false, reason: "OUT_OF_STOCK" };
  }
  if (input.balance < input.costPoints) {
    return { ok: false, reason: "INSUFFICIENT_BALANCE" };
  }
  return { ok: true };
}
