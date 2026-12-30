-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "accessoryId" TEXT,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'SCOOTER',
ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Accessory" ADD COLUMN     "inStock" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "Order_kind_createdAt_idx" ON "Order"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "Order_accessoryId_idx" ON "Order"("accessoryId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_accessoryId_fkey" FOREIGN KEY ("accessoryId") REFERENCES "Accessory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

