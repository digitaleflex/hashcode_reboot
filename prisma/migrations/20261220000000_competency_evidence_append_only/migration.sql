-- Preuves de compétence append-only : on conserve l'historique des décisions
-- (validation, rejet, re-review) au lieu d'écraser la ligne.
DROP INDEX "CompetencyEvidence_competencyId_memberId_sourceType_sourceId_key";

CREATE INDEX "CompetencyEvidence_competencyId_memberId_sourceType_sourceId_idx"
  ON "CompetencyEvidence"("competencyId", "memberId", "sourceType", "sourceId");
