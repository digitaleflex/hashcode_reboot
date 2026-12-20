-- Compte rendu de séance + bilan de clôture du mentorat (#287).

ALTER TABLE "Mentorship" ADD COLUMN "closingSummary" TEXT;
ALTER TABLE "Mentorship" ADD COLUMN "closedBy" TEXT;

ALTER TABLE "MentorshipSession" ADD COLUMN "summary" TEXT;
ALTER TABLE "MentorshipSession" ADD COLUMN "actions" TEXT;
