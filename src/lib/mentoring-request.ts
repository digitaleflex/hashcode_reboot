// HASHCODE REBOOT — validation des préférences de mentorat (#287).

import { z } from "zod";
import {
  MENTORING_AVAILABILITIES,
  MENTORING_DOMAINS,
  MENTORING_FORMATS,
  MENTORING_FREQUENCIES,
} from "./mentoring-options";

export const mentoringRequestSchema = z
  .object({
    domains: z
      .array(z.enum(MENTORING_DOMAINS))
      .min(1, "Choisis au moins un domaine.")
      .max(3, "3 domaines maximum.")
      .refine((d) => new Set(d).size === d.length, "Domaines en double."),
    goals: z
      .string()
      .trim()
      .min(10, "Décris ton objectif en quelques mots (10 caractères minimum).")
      .max(500, "Objectif trop long (500 caractères maximum)."),
    availability: z.enum(MENTORING_AVAILABILITIES),
    frequency: z.enum(MENTORING_FREQUENCIES),
    format: z.enum(MENTORING_FORMATS),
  })
  .strict();

export type MentoringRequestInput = z.infer<typeof mentoringRequestSchema>;
