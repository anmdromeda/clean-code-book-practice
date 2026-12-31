// Chapter 4 — Comments: explain yourself in code and keep only comments that add value
// Idea: Comments should compensate for our inability to express something in code only when
// they genuinely add information. Good comments clarify intent or warn about consequences;
// bad comments are redundant, misleading, noisy, or hide poorly written code.
// What to do:
// [x] 1. Remove the bad comments: redundant, misleading, noisy, banner, attribution, journal,
//        closing-brace, mumbling, and commented-out code.
// [x] 2. Make the code explain itself through clear names, meaningful constants, and small
//        functions instead of relying on comments.
// [x] 3. Keep or rewrite only useful comments when they add information that the code cannot
//        express by itself (for example, the lost-ticket fee is added after the daily cap).
// [x] 4. Preserve base behavior:
//        - Stays of up to 15 minutes are free.
//        - Billed hours round up; hourly rates: MOTORCYCLE 2, CAR 4, VAN 6.
//        - Daily cap per started 24-hour day: MOTORCYCLE 10, CAR 20, VAN 30.
//        - The lost-ticket fee of 50 is added after the daily cap is applied.
//        - Invalid dates, exit before entry, or unsupported vehicle types throw RangeError.
// [x] 5. Export the API expected by the tests: `calculateParkingFee`.
//
// API contract:
// - `calculateParkingFee({ entryAt, exitAt, vehicleType, hasLostTicket })` returns a number.
// - `hasLostTicket` is optional and defaults to false.
// - Invalid `entryAt` or `exitAt` throws RangeError("entryAt and exitAt must be valid Date objects").
// - `exitAt` before `entryAt` throws RangeError("exitAt must not be before entryAt").
// - Unsupported `vehicleType` throws RangeError(`Unsupported vehicle type: ${vehicleType}`).

const VEHICLE_TYPES = {
  MOTORCYCLE: "MOTORCYCLE",
  CAR: "CAR",
  VAN: "VAN",
};

const HOURLY_RATES_BY_VEHICLE = {
  [VEHICLE_TYPES.MOTORCYCLE]: 2,
  [VEHICLE_TYPES.CAR]: 4,
  [VEHICLE_TYPES.VAN]: 6,
};

const DAILY_CAP_RATES_BY_VEHICLE = {
  [VEHICLE_TYPES.MOTORCYCLE]: 10,
  [VEHICLE_TYPES.CAR]: 20,
  [VEHICLE_TYPES.VAN]: 30,
};

const MINUTES_FOR_FREE_FEE = 15;
const LOST_TICKET_PENALTY_FEE_VALUE = 50;
const FREE_FEE_VALUE = 0;

function isValidDate(date) {
  return date instanceof Date && !Number.isNaN(Number(date));
}

function ensureAreValidDatesObjects({ entryAt, exitAt }) {
  if (!isValidDate(entryAt) || !isValidDate(exitAt)) {
    throw new RangeError("entryAt and exitAt must be valid Date objects");
  }
}

function getDatesDiffInMs({ entryAt, exitAt }) {
  return exitAt.getTime() - entryAt.getTime();
}

function convertMillisecondsToMinutes(ms) {
  return ms / 60000;
}

function convertMinutesInHours(mins) {
  return Math.ceil(mins / 60);
}

function convertMinutesToDays(mins) {
  return Math.max(1, Math.ceil(mins / 1440));
}

function ensureExitIsEqualOrAfterEntryDate({ entryAt, exitAt }) {
  const diff = getDatesDiffInMs({ entryAt, exitAt });

  if (diff < 0) {
    throw new RangeError("exitAt must not be before entryAt");
  }
}

function isValidVehicleType(type) {
  return Object.hasOwn(VEHICLE_TYPES, type);
}

function ensureVehicleTypeIsValid(type) {
  if (!isValidVehicleType(type)) {
    throw new RangeError(`Unsupported vehicle type: ${type}`);
  }
}

function calculateHourlyFee({ vehicleType, elapsedMins }) {
  return convertMinutesInHours(elapsedMins) * HOURLY_RATES_BY_VEHICLE[vehicleType];
}

function calculateDailyCapFee({ vehicleType, elapsedMins }) {
  return convertMinutesToDays(elapsedMins) * DAILY_CAP_RATES_BY_VEHICLE[vehicleType];
}

function calculateParkingFee(context) {
  const { entryAt, exitAt, vehicleType } = context;

  ensureAreValidDatesObjects({ entryAt, exitAt });
  ensureExitIsEqualOrAfterEntryDate({ entryAt, exitAt });
  ensureVehicleTypeIsValid(vehicleType);

  const datesDiffInMinutes = convertMillisecondsToMinutes(getDatesDiffInMs({ entryAt, exitAt }));

  if (datesDiffInMinutes <= MINUTES_FOR_FREE_FEE) {
    return FREE_FEE_VALUE;
  }

  let hourlyFee = calculateHourlyFee({ elapsedMins: datesDiffInMinutes, vehicleType });
  const dailyCapFee = calculateDailyCapFee({ elapsedMins: datesDiffInMinutes, vehicleType });

  if (hourlyFee > dailyCapFee) {
    hourlyFee = dailyCapFee;
  }

  if (context.hasLostTicket) {
    hourlyFee += LOST_TICKET_PENALTY_FEE_VALUE;
  }

  return hourlyFee;
}

export { calculateParkingFee };
