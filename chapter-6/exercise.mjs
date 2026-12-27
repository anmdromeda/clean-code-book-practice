// Chapter 6 — Objects and Data Structures: hide data behind behavior and avoid train wrecks
// Idea: Objects hide their data behind methods that express behavior, while data structures
// expose data and have no meaningful behavior. Do not create hybrid structures that expose
// internals and also carry logic, and follow the Law of Demeter by avoiding train wrecks such
// as `room.sensor.readings[last].celsius`.
// What to do:
// [ ] 1. Encapsulate the controller's state so rooms, sensors, and readings are not exposed as
//        public mutable fields or leaky getters/setters.
// [ ] 2. Remove train wrecks and Law of Demeter violations by giving internal room/sensor
//        abstractions behavior instead of navigating nested data from the controller.
// [ ] 3. Return fresh plan data and never expose internal mutable references.
// [ ] 4. Preserve base behavior:
//        - The latest reading of a room is the last item in its sensor readings.
//        - Default target is 20; target must be a finite number between 5 and 35 inclusive.
//        - `createHeatingPlan` includes rooms whose latest reading is strictly below the target,
//          sorted by `roomId`, with `deficitCelsius` and `totalDeficitCelsius`.
//        - Throw RangeError for invalid targets and unknown rooms.
//        - Do not mutate input rooms, sensors, or readings.
// [ ] 5. Export the API expected by the tests: `ThermostatController`.
//
// API contract:
// - Export class `ThermostatController`.
// - `new ThermostatController({ rooms, targetCelsius = 20 })`
//   - `rooms`: array of `{ id, sensor: { readings: [{ celsius }] } }`.
//   - Invalid target throws RangeError("targetCelsius must be a number between 5 and 35").
// - `getTargetCelsius()` returns the current target.
// - `setTargetCelsius(celsius)` validates with the same rule, updates the target, and returns it.
// - `getCurrentTemperature(roomId)` returns the latest reading for that room.
//   Unknown room throws RangeError(`Unknown room: ${roomId}`).
// - `createHeatingPlan()` returns a new object:
//   {
//     targetCelsius,
//     roomsNeedingHeat: [{ roomId, currentCelsius, deficitCelsius }],
//     totalDeficitCelsius,
//   }

export class ThermostatController {
  #rooms;
  #targetCelsius;

  constructor({ rooms, targetCelsius = 20 }) {
    assertValidTarget(targetCelsius);
    this.#rooms = rooms.map((room) => new Room(room));
    this.#targetCelsius = targetCelsius;
  }

  getTargetCelsius() {
    return this.#targetCelsius;
  }

  setTargetCelsius(value) {
    assertValidTarget(value);
    this.#targetCelsius = value;
    return this.#targetCelsius;
  }

  getCurrentTemperature(roomId) {
    return this.#findRoom(roomId).getLastReadingTemp();
  }

  #findRoom(roomId) {
    const room = this.#rooms.find((candidate) => candidate.getId() === roomId);

    if (room === undefined) {
      throw new RangeError(`Unknown room: ${roomId}`);
    }

    return room;
  }

  createHeatingPlan() {
    const roomsNeedingHeat = [];
    let totalDeficitCelsius = 0;

    for (const room of this.#rooms) {
      const currentCelsius = room.getLastReadingTemp();

      if (currentCelsius < this.#targetCelsius) {
        const deficitCelsius = this.#targetCelsius - currentCelsius;

        roomsNeedingHeat.push({ roomId: room.getId(), currentCelsius, deficitCelsius });
        totalDeficitCelsius += deficitCelsius;
      }
    }

    roomsNeedingHeat.sort((a, b) => a.roomId.localeCompare(b.roomId));

    return {
      targetCelsius: this.#targetCelsius,
      roomsNeedingHeat,
      totalDeficitCelsius,
    };
  }
}

function assertValidTarget(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 5 || value > 35) {
    throw new RangeError("targetCelsius must be a number between 5 and 35");
  }
}

class Room {
  #id;
  #sensor;

  constructor({ sensor, id }) {
    this.#id = id;
    this.#sensor = new Sensor(sensor);
  }

  getId() {
    return this.#id;
  }

  getLastReadingTemp() {
    return this.#sensor.getLastReadingCelsius();
  }
}

class Sensor {
  #readings;

  constructor({ readings }) {
    this.#readings = Array.isArray(readings) ? readings.map(({ celsius }) => ({ celsius })) : [];
  }

  getReadingsCount() {
    return this.#readings.length;
  }

  getLastReadingCelsius() {
    return this.#readings[this.getReadingsCount() - 1].celsius;
  }
}
