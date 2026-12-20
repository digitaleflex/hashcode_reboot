// HASHCODE REBOOT — options mentorat partagées UI / API (#287).
//
// Module PUR, sans import : utilisable côté client (formulaire) comme côté
// serveur (validation, admin). Les listes sont fermées pour éviter les valeurs
// libres en base.

export const MENTORING_DOMAINS = ["web", "cybersecurity", "ai"] as const;
export type MentoringDomain = (typeof MENTORING_DOMAINS)[number];

export const MENTORING_AVAILABILITIES = ["<2h", "2-5h", "5-10h", "10-15h", "15h+"] as const;
export type MentoringAvailability = (typeof MENTORING_AVAILABILITIES)[number];

export const MENTORING_FREQUENCIES = ["weekly", "biweekly", "monthly", "on_demand"] as const;
export type MentoringFrequency = (typeof MENTORING_FREQUENCIES)[number];

export const MENTORING_FORMATS = ["visio", "chat", "hybride"] as const;
export type MentoringFormat = (typeof MENTORING_FORMATS)[number];

export const MENTORING_REQUEST_STATUSES = ["PENDING", "MATCHED", "CANCELLED"] as const;
export type MentoringRequestStatus = (typeof MENTORING_REQUEST_STATUSES)[number];

export const MENTORING_DOMAIN_LABELS: Record<MentoringDomain, string> = {
  web: "Web",
  cybersecurity: "Cybersécurité",
  ai: "IA",
};

export const MENTORING_AVAILABILITY_LABELS: Record<MentoringAvailability, string> = {
  "<2h": "Moins de 2 h / semaine",
  "2-5h": "2 à 5 h / semaine",
  "5-10h": "5 à 10 h / semaine",
  "10-15h": "10 à 15 h / semaine",
  "15h+": "15 h et plus / semaine",
};

export const MENTORING_FREQUENCY_LABELS: Record<MentoringFrequency, string> = {
  weekly: "Chaque semaine",
  biweekly: "Toutes les 2 semaines",
  monthly: "Chaque mois",
  on_demand: "À la demande",
};

export const MENTORING_FORMAT_LABELS: Record<MentoringFormat, string> = {
  visio: "Visio",
  chat: "Chat",
  hybride: "Hybride",
};

/** Parse `Member.mentoringTypes` / `MentorshipRequest.domains` (JSON string[]). */
export function parseMentoringDomains(raw: string | null | undefined): MentoringDomain[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seen = new Set<MentoringDomain>();
    for (const item of value) {
      if (typeof item === "string" && (MENTORING_DOMAINS as readonly string[]).includes(item)) {
        seen.add(item as MentoringDomain);
      }
    }
    return [...seen];
  } catch {
    return [];
  }
}

/** Sérialise une liste de domaines (dédupliquée, ordre stable). */
export function serializeMentoringDomains(domains: readonly string[]): string {
  return JSON.stringify(parseMentoringDomains(JSON.stringify(domains)));
}
