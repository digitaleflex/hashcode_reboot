/**
 * HASHCODE REBOOT — Boucle comportementale (M5).
 *
 * Transforme l'activité observée en `ObservedSignals` consommés par
 * `buildLayeredProfile` (M2) : OBSERVE → RE-SCORE.
 *
 * Deux couches :
 *  - `toObservedSignals` : pure, déterministe, testée (compteurs → signaux) ;
 *  - `loadObservedSignals` : adaptateur DB fin (requêtes minimales, select
 *    restreints). Toute erreur remonte à l'appelant.
 *
 * Aucune migration, aucune écriture : lecture seule.
 */

import { db } from "@/lib/db";
import type { ObservedSignals } from "@/lib/profiling/layers";

/** Compteurs bruts lus en base (entrée de la fonction pure). */
export interface ObservedSignalInput {
  workshopsStarted: number;
  workshopsCompleted: number;
  /** RSVP « going » : engagement, pas une compétence validée. */
  eventsJoined: number;
  /** Présence vérifiée (0 si aucune source d'assiduité). */
  eventsAttended?: number;
  /** Quiz réussis. */
  quizzesPassed?: number;
  /** Missions approuvées. */
  missionsApproved?: number;
  /** Compétences validées par le référentiel (#289). */
  competenciesValidated?: number;
  mentoringRequested: boolean;
  invitationClicks: number;
  invitationAccepted: boolean;
  invitationSent: boolean;
  /** Domaines d'activités VÉRIFIÉES (atelier terminé, mission approuvée…). */
  domainActivity?: (string | null | undefined)[];
  /** ISO dates d'activité (toutes sources confondues), pour lastActivityAt. */
  activityDates: (string | Date | null | undefined)[];
}

const VALID_DOMAINS = ["web", "cybersecurity", "ai"] as const;

/** Domaine dominant d'une liste d'activités vérifiées (null si vide). */
function dominantDomain(
  activity: (string | null | undefined)[],
): string | undefined {
  const counts = new Map<string, number>();
  for (const raw of activity) {
    const domain = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    if (!(VALID_DOMAINS as readonly string[]).includes(domain)) continue;
    counts.set(domain, (counts.get(domain) ?? 0) + 1);
  }
  if (counts.size === 0) return undefined;
  // Départage déterministe : ordre canonique des domaines.
  return [...VALID_DOMAINS]
    .filter((d) => counts.has(d))
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0];
}

/** Normalise des compteurs bruts en signaux observés (pure). */
export function toObservedSignals(input: ObservedSignalInput): ObservedSignals {
  const norm = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

  const dates = input.activityDates
    .map((d) => (d instanceof Date ? d : d ? new Date(d) : null))
    .filter((d): d is Date => d instanceof Date && !Number.isNaN(d.getTime()))
    .map((d) => d.toISOString())
    .sort();
  const lastActivityAt = dates.length > 0 ? dates[dates.length - 1] : null;

  const recosAccepted =
    input.invitationAccepted || input.invitationClicks > 0
      ? Math.max(1, norm(input.invitationClicks))
      : 0;
  const recosIgnored =
    input.invitationSent && !input.invitationAccepted && input.invitationClicks === 0
      ? 1
      : 0;

  return {
    workshopsStarted: norm(input.workshopsStarted),
    workshopsCompleted: norm(input.workshopsCompleted),
    eventsJoined: norm(input.eventsJoined),
    eventsAttended: norm(input.eventsAttended ?? 0),
    quizzesPassed: norm(input.quizzesPassed ?? 0),
    missionsApproved: norm(input.missionsApproved ?? 0),
    competenciesValidated: norm(input.competenciesValidated ?? 0),
    mentoringRequested: input.mentoringRequested,
    recosAccepted,
    recosIgnored,
    lastActivityAt,
    observedDominantDomain: dominantDomain(input.domainActivity ?? []),
  };
}

/**
 * Charge les signaux observés d'un membre (lecture seule).
 * Requêtes minimales, champs restreints, en parallèle.
 */
export async function loadObservedSignals(
  memberId: string,
): Promise<ObservedSignals> {
  const [member, enrollments, rsvps, submissions, quizzes, missions, mentorships, competencyEvidences] =
    await Promise.all([
      db.member.findUnique({
        where: { id: memberId },
        select: {
          invitedAt: true,
          acceptedAt: true,
          joinedAt: true,
          invitationClicks: true,
          mentorContactedAt: true,
        },
      }),
      db.workshopEnrollment.findMany({
        where: { memberId },
        select: {
          status: true,
          enrolledAt: true,
          workshop: { select: { domain: true } },
        },
      }),
      db.eventRsvp.findMany({
        where: { memberId, status: "going" },
        select: { createdAt: true, event: { select: { domain: true } } },
      }),
      db.workshopSubmission.findMany({
        where: { memberId, status: "APPROVED" },
        select: { submittedAt: true },
      }),
      db.workshopQuizAttempt.findMany({
        where: { memberId, passed: true },
        select: { submittedAt: true },
      }),
      db.missionSubmission.findMany({
        where: { memberId, status: "APPROVED" },
        select: { submittedAt: true, mission: { select: { domain: true } } },
      }),
      db.mentorship.count({
        where: { menteeId: memberId, status: { in: ["ACTIVE", "PAUSED", "ENDED"] } },
      }),
      db.competencyEvidence.findMany({
        where: { memberId, status: "VALIDATED" },
        select: { competency: { select: { domain: true } } },
      }),
    ]);

  if (!member) throw new Error("member-not-found");

  const completedEnrollments = enrollments.filter(
    (e) => e.status === "completed",
  ).length;

  return toObservedSignals({
    workshopsStarted: enrollments.length,
    // Inscriptions terminées OU au moins un livrable approuvé = complétion.
    workshopsCompleted: Math.max(
      completedEnrollments,
      submissions.length > 0 ? 1 : 0,
    ),
    // RSVP = engagement faible, conservé comme tel (jamais une compétence).
    eventsJoined: rsvps.length,
    // Aucun modèle d'assiduité vérifiée n'existe encore.
    eventsAttended: 0,
    quizzesPassed: quizzes.length,
    missionsApproved: missions.length,
    competenciesValidated: competencyEvidences.length,
    mentoringRequested: mentorships > 0 || member.mentorContactedAt !== null,
    invitationClicks: member.invitationClicks ?? 0,
    invitationAccepted: member.acceptedAt !== null || member.joinedAt !== null,
    invitationSent: member.invitedAt !== null,
    // Seules les activités VALIDÉES comptent pour l'affinité de domaine.
    domainActivity: [
      ...enrollments.filter((e) => e.status === "completed").map((e) => e.workshop.domain),
      ...missions.map((m) => m.mission.domain),
      ...competencyEvidences.map((e) => e.competency.domain),
    ],
    activityDates: [
      ...enrollments.map((e) => e.enrolledAt),
      ...rsvps.map((r) => r.createdAt),
      ...submissions.map((s) => s.submittedAt),
      ...quizzes.map((q) => q.submittedAt),
      ...missions.map((m) => m.submittedAt),
      member.joinedAt,
    ],
  });
}
