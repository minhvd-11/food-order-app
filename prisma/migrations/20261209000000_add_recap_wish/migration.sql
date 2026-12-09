-- CreateTable
CREATE TABLE "RecapWish" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecapWish_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecapWish_year_updatedAt_idx" ON "RecapWish"("year", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RecapWish_userId_year_key" ON "RecapWish"("userId", "year");

-- AddForeignKey
ALTER TABLE "RecapWish" ADD CONSTRAINT "RecapWish_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase serves tables in "public" through its Data API, using the anon key
-- that ships to every browser. The app only touches wishes through Prisma, as
-- the table's owner, which RLS does not restrict. RLS with no policies hides
-- the table from the Data API and leaves Prisma working. `prisma db push` does
-- not run this line: run it once in the Supabase SQL editor after the push.
ALTER TABLE "RecapWish" ENABLE ROW LEVEL SECURITY;
