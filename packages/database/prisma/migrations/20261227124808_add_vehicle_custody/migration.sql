-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "currentCustodianId" UUID,
ADD COLUMN     "currentLocationId" UUID;

-- CreateIndex
CREATE INDEX "vehicles_currentLocationId_idx" ON "vehicles"("currentLocationId");

-- CreateIndex
CREATE INDEX "vehicles_currentCustodianId_idx" ON "vehicles"("currentCustodianId");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_currentLocationId_fkey" FOREIGN KEY ("currentLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_currentCustodianId_fkey" FOREIGN KEY ("currentCustodianId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
