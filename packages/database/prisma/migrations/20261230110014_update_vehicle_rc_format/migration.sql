-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('PROCUREMENT_POINT', 'YARD', 'WAREHOUSE', 'WORKSHOP', 'STORE', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "EmployeeRole" AS ENUM ('ADMIN', 'OPERATIONS_MANAGER', 'WAREHOUSE_EMPLOYEE', 'RUNNER', 'WORKSHOP_EMPLOYEE', 'SHOWROOM_EMPLOYEE', 'VIEWER');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('PROCURED', 'IN_TRANSIT', 'IN_INVENTORY', 'UNDER_REPAIR', 'SOLD');

-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "CustodyType" AS ENUM ('LOCATION', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "HandoverMedium" AS ENUM ('RUNNER', 'LOGISTIC_SERVICE');

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "role" "EmployeeRole" NOT NULL DEFAULT 'VIEWER',
    "locationId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LocationType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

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
    "status" "VehicleStatus" NOT NULL DEFAULT 'PROCURED',
    "procurementLocationId" UUID NOT NULL,
    "registeredById" UUID NOT NULL,
    "currentLocationId" UUID,
    "currentCustodianId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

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
    "targetLocationId" UUID,
    "expiresAt" TIMESTAMPTZ(3),
    "medium" "HandoverMedium" NOT NULL DEFAULT 'RUNNER',
    "logisticServiceVehicleNumber" VARCHAR(64),
    "initiatedById" UUID NOT NULL,
    "respondedById" UUID,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMPTZ(3),

    CONSTRAINT "vehicle_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_movements" (
    "id" UUID NOT NULL,
    "vehicleId" UUID NOT NULL,
    "handoverId" UUID NOT NULL,
    "medium" "HandoverMedium" NOT NULL DEFAULT 'RUNNER',
    "logisticServiceVehicleNumber" VARCHAR(64),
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
CREATE UNIQUE INDEX "employees_employeeCode_key" ON "employees"("employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "employees_email_key" ON "employees"("email");

-- CreateIndex
CREATE UNIQUE INDEX "employees_phone_key" ON "employees"("phone");

-- CreateIndex
CREATE INDEX "employees_locationId_idx" ON "employees"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_employeeId_idx" ON "refresh_tokens"("employeeId");

-- CreateIndex
CREATE INDEX "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "locations_code_key" ON "locations"("code");

-- CreateIndex
CREATE INDEX "locations_type_idx" ON "locations"("type");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_vehicleCode_key" ON "vehicles"("vehicleCode");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_chassisNumber_key" ON "vehicles"("chassisNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_engineNumber_key" ON "vehicles"("engineNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_registrationNumber_key" ON "vehicles"("registrationNumber");

-- CreateIndex
CREATE INDEX "vehicles_procurementLocationId_idx" ON "vehicles"("procurementLocationId");

-- CreateIndex
CREATE INDEX "vehicles_registeredById_idx" ON "vehicles"("registeredById");

-- CreateIndex
CREATE INDEX "vehicles_currentLocationId_idx" ON "vehicles"("currentLocationId");

-- CreateIndex
CREATE INDEX "vehicles_currentCustodianId_idx" ON "vehicles"("currentCustodianId");

-- CreateIndex
CREATE INDEX "vehicles_status_idx" ON "vehicles"("status");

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

-- CreateIndex
CREATE INDEX "vehicle_handovers_targetLocationId_idx" ON "vehicle_handovers"("targetLocationId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_movements_handoverId_key" ON "vehicle_movements"("handoverId");

-- CreateIndex
CREATE INDEX "vehicle_movements_vehicleId_movedAt_idx" ON "vehicle_movements"("vehicleId", "movedAt");

-- CreateIndex
CREATE INDEX "vehicle_status_history_vehicleId_changedAt_idx" ON "vehicle_status_history"("vehicleId", "changedAt");

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_procurementLocationId_fkey" FOREIGN KEY ("procurementLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_registeredById_fkey" FOREIGN KEY ("registeredById") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_currentLocationId_fkey" FOREIGN KEY ("currentLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_currentCustodianId_fkey" FOREIGN KEY ("currentCustodianId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "vehicle_handovers" ADD CONSTRAINT "vehicle_handovers_targetLocationId_fkey" FOREIGN KEY ("targetLocationId") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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
