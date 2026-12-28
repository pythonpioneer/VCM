-- QR values are entity UUIDs; stored QR columns are removed.
DROP INDEX "employees_qrCode_key";
ALTER TABLE "employees" DROP COLUMN "qrCode";

DROP INDEX "vehicles_qrCode_key";
ALTER TABLE "vehicles" DROP COLUMN "qrCode";

-- Extend handover lifecycle with timeout tracking and intended destination.
ALTER TYPE "HandoverStatus" ADD VALUE 'EXPIRED';

ALTER TABLE "vehicle_handovers"
ADD COLUMN "targetLocationId" UUID,
ADD COLUMN "expiresAt" TIMESTAMPTZ(3);

UPDATE "vehicle_handovers"
SET "targetLocationId" = "toLocationId"
WHERE "targetLocationId" IS NULL
  AND "toType" = 'LOCATION';

UPDATE "vehicle_handovers"
SET "expiresAt" = "createdAt" + INTERVAL '10 minutes'
WHERE "expiresAt" IS NULL;

ALTER TABLE "vehicle_handovers" ALTER COLUMN "expiresAt" SET NOT NULL;

CREATE INDEX "vehicle_handovers_targetLocationId_idx" ON "vehicle_handovers"("targetLocationId");

ALTER TABLE "vehicle_handovers"
ADD CONSTRAINT "vehicle_handovers_targetLocationId_fkey"
FOREIGN KEY ("targetLocationId") REFERENCES "locations"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- A runner may hold at most one vehicle in custody at any time.
CREATE UNIQUE INDEX "vehicles_one_custodian_per_employee"
ON "vehicles"("currentCustodianId")
WHERE "currentCustodianId" IS NOT NULL;

-- CreateTable
CREATE TABLE "vehicle_movements" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "handoverId" UUID NOT NULL,
    "fromType" "CustodyType" NOT NULL,
    "fromLocationId" UUID,
    "fromEmployeeId" UUID,
    "toType" "CustodyType" NOT NULL,
    "toLocationId" UUID,
    "toEmployeeId" UUID,
    "initiatedById" UUID NOT NULL,
    "acceptedById" UUID NOT NULL,
    "remarks" TEXT,
    "movedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_status_history" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "handoverId" UUID NOT NULL,
    "fromStatus" "VehicleStatus" NOT NULL,
    "toStatus" "VehicleStatus" NOT NULL,
    "changedById" UUID NOT NULL,
    "changedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_movements_handoverId_key" ON "vehicle_movements"("handoverId");

-- CreateIndex
CREATE INDEX "vehicle_movements_vehicleId_movedAt_idx" ON "vehicle_movements"("vehicleId", "movedAt");

-- CreateIndex
CREATE INDEX "vehicle_status_history_vehicleId_changedAt_idx" ON "vehicle_status_history"("vehicleId", "changedAt");

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_handoverId_fkey" FOREIGN KEY ("handoverId") REFERENCES "vehicle_handovers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_fromEmployeeId_fkey" FOREIGN KEY ("fromEmployeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_toEmployeeId_fkey" FOREIGN KEY ("toEmployeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_movements" ADD CONSTRAINT "vehicle_movements_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_history" ADD CONSTRAINT "vehicle_status_history_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_history" ADD CONSTRAINT "vehicle_status_history_handoverId_fkey" FOREIGN KEY ("handoverId") REFERENCES "vehicle_handovers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_history" ADD CONSTRAINT "vehicle_status_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Immutable movement snapshots must describe exactly one source and one destination custody holder.
ALTER TABLE "vehicle_movements"
ADD CONSTRAINT "vehicle_movements_valid_source_check"
CHECK (
  (
    "fromType" = 'LOCATION'
    AND "fromLocationId" IS NOT NULL
    AND "fromEmployeeId" IS NULL
  )
  OR
  (
    "fromType" = 'EMPLOYEE'
    AND "fromEmployeeId" IS NOT NULL
    AND "fromLocationId" IS NULL
  )
);

ALTER TABLE "vehicle_movements"
ADD CONSTRAINT "vehicle_movements_valid_destination_check"
CHECK (
  (
    "toType" = 'LOCATION'
    AND "toLocationId" IS NOT NULL
    AND "toEmployeeId" IS NULL
  )
  OR
  (
    "toType" = 'EMPLOYEE'
    AND "toEmployeeId" IS NOT NULL
    AND "toLocationId" IS NULL
  )
);
