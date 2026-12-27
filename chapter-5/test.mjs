// Tests for the exercise (Chapter 5)
// Idea: Prove that reformatting the code for readability preserves the meeting-room availability
// contract, including half-open interval boundaries, capacity filtering, sorting, and errors.
// What to do:
// 1. Import `findAvailableRooms` and cover these cases: available rooms sorted with capacity
//    filtering, empty result, default capacity, invalid input, and non-mutation of inputs.
// 2. Verify that back-to-back bookings do not count as conflicts.

import assert from "node:assert/strict";
import test from "node:test";
import { findAvailableRooms } from "./exercise.mjs";

const requestStart = new Date("2026-04-10T10:00:00.000Z");
const requestEnd = new Date("2026-04-10T11:00:00.000Z");

test("returns available rooms sorted by id with capacity filtering", () => {
  const rooms = [
    { id: "C", capacity: 10 },
    { id: "A", capacity: 6 },
    { id: "D", capacity: 4 },
    { id: "B", capacity: 10 },
  ];

  const bookings = [
    { roomId: "A", startAt: new Date("2026-04-10T09:00:00.000Z"), endAt: requestStart },
    { roomId: "C", startAt: new Date("2026-04-10T10:30:00.000Z"), endAt: new Date("2026-04-10T11:30:00.000Z") },
    { roomId: "B", startAt: requestEnd, endAt: new Date("2026-04-10T12:00:00.000Z") },
    { roomId: "D", startAt: new Date("2026-04-10T10:15:00.000Z"), endAt: new Date("2026-04-10T10:45:00.000Z") },
  ];

  const available = findAvailableRooms({
    rooms,
    bookings,
    startAt: requestStart,
    endAt: requestEnd,
    minimumCapacity: 6,
  });

  assert.deepEqual(available, ["A", "B"]);
});

test("returns an empty array when every eligible room is booked", () => {
  const rooms = [
    { id: "A", capacity: 8 },
    { id: "B", capacity: 12 },
  ];
  const bookings = [
    { roomId: "A", startAt: new Date("2026-04-10T10:15:00.000Z"), endAt: new Date("2026-04-10T10:30:00.000Z") },
    { roomId: "B", startAt: new Date("2026-04-10T09:00:00.000Z"), endAt: new Date("2026-04-10T12:00:00.000Z") },
  ];

  const available = findAvailableRooms({
    rooms,
    bookings,
    startAt: requestStart,
    endAt: requestEnd,
  });

  assert.deepEqual(available, []);
});

test("defaults minimumCapacity to 0", () => {
  const rooms = [
    { id: "Room-B", capacity: 2 },
    { id: "Room-A", capacity: 5 },
  ];

  const available = findAvailableRooms({
    rooms,
    bookings: [],
    startAt: requestStart,
    endAt: requestEnd,
  });

  assert.deepEqual(available, ["Room-A", "Room-B"]);
});

test("throws explicit RangeError for invalid dates and boundaries", () => {
  const rooms = [{ id: "A", capacity: 4 }];

  assert.throws(
    () =>
      findAvailableRooms({
        rooms,
        bookings: [],
        startAt: new Date("not-a-date"),
        endAt: requestEnd,
      }),
    {
      name: "RangeError",
      message: "startAt and endAt must be valid Date objects",
    },
  );

  assert.throws(
    () =>
      findAvailableRooms({
        rooms,
        bookings: [],
        startAt: requestStart,
        endAt: requestStart,
      }),
    {
      name: "RangeError",
      message: "endAt must be after startAt",
    },
  );

  assert.throws(
    () =>
      findAvailableRooms({
        rooms,
        bookings: [],
        startAt: requestStart,
        endAt: requestEnd,
        minimumCapacity: -1,
      }),
    {
      name: "RangeError",
      message: "minimumCapacity must be a non-negative number",
    },
  );
});

test("does not mutate the rooms, bookings, or dates", () => {
  const rooms = [
    { id: "C", capacity: 8 },
    { id: "A", capacity: 4 },
  ];

  const bookings = [
    { roomId: "A", startAt: new Date("2026-04-10T12:00:00.000Z"), endAt: new Date("2026-04-10T13:00:00.000Z") },
  ];

  const input = {
    rooms,
    bookings,
    startAt: requestStart,
    endAt: requestEnd,
    minimumCapacity: 4,
  };
  const snapshot = structuredClone(input);

  const available = findAvailableRooms(input);

  assert.deepEqual(available, ["A", "C"]);
  assert.deepEqual(input, snapshot);
});
