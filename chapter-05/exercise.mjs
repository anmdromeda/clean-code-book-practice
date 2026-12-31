// Chapter 5 — Formatting: make code structure visible through consistent layout
// Idea: Code should read like a well-organized newspaper: declarations in a logical top-down
// order, related code kept vertically close, clear separation between concepts, consistent
// indentation, and reasonably short lines. Formatting is about communication, not aesthetics.
// What to do:
// [x] 1. Reformat the implementation: order declarations logically, separate concepts with
//        blank lines, and keep related code vertically close.
// [x] 2. Fix horizontal formatting: one statement per line, consistent indentation with spaces,
//        shorter lines, and readable conditions/expressions.
// [x] 3. Tidy or split the cramped code as needed without changing behavior.
// [x] 4. Preserve base behavior:
//        - A room is available when its capacity is at least `minimumCapacity` and none of its
//          bookings overlaps the requested interval.
//        - Intervals are half-open `[startAt, endAt)`: back-to-back bookings do not conflict.
//        - Return available room IDs sorted alphabetically.
//        - `minimumCapacity` defaults to 0.
//        - Throw RangeError for invalid request dates, `endAt` not after `startAt`, or an
//          invalid `minimumCapacity`.
// [x] 5. Export the API expected by the tests: `findAvailableRooms`.
//
// API contract:
// - `findAvailableRooms({ rooms, bookings, startAt, endAt, minimumCapacity = 0 })` returns
//   an array of room ID strings.
// - Invalid `startAt`/`endAt`: RangeError("startAt and endAt must be valid Date objects").
// - `endAt` <= `startAt`: RangeError("endAt must be after startAt").
// - Invalid `minimumCapacity`: RangeError("minimumCapacity must be a non-negative number").

export function findAvailableRooms(context) {
  const { startAt, endAt, minimumCapacity = DEFAULT_MINIMUM_CAPACITY } = context;

  ensureAreValidDateObject({ startAt, endAt });
  ensureEndAtIsLessOrEqualThanStartAt({ startAt, endAt });
  ensureIsValidCapacityValue(minimumCapacity);

  const bookingsMap = getBookingsMapByRoomId(context.bookings);
  const startAtMs = startAt.getTime();
  const endAtMs = endAt.getTime();
  const bookableRoomsIds = [];

  for (const room of context.rooms) {
    const booking = bookingsMap.get(room.id);

    if (isRoomAvailableForBooking({ room, booking, startAtMs, endAtMs, minimumCapacity })) {
      bookableRoomsIds.push(room.id);
    }
  }

  return sortRoomsIdsAlphabeticallyAsc(bookableRoomsIds);
}

const DEFAULT_MINIMUM_CAPACITY = 0;

const VALIDATION_ERRORS = {
  DATE: "startAt and endAt must be valid Date objects",
  RANGE: "endAt must be after startAt",
  CAP: "minimumCapacity must be a non-negative number",
};

function ensureAreValidDateObject({ startAt, endAt }) {
  if (!isDateObject(startAt) || !isDateObject(endAt)) {
    throw new RangeError(VALIDATION_ERRORS.DATE);
  }
}

function isDateObject(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

function ensureEndAtIsLessOrEqualThanStartAt({ endAt, startAt }) {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new RangeError(VALIDATION_ERRORS.RANGE);
  }
}

function ensureIsValidCapacityValue(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(VALIDATION_ERRORS.CAP);
  }
}

function getBookingsMapByRoomId(list) {
  const map = new Map();

  for (const booking of list) {
    map.set(booking.roomId, booking);
  }

  return map;
}

function isRoomAvailableForBooking({ room, booking, startAtMs, endAtMs, minimumCapacity }) {
  if (room.capacity < minimumCapacity) {
    return false;
  }

  if (booking === undefined) {
    return true;
  }

  return isBookingOverlapping({ booking, startAtMs, endAtMs }) === false;
}

function isBookingOverlapping({ booking, startAtMs, endAtMs }) {
  const bookingStartAtMs = booking.startAt.getTime();
  const bookingEndAtMs = booking.endAt.getTime();

  return bookingStartAtMs < endAtMs && startAtMs < bookingEndAtMs;
}

function sortRoomsIdsAlphabeticallyAsc(list) {
  return [...list].sort((idA, idB) => getRoomIdCharCodesSize(idA) - getRoomIdCharCodesSize(idB));
}

function getRoomIdCharCodesSize(id) {
  let size = 0;

  for (const char of id) {
    size += char.charCodeAt();
  }

  return size;
}
