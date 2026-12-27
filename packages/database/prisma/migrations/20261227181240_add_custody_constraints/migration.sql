ALTER TABLE "vehicles"
ADD CONSTRAINT "vehicles_single_custody_check"
CHECK (
  "currentLocationId" IS NULL
  OR "currentCustodianId" IS NULL
);

ALTER TABLE "vehicle_handovers"
ADD CONSTRAINT "handover_valid_source_check"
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

ALTER TABLE "vehicle_handovers"
ADD CONSTRAINT "handover_valid_destination_check"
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

CREATE UNIQUE INDEX "vehicle_handovers_one_pending_per_vehicle"
ON "vehicle_handovers" ("vehicleId")
WHERE "status" = 'PENDING';
