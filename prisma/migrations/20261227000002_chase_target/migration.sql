ALTER TABLE "Match" ADD COLUMN "targetRuns" INTEGER;

UPDATE "Match" m
SET "targetRuns" = COALESCE((
  SELECT SUM(b."runs" + b."extras")::integer
  FROM "Ball" b
  WHERE b."matchId" = m."id" AND b."innings" = m."currentInnings" - 1
),0) + 1
WHERE m."currentInnings" % 2 = 0;
