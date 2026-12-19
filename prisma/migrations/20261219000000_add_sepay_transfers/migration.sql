
-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "bankTransferId" TEXT;

-- CreateTable
CREATE TABLE "BankTransfer" (
    "id" TEXT NOT NULL,
    "sepayId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "reference" TEXT,
    "transferredAt" TIMESTAMP(3) NOT NULL,
    "dismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "qrVisible" BOOLEAN NOT NULL DEFAULT false,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BankTransfer_sepayId_key" ON "BankTransfer"("sepayId");

-- CreateIndex
CREATE INDEX "BankTransfer_transferredAt_idx" ON "BankTransfer"("transferredAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_bankTransferId_key" ON "Payment"("bankTransferId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bankTransferId_fkey" FOREIGN KEY ("bankTransferId") REFERENCES "BankTransfer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
┌─────────────────────────────────────────────────────────┐
│  Update available 7.10.0 -> 8.0.0-rc.45                 │
│                                                         │
│  This is a major update - please follow the guide at    │
│  https://pris.ly/d/major-version-upgrade                │
│                                                         │
│  Run the following to update                            │
│    npm i --save-dev prisma@latest                       │
│    npm i @prisma/client@latest                          │
└─────────────────────────────────────────────────────────┘


-- Payment codes changed prefix from COM to LUNCH (SePay's prefix limit is 5
-- characters). Bills made before keep their random part. Data step: run it
-- once with `prisma db execute`, like the RLS lines below.
UPDATE "MonthlyBill" SET "code" = 'LUNCH' || substr("code", 4) WHERE "code" LIKE 'COM%';

-- Hide the new tables from Supabase's Data API (see the add_monthly_bill
-- migration). `prisma db push` does not run these lines.
ALTER TABLE "BankTransfer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PaymentSetting" ENABLE ROW LEVEL SECURITY;
