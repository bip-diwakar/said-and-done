-- CreateTable
CREATE TABLE "BuildRun" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "agentId" TEXT NOT NULL,
    "runId" TEXT,
    "repoUrl" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "prUrl" TEXT,
    "error" TEXT,
    "startedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuildRun_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "BuildRun" ADD CONSTRAINT "BuildRun_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
