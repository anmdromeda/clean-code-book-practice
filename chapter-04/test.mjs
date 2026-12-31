// Tests for the exercise (Chapter 4)
// Idea: Prove that cleaning up comments and making the code self-explanatory preserves the
// parking fee contract, including grace period, billing boundaries, caps, and error cases.
// What to do:
// 1. Import your refactored function `calculateParkingFee` and cover these cases: rounded
//    billable hours, grace period boundary, multi-day daily cap, lost-ticket fee, and errors.
// 2. Verify that the result is deterministic and that the input object and dates are not mutated.

import assert from "node:assert/strict";
import test from "node:test";
import { calculateParkingFee } from "./exercise.mjs";

test("calculates a car fee by rounding billable hours up", () => {
  const fee = calculateParkingFee({
    entryAt: new Date("2026-03-01T08:00:00.000Z"),
    exitAt: new Date("2026-03-01T11:20:00.000Z"),
    vehicleType: "CAR",
  });

  assert.equal(fee, 16);
});

test("applies the 15-minute grace period and bills the next started hour", () => {
  const freeFee = calculateParkingFee({
    entryAt: new Date("2026-03-01T08:00:00.000Z"),
    exitAt: new Date("2026-03-01T08:15:00.000Z"),
    vehicleType: "MOTORCYCLE",
    hasLostTicket: false,
  });

  const billedFee = calculateParkingFee({
    entryAt: new Date("2026-03-01T08:00:00.000Z"),
    exitAt: new Date("2026-03-01T08:16:00.000Z"),
    vehicleType: "MOTORCYCLE",
  });

  assert.equal(freeFee, 0);
  assert.equal(billedFee, 2);
});

test("caps multi-day stays per started 24-hour day", () => {
  const fee = calculateParkingFee({
    entryAt: new Date("2026-03-01T00:00:00.000Z"),
    exitAt: new Date("2026-03-04T00:00:00.000Z"),
    vehicleType: "VAN",
  });

  assert.equal(fee, 90);
});

test("adds the lost-ticket fee after applying the daily cap", () => {
  const shortStayFee = calculateParkingFee({
    entryAt: new Date("2026-03-01T08:00:00.000Z"),
    exitAt: new Date("2026-03-01T08:20:00.000Z"),
    vehicleType: "CAR",
    hasLostTicket: true,
  });

  const cappedStayFee = calculateParkingFee({
    entryAt: new Date("2026-03-01T00:00:00.000Z"),
    exitAt: new Date("2026-03-04T00:00:00.000Z"),
    vehicleType: "VAN",
    hasLostTicket: true,
  });

  assert.equal(shortStayFee, 54);
  assert.equal(cappedStayFee, 140);
});

test("throws explicit RangeError for invalid input and time boundaries", () => {
  assert.throws(
    () =>
      calculateParkingFee({
        entryAt: new Date("not-a-date"),
        exitAt: new Date("2026-03-01T11:20:00.000Z"),
        vehicleType: "CAR",
      }),
    {
      name: "RangeError",
      message: "entryAt and exitAt must be valid Date objects",
    },
  );

  assert.throws(
    () =>
      calculateParkingFee({
        entryAt: new Date("2026-03-01T12:00:00.000Z"),
        exitAt: new Date("2026-03-01T11:00:00.000Z"),
        vehicleType: "CAR",
      }),
    {
      name: "RangeError",
      message: "exitAt must not be before entryAt",
    },
  );

  assert.throws(
    () =>
      calculateParkingFee({
        entryAt: new Date("2026-03-01T08:00:00.000Z"),
        exitAt: new Date("2026-03-01T09:00:00.000Z"),
        vehicleType: "TRUCK",
      }),
    {
      name: "RangeError",
      message: "Unsupported vehicle type: TRUCK",
    },
  );
});

test("does not mutate the input object or its dates", () => {
  const input = {
    entryAt: new Date("2026-03-01T08:00:00.000Z"),
    exitAt: new Date("2026-03-01T11:20:00.000Z"),
    vehicleType: "CAR",
    hasLostTicket: false,
  };
  const inputSnapshot = structuredClone(input);

  const fee = calculateParkingFee(input);

  assert.equal(fee, 16);
  assert.deepEqual(input, inputSnapshot);
});
