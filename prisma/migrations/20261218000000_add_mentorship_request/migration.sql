-- Demande de mentorat membre (#287) : préférences + état de recherche.

-- CreateTable
CREATE TABLE "MentorshipRequest" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "domains" TEXT NOT NULL DEFAULT '[]',
    "goals" TEXT,
    "availability" TEXT,
    "frequency" TEXT,
    "format" TEXT,
    "matchedMentorshipId" TEXT,
    "matchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MentorshipRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MentorshipRequest_memberId_status_idx" ON "MentorshipRequest"("memberId", "status");
CREATE INDEX "MentorshipRequest_status_createdAt_idx" ON "MentorshipRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "MentorshipRequest" ADD CONSTRAINT "MentorshipRequest_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
