-- AlterTable
ALTER TABLE "WalkInCustomer" ADD COLUMN "email" TEXT,
ADD COLUMN "address" TEXT,
ADD COLUMN "notes" TEXT,
ADD COLUMN "convertedCustomerId" TEXT;

-- AlterTable
ALTER TABLE "CounterSaleLine" ADD COLUMN "productId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "WalkInCustomer_convertedCustomerId_key" ON "WalkInCustomer"("convertedCustomerId");

-- AddForeignKey
ALTER TABLE "WalkInCustomer" ADD CONSTRAINT "WalkInCustomer_convertedCustomerId_fkey" FOREIGN KEY ("convertedCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CounterSaleLine" ADD CONSTRAINT "CounterSaleLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
