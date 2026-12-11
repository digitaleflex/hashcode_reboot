-- CreateTable
CREATE TABLE "ProfileEditLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memberId" TEXT NOT NULL,
    "fields" JSONB NOT NULL,

    CONSTRAINT "ProfileEditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileEditLog_memberId_createdAt_idx" ON "ProfileEditLog"("memberId", "createdAt");
