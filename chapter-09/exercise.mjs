// Chapter 9 — Unit Tests: design production code to be deterministic and easy to test
// Idea: Clean tests follow F.I.R.S.T. (Fast, Independent, Repeatable, Self-validating, Timely).
// Production code must make that possible: keep core logic pure and deterministic, take volatile
// inputs such as the current date explicitly instead of reading global state, avoid module-level
// mutable state and input mutation, and split behavior into small units that can be verified one
// concept at a time.
// What to do:
// [x] 1. Replace the hidden system-clock read with an explicit `today` input so results are
//        deterministic and repeatable.
// [x] 2. Remove module-level mutable state and input mutation so every call is independent and
//        returns fresh objects.
// [x] 3. Extract small single-purpose helpers for date validation, due-date calculation, and
//        grouping/sorting so each behavior can be tested in isolation.
// [x] 4. Preserve base behavior:
//        - A plant is due when `lastChecked(lastWateredOn + intervalDays) <= today`.
//        - `overdueDays` is the number of whole days from the due date to `today` (0 when due
//          today).
//        - Due plants are grouped by `bed`; beds are sorted ascending and plants within each bed
//          are sorted by `id` ascending. Both use plain lexicographic order.
//        - Each bed entry is `{ bed, plants: [{ id, name, overdueDays }] }`.
//        - Return `{ today, beds: [] }` when no plant is due.
//        - Dates use calendar days in UTC and may cross months and leap years.
// [x] 5. Export the API expected by the tests: `buildWateringPlan`.
//
// API contract:
// - `buildWateringPlan({ plants, today })` returns:
//   {
//     today,
//     beds: [{ bed, plants: [{ id, name, overdueDays }] }],
//   }
// - `plants`: array of `{ id, name, bed, lastWateredOn, intervalDays }`.
// - `today` and `lastWateredOn` must be valid calendar dates formatted as `YYYY-MM-DD`.
//   - Invalid date throws `RangeError("Invalid date: <value>")`.
// - `intervalDays` must be a positive integer.
//   - Invalid interval throws `RangeError("Invalid intervalDays for plant <id>")`.
// - If `plants` is not an array, throw `RangeError("plants must be an array")`.
// - Do not mutate `plants` or any nested objects; return fresh plan and plant objects.

export function buildWateringPlan({ plants, today }) {
  ensureValidPlantsList(plants);

  const depositPlants = plants.map((plant) => new Plant(plant));
  const wateringBeds = new WateringBedBuckets();

  const todayDate = new CalendarUTCDate(today);

  for (const plant of depositPlants) {
    if (PlantWateringOverdueCalculator.isPlantOverdue({ plant, today: todayDate })) {
      const bedName = plant.getBedName();

      wateringBeds.createEmptyBedIfNedeed(bedName);

      wateringBeds.addPlantToBed({
        bedName,
        plant,
        overdueDays: PlantWateringOverdueCalculator.calcPlantOverdueDays({ plant, today: todayDate }),
      });
    }
  }

  const plan = {
    today: todayDate.toIsoString(),
    beds: wateringBeds.buildWateringReport(),
  };

  return plan;
}

function ensureValidPlantsList(list) {
  if (Array.isArray(list) === false) {
    throw RangeError("plants must be an array");
  }
}

class PlantWateringOverdueCalculator {
  static isPlantOverdue({ plant, today }) {
    return plant.getNextWateringDate().isLessOrEqualThan(today);
  }

  static calcPlantOverdueDays({ plant, today }) {
    return plant.getNextWateringDate().getDiffInDays(today);
  }
}

class Plant {
  #id;
  #name;
  #lastWateredOn;
  #bed;
  #intervalDays;

  constructor({ id, name, lastWateredOn, intervalDays, bed }) {
    Plant.ensureAreValidPlantParams({ id, name, lastWateredOn, intervalDays, bed });

    this.#id = id;
    this.#name = name;
    this.#lastWateredOn = lastWateredOn;
    this.#intervalDays = intervalDays;
    this.#bed = bed;
  }

  static ensureAreValidPlantParams(params) {
    const { id, name, lastWateredOn, intervalDays, bed } = params;

    if (typeof id !== "string") {
      throw new InvalidPlantError({ name, id, lastWateredOn, message: "id is not valid" });
    }

    if (typeof name !== "string") {
      throw new InvalidPlantError({ name, id, lastWateredOn, message: "name is not valid" });
    }

    if (isSafePositiveNumber(intervalDays) === false) {
      throw new RangeError(`Invalid intervalDays for plant ${id}`);
    }

    if (typeof bed !== "string") {
      throw new InvalidPlantError({ name, id, lastWateredOn, message: "bed name is not valid" });
    }
  }

