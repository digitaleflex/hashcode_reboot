import { z } from "zod";

/** Quota métier : 3 éditions Tier2 / 30 jours glissants. */
export const PROFILE_EDIT_WINDOW_MS = 30 * 24 * 3600 * 1000;
export const PROFILE_EDIT_LIMIT = 3;

export const TIER1_KEYS = [
  "lastName",
  "phone",
  "city",
  "gender",
  "threeMonthGoal",
] as const;
export type Tier1Key = (typeof TIER1_KEYS)[number];

export const TIER2_KEYS = [
  "primaryDomain",
  "level",
  "goal",
  "goalSituation",
  "goalProjectStage",
  "availability",
  "availabilityTimes",
  "learningStyle",
  "mentoringInterest",
  "mentoringMaybeReason",
  "mentoringTypes",
  "mentoringFrequency",
  "mentoringDomain",
  "budgetRange",
] as const;
export type Tier2Key = (typeof TIER2_KEYS)[number];

export const tier2Schema = z
  .object({
    primaryDomain: z.enum(["web", "cybersecurity", "ai"]).optional(),
    level: z.enum(["beginner", "practicing", "autonomous", "advanced"]).optional(),
    goal: z
      .enum(["project", "employment", "freelance", "upskill", "business", "career", "other"])
      .optional(),
    goalSituation: z.string().trim().max(40).optional(),
    goalProjectStage: z.string().trim().max(40).optional(),
    availability: z.enum(["<2h", "2-5h", "5-10h", "10-15h", "15h+"]).optional(),
    availabilityTimes: z.string().trim().max(80).optional(),
    learningStyle: z.enum(["practice", "path", "group", "mentor", "project"]).optional(),
    mentoringInterest: z.enum(["no", "maybe", "yes"]).optional(),
    mentoringMaybeReason: z.string().trim().max(280).optional(),
    mentoringTypes: z.array(z.string().max(40)).max(6).optional(),
    mentoringFrequency: z.string().trim().max(40).optional(),
    mentoringDomain: z.string().trim().max(60).optional(),
    budgetRange: z
      .enum(["<2500", "2500-5000", "5000-10000", "10000-20000", "20000-30000", ">30000", "unknown", "not_now"])
      .optional(),
  })
  .superRefine((val: Record<string, unknown>, ctx: { addIssue: (i: { path: (string | number)[]; code: string; message: string }) => void }) => {
    const mentoring = val["mentoringInterest"];
    const budget = val["budgetRange"];
    if (
      mentoring !== "yes" &&
      mentoring !== "maybe" &&
      budget !== undefined &&
      budget !== "not_now" &&
      budget !== "unknown"
    ) {
      ctx.addIssue({
        path: ["budgetRange"],
        code: "custom",
        message: "Ne devrait pas être défini sans intérêt mentorat",
      });
    }
    const goal = val["goal"];
    if (
      (goal === "project" || goal === "business") &&
      val["goalSituation"] !== undefined
    ) {
      ctx.addIssue({
        path: ["goalSituation"],
        code: "custom",
        message: "Situation réservée aux objectifs emploi/carrière.",
      });
    }
    if (
      (goal === "employment" || goal === "career") &&
      val["goalProjectStage"] !== undefined
    ) {
      ctx.addIssue({
        path: ["goalProjectStage"],
        code: "custom",
        message: "Étape projet réservée aux objectifs projet/activité.",
      });
    }
  });

const tier1Schema = z.object({
  lastName: z.string().trim().max(60).optional(),
  phone: z
    .string()
    .trim()
    .max(40)
    .regex(
      /^$|^\+?[0-9][0-9\s\-()]{6,30}$/,
      "Numéro WhatsApp invalide (format international : +229 ...)",
    )
    .optional(),
  city: z.string().trim().max(80).optional(),
  gender: z
    .enum(["male", "female", "other", "prefer_not_say"])
    .nullable()
    .optional(),
  threeMonthGoal: z
    .string()
    .trim()
    .min(4, "Objectif trop court (4 caractères minimum)")
    .max(280, "Objectif trop long (280 caractères maximum)")
    .optional(),
});

/** Schéma d'édition : Tier1 + Tier2 partiels, strict (email/firstName/country rejetés). */
export const accountProfileUpdateSchema = tier1Schema
  .merge(tier2Schema)
  .strict();

export type AccountProfileUpdate = z.infer<typeof accountProfileUpdateSchema>;

/** Normalise les champs Tier2 pour éviter les états incohérents. */
export function normalizeTier2(
  input: Partial<Record<Tier2Key, unknown>>,
): Partial<Record<Tier2Key, unknown>> {
  const out: Partial<Record<Tier2Key, unknown>> = { ...input };
  if (input["mentoringInterest"] !== undefined) {
    const m = input["mentoringInterest"];
    if (m === "no") {
      out["mentoringMaybeReason"] =
        input["mentoringMaybeReason"] !== undefined
          ? input["mentoringMaybeReason"]
          : null;
      // Explicitement nullifiés quand l'intérêt retombe à "no".
      (out as Record<string, unknown>)["mentoringTypes"] =
        input["mentoringTypes"] !== undefined ? input["mentoringTypes"] : null;
      out["mentoringFrequency"] =
        input["mentoringFrequency"] !== undefined
          ? input["mentoringFrequency"]
          : null;
      out["mentoringDomain"] =
        input["mentoringDomain"] !== undefined ? input["mentoringDomain"] : null;
      out["budgetRange"] =
        input["budgetRange"] !== undefined ? input["budgetRange"] : null;
    } else if (m === "maybe") {
      if (input["mentoringTypes"] === undefined)
        (out as Record<string, unknown>)["mentoringTypes"] = null;
      if (input["mentoringFrequency"] === undefined)
        out["mentoringFrequency"] = null;
      if (input["mentoringDomain"] === undefined) out["mentoringDomain"] = null;
    }
  }
  if (input["goal"] !== undefined) {
    const g = input["goal"];
    if (g === "project" || g === "business") {
      if (input["goalSituation"] === undefined) out["goalSituation"] = null;
    } else if (g === "employment" || g === "career") {
      if (input["goalProjectStage"] === undefined)
        out["goalProjectStage"] = null;
    }
  }
  return out;
}

/** Convertit les champs Tier2 (réponses) → payload Prisma (JSON encodé). */
export function toPrismaTier2(
  input: Partial<Record<Tier2Key, unknown>>,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue;
    if (k === "mentoringTypes") {
      if (v === null) data[k] = JSON.stringify([]);
      else if (Array.isArray(v)) data[k] = JSON.stringify(v);
      continue;
    }
    data[k] = v;
  }
  return data;
}

/** Statut quota à partir des timestamps < fenêtre. Pur, testable. */
export function getQuotaStatus(
  recent: Date[],
  now: Date = new Date(),
): { used: number; remaining: number; nextAllowedAt: string | null } {
  const since = now.getTime() - PROFILE_EDIT_WINDOW_MS;
  const inWindow = recent
    .filter((d) => d.getTime() >= since)
    .sort((a, b) => a.getTime() - b.getTime());
  const used = inWindow.length;
  if (used >= PROFILE_EDIT_LIMIT) {
    const next = new Date(inWindow[0].getTime() + PROFILE_EDIT_WINDOW_MS);
    return { used, remaining: 0, nextAllowedAt: next.toISOString() };
  }
  return {
    used,
    remaining: PROFILE_EDIT_LIMIT - used,
    nextAllowedAt: null,
  };
}
