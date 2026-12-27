-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('PROCURED', 'IN_TRANSIT', 'IN_INVENTORY', 'UNDER_REPAIR', 'SOLD');

-- CreateTable
CREATE TABLE "vehicles" (
    "id" UUID NOT NULL,
    "vehicleCode" TEXT NOT NULL,
    "chassisNumber" TEXT NOT NULL,
    "engineNumber" TEXT,
    "registrationNumber" TEXT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "color" TEXT,
    "qrCode" UUID NOT NULL,
    "status" "VehicleStatus" NOT NULL DEFAULT 'PROCURED',
    "procurementLocationId" UUID NOT NULL,
    "registeredById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_vehicleCode_key" ON "vehicles"("vehicleCode");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_chassisNumber_key" ON "vehicles"("chassisNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_engineNumber_key" ON "vehicles"("engineNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_registrationNumber_key" ON "vehicles"("registrationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_qrCode_key" ON "vehicles"("qrCode");

-- CreateIndex
CREATE INDEX "vehicles_procurementLocationId_idx" ON "vehicles"("procurementLocationId");

-- CreateIndex
CREATE INDEX "vehicles_registeredById_idx" ON "vehicles"("registeredById");

-- CreateIndex
CREATE INDEX "vehicles_status_idx" ON "vehicles"("status");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_procurementLocationId_fkey" FOREIGN KEY ("procurementLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_registeredById_fkey" FOREIGN KEY ("registeredById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
