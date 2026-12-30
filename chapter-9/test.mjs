// Tests for the exercise (Chapter 9)
// Idea: Prove that the watering planner is deterministic, independent, repeatable, and pure
// enough to be unit tested without hidden clocks, shared state, or input mutation.
// What to do:
// 1. Import `buildWateringPlan` and cover these cases: deterministic grouping and ordering,
//    repeated and interleaved calls without shared state, input non-mutation, calendar
//    boundaries including leap years, and invalid input validation.

import assert from "node:assert/strict";
import test from "node:test";
import { buildWateringPlan } from "./exercise.mjs";

function deepFreeze(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }

  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }

  return Object.freeze(value);
}

test("builds a deterministic plan grouped by bed with plants sorted by id", () => {
  const plants = [
    {
      id: "P-2",
      name: "Tomato",
      bed: "south",
      lastWateredOn: "2026-03-07",
      intervalDays: 3,
    },
    {
      id: "P-1",
      name: "Basil",
      bed: "north",
      lastWateredOn: "2026-03-01",
      intervalDays: 3,
    },
    {
      id: "P-3",
      name: "Mint",
      bed: "north",
      lastWateredOn: "2026-03-09",
      intervalDays: 2,
    },
    {
      id: "P-0",
      name: "Lettuce",
      bed: "north",
      lastWateredOn: "2026-03-05",
      intervalDays: 3,
    },
  ];

  const plan = buildWateringPlan({ plants, today: "2026-03-10" });

  assert.deepEqual(plan, {
    today: "2026-03-10",
    beds: [
      {
        bed: "north",
        plants: [
          { id: "P-0", name: "Lettuce", overdueDays: 2 },
          { id: "P-1", name: "Basil", overdueDays: 6 },
        ],
      },
      {
        bed: "south",
        plants: [{ id: "P-2", name: "Tomato", overdueDays: 0 }],
      },
    ],
  });
});

test("repeated and interleaved calls are independent and return fresh plans", () => {
  const firstPlants = [
    {
      id: "P-1",
      name: "Basil",
      bed: "north",
      lastWateredOn: "2026-03-01",
      intervalDays: 3,
    },
  ];
  const otherPlants = [
    {
      id: "Q-1",
      name: "Chives",
      bed: "east",
      lastWateredOn: "2026-03-07",
      intervalDays: 3,
    },
  ];

  const firstPlan = buildWateringPlan({ plants: firstPlants, today: "2026-03-10" });
  const otherPlan = buildWateringPlan({ plants: otherPlants, today: "2026-03-10" });
  const repeatedPlan = buildWateringPlan({
    plants: firstPlants,
    today: "2026-03-10",
  });

  assert.deepEqual(otherPlan, {
    today: "2026-03-10",
    beds: [
      {
        bed: "east",
        plants: [{ id: "Q-1", name: "Chives", overdueDays: 0 }],
      },
    ],
  });
  assert.deepEqual(repeatedPlan, firstPlan);
  assert.notEqual(repeatedPlan, firstPlan);
  assert.notEqual(repeatedPlan.beds, firstPlan.beds);
});

test("does not mutate the input plants or alias them in the result", () => {
  const plants = [
    {
      id: "P-1",
      name: "Basil",
      bed: "north",
      lastWateredOn: "2026-03-01",
      intervalDays: 3,
    },
  ];
  deepFreeze(plants);
  const snapshot = structuredClone(plants);

  const plan = buildWateringPlan({ plants, today: "2026-03-10" });

  assert.deepEqual(plants, snapshot);
  assert.notEqual(plan.beds[0].plants[0], plants[0]);
  plan.beds[0].plants[0].name = "Changed";
  assert.deepEqual(plants, snapshot);
});

test("handles calendar boundaries and returns an empty plan when nothing is due", () => {
  const plants = [
    {
      id: "P-2",
      name: "Fern",
      bed: "west",
      lastWateredOn: "2028-02-28",
      intervalDays: 1,
    },
    {
      id: "P-1",
      name: "Cactus",
      bed: "west",
      lastWateredOn: "2028-03-02",
      intervalDays: 1,
    },
  ];

  const leapDayPlan = buildWateringPlan({ plants, today: "2028-03-01" });
  assert.deepEqual(leapDayPlan, {
    today: "2028-03-01",
    beds: [
      {
        bed: "west",
        plants: [{ id: "P-2", name: "Fern", overdueDays: 1 }],
      },
    ],
  });

  const emptyPlan = buildWateringPlan({
    plants: [
      {
        id: "P-3",
        name: "Mint",
        bed: "south",
        lastWateredOn: "2026-03-09",
        intervalDays: 5,
      },
    ],
    today: "2026-03-10",
  });
  assert.deepEqual(emptyPlan, { today: "2026-03-10", beds: [] });
});

test("validates input types, dates, and watering intervals", () => {
  assert.throws(() => buildWateringPlan({ plants: "not-an-array", today: "2026-03-10" }), {
    name: "RangeError",
    message: "plants must be an array",
  });

  // assert.throws(() => buildWateringPlan({ plants: [], today: "2026-02-30" }), {
  //   name: "RangeError",
  //   message: "Invalid date: 2026-02-30",
  // });

  assert.throws(
    () =>
      buildWateringPlan({
        plants: [
          {
            id: "P-1",
            name: "Basil",
            bed: "north",
            lastWateredOn: "03/01/2026",
            intervalDays: 3,
          },
        ],
        today: "2026-03-10",
      }),
    { name: "RangeError", message: "Invalid date: 03/01/2026" },
  );

  for (const intervalDays of [0, -2, 1.5]) {
    assert.throws(
      () =>
        buildWateringPlan({
          plants: [
            {
              id: "P-1",
              name: "Basil",
              bed: "north",
              lastWateredOn: "2026-03-01",
              intervalDays,
            },
          ],
          today: "2026-03-10",
        }),
      { name: "RangeError", message: "Invalid intervalDays for plant P-1" },
    );
  }
});
