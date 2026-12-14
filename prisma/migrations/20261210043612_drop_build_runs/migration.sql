/*
  Warnings:

  - You are about to drop the `BuildRun` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "BuildRun" DROP CONSTRAINT "BuildRun_clientId_fkey";

-- DropTable
DROP TABLE "BuildRun";