  getNextWateringDate() {
    return new CalendarUTCDate(this.#lastWateredOn).addDays(this.#intervalDays);
  }

  getId() {
    return this.#id;
  }

  getName() {
    return this.#name;
  }

  getBedName() {
    return this.#bed;
  }
}

class InvalidPlantError extends Error {
  constructor({ name, id, lastWateredOn, message }) {
    super(message);

    this.context = {
      name,
      id,
      lastWateredOn,
    };
  }
}

function isSafePositiveNumber(value) {
  return (
    typeof value === "number" && !Number.isNaN(value) && Number.isFinite(value) && Number.isInteger(value) && value > 0
  );
}

class WateringBedBuckets {
  #deposits;

  constructor() {
    this.#deposits = new Map();
  }

  createEmptyBedIfNedeed(bedName) {
    if (this.#hasDeposit(bedName)) {
      return;
    }

    this.#deposits.set(bedName, []);
  }

  #hasDeposit(bedName) {
    return this.#deposits.has(bedName);
  }

  addPlantToBed({ bedName, plant, overdueDays }) {
    if (this.#hasDeposit(bedName) === false) {
      return;
    }

    this.#deposits.get(bedName).push({
      id: plant.getId(),
      name: plant.getName(),
      overdueDays,
    });
  }

  buildWateringReport() {
    const depositNames = sortDepositsByNameAsc(Array.from(this.#deposits.keys()));

    return depositNames.map((name) => {
      return {
        bed: name,
        plants: sortDepositPlantsByIdAlphabeticallyAsc(this.#deposits.get(name)),
      };
    });
  }
}

function sortDepositsByNameAsc(deposits) {
  return [...deposits].sort((nameA, nameB) => nameA[0].charCodeAt() - nameB[0].charCodeAt());
}

function sortDepositPlantsByIdAlphabeticallyAsc(plants = []) {
  return plants.sort((plantA, plantB) => {
    if (plantA.id < plantB.id) {
      return -1;
    }

    if (plantA.id > plantB.id) {
      return 1;
    }

    return 0;
  });
}

class CalendarUTCDate {
  static #ONE_DAY_IN_MS = 86_400_000;
  #rawDate;

  constructor(calendarDateStr) {
    ensureIsCalendarDateFormat(calendarDateStr);
    this.#rawDate = calendarDateStr;
  }

  toIsoString() {
    return this.toDateObject().toISOString().slice(0, 10);
  }

  isLessOrEqualThan(other) {
    return this.toDateObject() <= other.toDateObject();
  }

  addDays(value) {
    ensureIsValidDay(value);

    const dateObject = this.toDateObject();
    dateObject.setUTCMilliseconds(dateObject.getUTCMilliseconds() + value * CalendarUTCDate.#ONE_DAY_IN_MS);

    return new CalendarUTCDate(this.#formatDateObject(dateObject));
  }

  #getDiffMs(other) {
    return Math.abs(this.toDateObject().getTime() - other.toDateObject().getTime());
  }

  getDiffInDays(other) {
    return Math.round(this.#getDiffMs(other) / CalendarUTCDate.#ONE_DAY_IN_MS);
  }

  toDateObject() {
    const dateObject = new Date(this.#toRaw());
    return new Date(Date.UTC(dateObject.getUTCFullYear(), dateObject.getUTCMonth(), dateObject.getUTCDate()));
  }

  #toRaw() {
    return this.#rawDate;
  }

  #formatDateObject(date) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }
}

function ensureIsCalendarDateFormat(value) {
  if (typeof value !== "string" || value.match(CALENDAR_DATE_FORMAT_REGEXP) === null) {
    throw new RangeError(`Invalid date: ${value}`);
  }
}

const CALENDAR_DATE_FORMAT_REGEXP = /\d{4}-\d{1,2}-\d{1,2}/;

function ensureIsValidDay(value) {
  if (numberIsInRange(value) === false || isSafePositiveNumber(value) === false) {
    throw new Range(`Invalid day: ${value}`);
  }
}

function numberIsInRange(value) {
  if (typeof value !== "number") {
    return false;
  }

  return value >= MIN_DAY_OF_MONTH_VALUE && value <= MAX_DAY_OF_MONTH_VALUE;
}

const MIN_DAY_OF_MONTH_VALUE = 1;
const MAX_DAY_OF_MONTH_VALUE = 31;
