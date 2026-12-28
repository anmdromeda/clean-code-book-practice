// Tests for the exercise (Chapter 7)
// Idea: Prove that the warehouse picking route uses exceptions with caller-focused error types
// and context instead of return codes or sentinel values, while preserving route calculation.
// What to do:
// 1. Import `buildPickingRoute`, `InvalidOrderError`, `UnknownSkuError`,
//    `InsufficientStockError`, and `OverweightOrderError` and cover these cases: grouped and
//    sorted stops, default weight limit, exact weight boundary, invalid weight limit, invalid
//    orders, unknown SKUs, insufficient stock, and overweight orders.
// 2. Verify that inputs are not mutated and mutating a returned route does not affect later calls.

import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPickingRoute,
  InvalidOrderError,
  UnknownSkuError,
  InsufficientStockError,
  OverweightOrderError,
} from "./exercise.mjs";

function createOrder() {
  return {
    id: "ORD-100",
    items: [
      { sku: "WASHER-10", quantity: 8 },
      { sku: "BOLT-10", quantity: 4 },
      { sku: "NUT-10", quantity: 2 },
    ],
  };
}

function createStock() {
  return [
    { sku: "NUT-10", aisle: 2, bin: "B4", available: 10, unitWeightKg: 0.25 },
    { sku: "BOLT-10", aisle: 1, bin: "A3", available: 20, unitWeightKg: 0.5 },
    { sku: "WASHER-10", aisle: 2, bin: "B1", available: 30, unitWeightKg: 0.125 },
  ];
}

test("builds a picking route grouped by aisle and sorted by SKU", () => {
  const route = buildPickingRoute({
    order: createOrder(),
    stock: createStock(),
  });

  assert.deepEqual(route, {
    orderId: "ORD-100",
    stops: [
      {
        aisle: 1,
        items: [{ sku: "BOLT-10", bin: "A3", quantity: 4 }],
      },
      {
        aisle: 2,
        items: [
          { sku: "NUT-10", bin: "B4", quantity: 2 },
          { sku: "WASHER-10", bin: "B1", quantity: 8 },
        ],
      },
    ],
    totalWeightKg: 3.5,
  });
});

test("accepts an order whose weight equals the limit and rejects invalid limits", () => {
  const exactRoute = buildPickingRoute({
    order: createOrder(),
    stock: createStock(),
    maxWeightKg: 3.5,
  });

  assert.equal(exactRoute.totalWeightKg, 3.5);

  for (const invalidLimit of [0, -2, Number.NaN, Number.POSITIVE_INFINITY, "5"]) {
    assert.throws(
      () =>
        buildPickingRoute({
          order: createOrder(),
          stock: createStock(),
          maxWeightKg: invalidLimit,
        }),
      {
        name: "RangeError",
        message: "maxWeightKg must be a positive number",
      },
    );
  }
});

test("throws InvalidOrderError with order context for invalid orders", () => {
  const emptyOrder = { id: "ORD-200", items: [] };

  assert.throws(
    () => buildPickingRoute({ order: emptyOrder, stock: createStock() }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof InvalidOrderError);
      assert.equal(error.name, "InvalidOrderError");
      assert.equal(error.orderId, "ORD-200");
      assert.equal(error.message, "Order ORD-200 must contain at least one item");
      return true;
    },
  );

  const invalidQuantityOrder = {
    id: "ORD-201",
    items: [{ sku: "BOLT-10", quantity: 0 }],
  };

  assert.throws(
    () => buildPickingRoute({ order: invalidQuantityOrder, stock: createStock() }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof InvalidOrderError);
      assert.equal(error.name, "InvalidOrderError");
      assert.equal(error.orderId, "ORD-201");
      assert.equal(error.sku, "BOLT-10");
      assert.equal(error.message, "Order ORD-201 has invalid quantity for SKU BOLT-10");
      return true;
    },
  );
});

test("throws UnknownSkuError with the SKU and order ID", () => {
  const order = {
    id: "ORD-202",
    items: [{ sku: "GEAR-99", quantity: 1 }],
  };

  assert.throws(
    () => buildPickingRoute({ order, stock: createStock() }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof UnknownSkuError);
      assert.equal(error.name, "UnknownSkuError");
      assert.equal(error.sku, "GEAR-99");
      assert.equal(error.orderId, "ORD-202");
      assert.equal(error.message, "Unknown SKU GEAR-99 in order ORD-202");
      return true;
    },
  );
});

test("throws InsufficientStockError with requested and available quantities", () => {
  const order = {
    id: "ORD-203",
    items: [{ sku: "NUT-10", quantity: 12 }],
  };

  assert.throws(
    () => buildPickingRoute({ order, stock: createStock() }),
    (error) => {
      console.log(error);
      assert.ok(error instanceof Error);
      assert.ok(error instanceof InsufficientStockError);
      assert.equal(error.name, "InsufficientStockError");
      assert.equal(error.sku, "NUT-10");
      assert.equal(error.orderId, "ORD-203");
      assert.equal(error.requested, 12);
      assert.equal(error.available, 10);
      assert.equal(error.message, "Insufficient stock for SKU NUT-10 in order ORD-203: requested 12, available 10");
      return true;
    },
  );
});

test("throws OverweightOrderError with weights and order ID", () => {
  const order = {
    id: "ORD-204",
    items: [
      { sku: "BOLT-10", quantity: 4 },
      { sku: "WASHER-10", quantity: 8 },
    ],
  };

  assert.throws(
    () =>
      buildPickingRoute({
        order,
        stock: createStock(),
        maxWeightKg: 2.5,
      }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof OverweightOrderError);
      assert.equal(error.name, "OverweightOrderError");
      assert.equal(error.orderId, "ORD-204");
      assert.equal(error.totalWeightKg, 3);
      assert.equal(error.maxWeightKg, 2.5);
      assert.equal(error.message, "Order ORD-204 weighs 3kg, exceeding the 2.5kg limit");
      return true;
    },
  );
});

test("does not mutate inputs and returns fresh route data", () => {
  const order = createOrder();
  const stock = createStock();
  const orderSnapshot = structuredClone(order);
  const stockSnapshot = structuredClone(stock);

  const firstRoute = buildPickingRoute({
    order,
    stock,
    maxWeightKg: 4,
  });

  firstRoute.stops[0].items.push({ sku: "EXTRA", bin: "Z9", quantity: 99 });
  firstRoute.stops[0].items[0].quantity = 999;

  const secondRoute = buildPickingRoute({
    order,
    stock,
    maxWeightKg: 4,
  });

  assert.deepEqual(order, orderSnapshot);
  assert.deepEqual(stock, stockSnapshot);
  assert.deepEqual(secondRoute, {
    orderId: "ORD-100",
    stops: [
      {
        aisle: 1,
        items: [{ sku: "BOLT-10", bin: "A3", quantity: 4 }],
      },
      {
        aisle: 2,
        items: [
          { sku: "NUT-10", bin: "B4", quantity: 2 },
          { sku: "WASHER-10", bin: "B1", quantity: 8 },
        ],
      },
    ],
    totalWeightKg: 3.5,
  });
});
