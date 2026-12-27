-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CustodyType" AS ENUM ('LOCATION', 'EMPLOYEE');

-- CreateTable
CREATE TABLE "vehicle_handovers" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "fromType" "CustodyType" NOT NULL,
    "fromLocationId" UUID,
    "fromEmployeeId" UUID,
    "toType" "CustodyType" NOT NULL,
    "toLocationId" UUID,
    "toEmployeeId" UUID,
    "initiatedById" UUID NOT NULL,
    "respondedById" UUID,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMPTZ(3),

    CONSTRAINT "vehicle_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vehicle_handovers_vehicleId_createdAt_idx" ON "vehicle_handovers"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_handovers_status_idx" ON "vehicle_handovers"("status");

-- CreateIndex
CREATE INDEX "vehicle_handovers_toLocationId_status_idx" ON "vehicle_handovers"("toLocationId", "status");

-- CreateIndex
CREATE INDEX "vehicle_handovers_toEmployeeId_status_idx" ON "vehicle_handovers"("toEmployeeId", "status");

-- CreateIndex
CREATE INDEX "vehicle_handovers_fromLocationId_status_idx" ON "vehicle_handovers"("fromLocationId", "status");

-- CreateIndex
CREATE INDEX "vehicle_handovers_fromEmployeeId_status_idx" ON "vehicle_handovers"("fromEmployeeId", "status");

-- CreateIndex
CREATE INDEX "vehicle_handovers_initiatedById_idx" ON "vehicle_handovers"("initiatedById");

-- CreateIndex
CREATE INDEX "vehicle_handovers_respondedById_idx" ON "vehicle_handovers"("respondedById");

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_fromEmployeeId_fkey" FOREIGN KEY ("fromEmployeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_toEmployeeId_fkey" FOREIGN KEY ("toEmployeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
