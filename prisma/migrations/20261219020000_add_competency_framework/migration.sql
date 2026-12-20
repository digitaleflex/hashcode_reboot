-- Référentiel de compétences vérifiables (#289).

CREATE TABLE "Competency" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "level" TEXT NOT NULL DEFAULT 'foundation',
    "evidenceCriteria" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Competency_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompetencyActivity" (
    "id" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "activityType" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "criterionVersion" TEXT NOT NULL DEFAULT 'v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetencyActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompetencyEvidence" (
    "id" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'VALIDATED',
    "weight" INTEGER NOT NULL DEFAULT 1,
    "evaluator" TEXT,
    "feedback" TEXT,
    "criterionVersion" TEXT NOT NULL DEFAULT 'v1',
    "evaluatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompetencyEvidence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Competency_key_key" ON "Competency"("key");
CREATE INDEX "Competency_domain_skill_idx" ON "Competency"("domain", "skill");
CREATE INDEX "Competency_status_idx" ON "Competency"("status");

CREATE UNIQUE INDEX "CompetencyActivity_competencyId_activityType_activityId_key" ON "CompetencyActivity"("competencyId", "activityType", "activityId");
CREATE INDEX "CompetencyActivity_activityType_activityId_idx" ON "CompetencyActivity"("activityType", "activityId");

CREATE UNIQUE INDEX "CompetencyEvidence_competencyId_memberId_sourceType_sourceId_key" ON "CompetencyEvidence"("competencyId", "memberId", "sourceType", "sourceId");
CREATE INDEX "CompetencyEvidence_memberId_status_idx" ON "CompetencyEvidence"("memberId", "status");
CREATE INDEX "CompetencyEvidence_competencyId_status_idx" ON "CompetencyEvidence"("competencyId", "status");

ALTER TABLE "CompetencyActivity" ADD CONSTRAINT "CompetencyActivity_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "Competency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "Competency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
