-- AlterTable
ALTER TABLE "User"
ADD COLUMN "avatar_bytes" BYTEA,
ADD COLUMN "avatar_mime" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
