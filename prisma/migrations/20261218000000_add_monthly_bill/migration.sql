
-- CreateEnum
CREATE TYPE "PaymentSource" AS ENUM ('MANUAL', 'BANK');

-- CreateTable
CREATE TABLE "MonthlyBill" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyBill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "source" "PaymentSource" NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBill_code_key" ON "MonthlyBill"("code");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBill_token_key" ON "MonthlyBill"("token");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBill_userId_month_key" ON "MonthlyBill"("userId", "month");

-- CreateIndex
CREATE INDEX "Payment_billId_idx" ON "Payment"("billId");

-- AddForeignKey
ALTER TABLE "MonthlyBill" ADD CONSTRAINT "MonthlyBill_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "MonthlyBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Supabase serves tables in "public" through its Data API, using the anon key
-- that ships to every browser. The app only touches bills and payments through
-- Prisma, as the tables' owner, which RLS does not restrict. RLS with no
-- policies hides them from the Data API and leaves Prisma working.
-- `prisma db push` does not run these lines: run them once in the Supabase SQL
-- editor (or with `prisma db execute`) after the push.
ALTER TABLE "MonthlyBill" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
