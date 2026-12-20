-- Dernière activité authentifiée, base de la rétention 3 ans (#291).
ALTER TABLE "Member" ADD COLUMN "lastActivityAt" TIMESTAMP(3);

CREATE INDEX "Member_deletedAt_lastActivityAt_idx"
  ON "Member"("deletedAt", "lastActivityAt");
