-- Add the transport medium so handovers can move through a runner or a logistic service.
CREATE TYPE "HandoverMedium" AS ENUM ('RUNNER', 'LOGISTIC_SERVICE');

-- Runner handovers keep their timeout. Logistic service handovers have no expiry.
ALTER TABLE "vehicle_handovers"
ADD COLUMN "medium" "HandoverMedium" NOT NULL DEFAULT 'RUNNER',
ADD COLUMN "logisticServiceVehicleNumber" VARCHAR(64),
ALTER COLUMN "expiresAt" DROP NOT NULL;

-- Movement snapshots retain the medium and external logistics vehicle number.
ALTER TABLE "vehicle_movements"
ADD COLUMN "medium" "HandoverMedium" NOT NULL DEFAULT 'RUNNER',
ADD COLUMN "logisticServiceVehicleNumber" VARCHAR(64);

-- Only logistic service rows carry a non-empty external vehicle number.
ALTER TABLE "vehicle_handovers"
ADD CONSTRAINT "handover_medium_vehicle_number_check"
CHECK (
  (
    "medium" = 'RUNNER'
    AND "logisticServiceVehicleNumber" IS NULL
  )
  OR
  (
    "medium" = 'LOGISTIC_SERVICE'
    AND "logisticServiceVehicleNumber" IS NOT NULL
    AND btrim("logisticServiceVehicleNumber") <> ''
  )
);

ALTER TABLE "vehicle_movements"
ADD CONSTRAINT "movement_medium_vehicle_number_check"
CHECK (
  (
    "medium" = 'RUNNER'
    AND "logisticServiceVehicleNumber" IS NULL
  )
  OR
  (
    "medium" = 'LOGISTIC_SERVICE'
    AND "logisticServiceVehicleNumber" IS NOT NULL
    AND btrim("logisticServiceVehicleNumber") <> ''
  )
);
