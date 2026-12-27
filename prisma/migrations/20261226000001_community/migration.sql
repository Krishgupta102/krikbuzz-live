CREATE TABLE "User" ("id" TEXT PRIMARY KEY,"name" TEXT NOT NULL,"email" TEXT NOT NULL UNIQUE,"passwordHash" TEXT NOT NULL,"role" TEXT NOT NULL DEFAULT 'fan',"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE "Prediction" ("id" TEXT PRIMARY KEY,"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,"matchId" TEXT NOT NULL,"innings" INTEGER NOT NULL,"over" INTEGER NOT NULL,"bucket" TEXT NOT NULL,"points" INTEGER,"correct" BOOLEAN,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "Prediction_userId_matchId_innings_over_key" ON "Prediction"("userId","matchId","innings","over");
CREATE INDEX "Prediction_matchId_innings_over_idx" ON "Prediction"("matchId","innings","over");
CREATE TABLE "ChatMessage" ("id" TEXT PRIMARY KEY,"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,"matchId" TEXT NOT NULL,"text" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "ChatMessage_matchId_createdAt_idx" ON "ChatMessage"("matchId","createdAt");
CREATE TABLE "OverResult" ("id" TEXT PRIMARY KEY,"matchId" TEXT NOT NULL,"innings" INTEGER NOT NULL,"over" INTEGER NOT NULL,"runs" INTEGER NOT NULL,"bucket" TEXT NOT NULL);
CREATE UNIQUE INDEX "OverResult_matchId_innings_over_key" ON "OverResult"("matchId","innings","over");
