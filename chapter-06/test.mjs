// Tests for the exercise (Chapter 6)
// Idea: Prove that encapsulating state behind behavior and removing train wrecks preserves the
// thermostat contract, including latest readings, target boundaries, plans, and copy safety.
// What to do:
// 1. Import `ThermostatController` and cover these cases: heating plan with sorted rooms,
//    current temperatures, default target, target updates, invalid targets, and unknown rooms.
// 2. Verify that inputs are not mutated and mutating returned plan data does not affect the controller.

import assert from "node:assert/strict";
import test from "node:test";
import { ThermostatController } from "./exercise.mjs";

function createRooms() {
  return [
    {
      id: "office",
      sensor: { readings: [{ celsius: 17 }, { celsius: 18.5 }] },
    },
    {
      id: "bedroom",
      sensor: { readings: [{ celsius: 20 }, { celsius: 21 }] },
    },
    {
      id: "living-room",
      sensor: { readings: [{ celsius: 16 }, { celsius: 19.5 }] },
    },
    {
      id: "kitchen",
      sensor: { readings: [{ celsius: 21 }] },
    },
  ];
}

test("creates a sorted heating plan from the latest room readings", () => {
  const controller = new ThermostatController({
    rooms: createRooms(),
    targetCelsius: 21,
  });

  assert.equal(controller.getCurrentTemperature("living-room"), 19.5);
  assert.equal(controller.getCurrentTemperature("bedroom"), 21);

  assert.deepEqual(controller.createHeatingPlan(), {
    targetCelsius: 21,
    roomsNeedingHeat: [
      { roomId: "living-room", currentCelsius: 19.5, deficitCelsius: 1.5 },
      { roomId: "office", currentCelsius: 18.5, deficitCelsius: 2.5 },
    ],
    totalDeficitCelsius: 4,
  });
});

test("defaults the target to 20 and updates it with validation", () => {
  const controller = new ThermostatController({ rooms: createRooms() });

  assert.equal(controller.getTargetCelsius(), 20);
  assert.equal(controller.setTargetCelsius(23), 23);
  assert.equal(controller.getTargetCelsius(), 23);
  assert.equal(controller.createHeatingPlan().targetCelsius, 23);

  assert.equal(controller.setTargetCelsius(5), 5);
  assert.equal(controller.setTargetCelsius(35), 35);
});

test("throws explicit RangeError for invalid targets and unknown rooms", () => {
  const rooms = createRooms();

  assert.throws(
    () => new ThermostatController({ rooms, targetCelsius: 4 }),
    {
      name: "RangeError",
      message: "targetCelsius must be a number between 5 and 35",
    },
  );

  assert.throws(
    () => new ThermostatController({ rooms, targetCelsius: Number.NaN }),
    {
      name: "RangeError",
      message: "targetCelsius must be a number between 5 and 35",
    },
  );

  const controller = new ThermostatController({ rooms, targetCelsius: 20 });

  assert.throws(() => controller.setTargetCelsius(36), {
    name: "RangeError",
    message: "targetCelsius must be a number between 5 and 35",
  });
  assert.equal(controller.getTargetCelsius(), 20);

  assert.throws(() => controller.getCurrentTemperature("garage"), {
    name: "RangeError",
    message: "Unknown room: garage",
  });
});

test("does not mutate inputs and returns fresh plan data", () => {
  const rooms = createRooms();
  const roomsSnapshot = structuredClone(rooms);
  const controller = new ThermostatController({ rooms, targetCelsius: 21 });

  const firstPlan = controller.createHeatingPlan();
  firstPlan.roomsNeedingHeat[0].deficitCelsius = 999;
  firstPlan.roomsNeedingHeat.push({
    roomId: "garage",
    currentCelsius: 1,
    deficitCelsius: 20,
  });

  const secondPlan = controller.createHeatingPlan();

  assert.deepEqual(rooms, roomsSnapshot);
  assert.deepEqual(secondPlan, {
    targetCelsius: 21,
    roomsNeedingHeat: [
      { roomId: "living-room", currentCelsius: 19.5, deficitCelsius: 1.5 },
      { roomId: "office", currentCelsius: 18.5, deficitCelsius: 2.5 },
    ],
    totalDeficitCelsius: 4,
  });
});
