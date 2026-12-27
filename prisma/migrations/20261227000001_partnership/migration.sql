ALTER TABLE "Match" ADD COLUMN "partnershipRuns" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Match" ADD COLUMN "partnershipBalls" INTEGER NOT NULL DEFAULT 0;

UPDATE "Match" m
SET "partnershipRuns" = COALESCE((
      SELECT SUM(b."runs" + b."extras")::integer FROM "Ball" b
      WHERE b."matchId" = m."id" AND b."innings" = m."currentInnings"
        AND b."seq" > COALESCE((SELECT MAX(w."seq") FROM "Ball" w
          WHERE w."matchId" = m."id" AND w."innings" = m."currentInnings" AND w."isWicket"),0)
    ),0),
    "partnershipBalls" = COALESCE((
      SELECT COUNT(*)::integer FROM "Ball" b
      WHERE b."matchId" = m."id" AND b."innings" = m."currentInnings" AND b."isLegal"
        AND b."seq" > COALESCE((SELECT MAX(w."seq") FROM "Ball" w
          WHERE w."matchId" = m."id" AND w."innings" = m."currentInnings" AND w."isWicket"),0)
    ),0);
