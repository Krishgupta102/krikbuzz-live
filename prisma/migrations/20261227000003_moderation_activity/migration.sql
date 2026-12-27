CREATE TABLE "ModerationEvent" (
  "id" TEXT NOT NULL,
  "matchId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ModerationEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ModerationEvent_matchId_createdAt_idx" ON "ModerationEvent"("matchId","createdAt");
