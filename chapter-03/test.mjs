// Tests for the exercise (Chapter 3)
// Idea: Prove that splitting a large function into small functions preserves its output contract
// and removes input mutations and hidden state.
// What to do:
// 1. Import your refactored function and cover these cases: sorted leaderboard with tied ranks
//    and a disqualified participant, default penalty, empty list, and invalid input.
// 2. Verify that the result is deterministic and that the input array and its objects are not mutated.

import assert from "node:assert/strict";
import test from "node:test";
import { formatLeaderboard } from "./exercise.mjs";

test("formats eligible participants with competition ranks and disqualified last", () => {
  const participants = [
    { name: "Bob", score: 95, penaltySeconds: 30 },
    { name: "Alice", score: 100, penaltySeconds: 12 },
    { name: "Carol", score: 95, penaltySeconds: 10 },
    { name: "Dave", score: 0, penaltySeconds: 0, disqualified: true },
    { name: "Eve", score: 95, penaltySeconds: 10 },
  ];

  const result = formatLeaderboard(participants);

  assert.equal(
    result,
    [
      "1. Alice | 100 pts | 12s penalty",
      "2. Carol | 95 pts | 10s penalty",
      "2. Eve | 95 pts | 10s penalty",
      "4. Bob | 95 pts | 30s penalty",
      "DQ. Dave | disqualified",
    ].join("\n"),
  );
});

test("defaults a missing penalty to 0 and trims names", () => {
  const result = formatLeaderboard([{ name: "  Frank  ", score: 50 }]);

  assert.equal(result, "1. Frank | 50 pts | 0s penalty");
});

test("returns a clear message for an empty leaderboard", () => {
  assert.equal(formatLeaderboard([]), "No participants");
});

test("throws an explicit RangeError for invalid input", () => {
  assert.throws(() => formatLeaderboard([{ name: "Zed", score: -5 }]), {
    name: "RangeError",
    message: "Invalid participant: score must be a non-negative number",
  });

  assert.throws(() => formatLeaderboard("not an array"), {
    name: "RangeError",
    message: "participants must be an array",
  });
});

test("does not mutate the input array or its objects", () => {
  const participants = [
    { name: "  Bob  ", score: 95, penaltySeconds: 30 },
    { name: "Alice", score: 100, penaltySeconds: 12 },
    { name: "Dave", score: 0, disqualified: true },
  ];
  const snapshot = structuredClone(participants);

  const result = formatLeaderboard(participants);

  assert.match(
    result,
    /^1\. Alice \| 100 pts \| 12s penalty\n2\. Bob \| 95 pts \| 30s penalty\nDQ\. Dave \| disqualified$/,
  );
  assert.deepEqual(participants, snapshot);
});
