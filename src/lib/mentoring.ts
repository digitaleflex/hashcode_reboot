// HASHCODE REBOOT — machine à états mentorat (#287).
//
// Module PUR, sans import : partagé par les API et testé sans DB.

export const MENTORSHIP_STATUSES = [
  "PENDING", // proposé par un admin, à confirmer par le mentor
  "ACTIVE",
  "PAUSED",
  "ENDED",
  "DECLINED",
] as const;
export type MentorshipStatus = (typeof MENTORSHIP_STATUSES)[number];

export const MENTORSHIP_REQUEST_STATUSES = [
  "PENDING", // demande du membre, en attente d'un mentor
  "MATCHED", // un mentor a été proposé/assigné
  "CANCELLED", // annulée par le membre ou refusée par l'admin
] as const;
export type MentorshipRequestStatus = (typeof MENTORSHIP_REQUEST_STATUSES)[number];

export type MentorAction = "accept" | "decline";

/** Le mentor peut-il répondre à cette affectation ? */
export function canMentorRespond(status: string): boolean {
  return status === "PENDING";
}

/** Une séance peut-elle être planifiée/clôturée dans cet état ? */
export function canScheduleSession(status: string): boolean {
  return status === "ACTIVE" || status === "PAUSED";
}

/** Transition d'un Mentorship selon l'action du mentor (null si interdite). */
export function nextMentorshipStatus(
  status: string,
  action: MentorAction,
): MentorshipStatus | null {
  if (!canMentorRespond(status)) return null;
  return action === "accept" ? "ACTIVE" : "DECLINED";
}

/** Une demande peut-elle être refusée par l'admin ? */
export function canAdminDeclineRequest(status: string): boolean {
  return status === "PENDING" || status === "MATCHED";
}
