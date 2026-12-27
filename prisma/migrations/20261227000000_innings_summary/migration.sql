CREATE TABLE "InningsSummary" (
  "id" TEXT NOT NULL,
  "matchId" TEXT NOT NULL,
  "innings" INTEGER NOT NULL,
  "highlights" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "source" TEXT NOT NULL DEFAULT 'pending',
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InningsSummary_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "InningsSummary_matchId_innings_key" ON "InningsSummary"("matchId","innings");
CREATE INDEX "InningsSummary_ready_createdAt_idx" ON "InningsSummary"("ready","createdAt");

-- Queue innings that were completed before this feature was deployed.
INSERT INTO "InningsSummary" ("id","matchId","innings","updatedAt")
SELECT 'summary_' || md5(b."matchId" || ':' || b."innings"::text),
       b."matchId", b."innings", CURRENT_TIMESTAMP
FROM "Ball" b
JOIN "Match" m ON m."id" = b."matchId"
WHERE b."innings" < m."currentInnings"
GROUP BY b."matchId", b."innings";
