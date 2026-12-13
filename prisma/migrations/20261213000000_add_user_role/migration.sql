-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "role" "Role" NOT NULL DEFAULT 'USER';

-- Security fix: "OrderLock" was the only table without RLS, so anyone holding
-- the public anon key could read, add or delete order locks through Supabase's
-- Data API and skip the admin check on /api/orders/lock. RLS with no policies
-- hides the table from the Data API; Prisma connects as the table owner and is
-- not affected. "User" already has RLS on, so the new "role" column cannot be
-- changed through the Data API either. `prisma db push` does not run this
-- line: run it once in the Supabase SQL editor after a push.
ALTER TABLE "OrderLock" ENABLE ROW LEVEL SECURITY;
