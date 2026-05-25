-- DropForeignKey
ALTER TABLE "Warehouse" DROP CONSTRAINT "Warehouse_companyId_fkey";

-- AlterTable
ALTER TABLE "Warehouse" ADD COLUMN     "qty" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stock" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalProducts" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Warehouse_companyId_idx" ON "Warehouse"("companyId");

-- AddForeignKey
ALTER TABLE "Warehouse" ADD CONSTRAINT "Warehouse_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
