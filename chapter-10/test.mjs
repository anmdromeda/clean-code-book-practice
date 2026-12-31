// Tests for the exercise (Chapter 10)
// Idea: Prove that the planning responsibility is split into small, cohesive classes: scaling
// belongs to `Recipe`, aggregation and encapsulation belong to `ShoppingList`, and
// `BakeryPlanner` only coordinates them without mutating inputs.
// What to do:
// 1. Import `Recipe`, `ShoppingList`, and `BakeryPlanner` and cover these cases: recipe scaling
//    and invalid servings, shopping-list aggregation with rounding and defensive copies, planner
//    integration with multiple orders, non-mutation of inputs, and unknown recipe errors.

import assert from "node:assert/strict";
import test from "node:test";
import { BakeryPlanner, Recipe, ShoppingList } from "./exercise.mjs";

function deepFreeze(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }

  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }

  return Object.freeze(value);
}

test("Recipe scales ingredients without mutating or aliasing its data", () => {
  const definition = {
    name: "Bread",
    servings: 2,
    ingredients: [
      { name: "Flour", quantity: 500, unit: "g" },
      { name: "Water", quantity: 300, unit: "ml" },
    ],
  };
  const snapshot = structuredClone(definition);
  const recipe = new Recipe(definition);

  const scaled = recipe.scaledIngredients(3);
  const expected = [
    { name: "Flour", quantity: 750, unit: "g" },
    { name: "Water", quantity: 450, unit: "ml" },
  ];

  assert.deepEqual(scaled, expected);
  assert.deepEqual(definition, snapshot);
  assert.notEqual(scaled[0], definition.ingredients[0]);

  scaled[0].quantity = 1;
  assert.deepEqual(recipe.scaledIngredients(3), expected);
});

test("Recipe rejects non-positive or non-finite target servings", () => {
  const recipe = new Recipe({
    name: "Bread",
    servings: 2,
    ingredients: [{ name: "Flour", quantity: 500, unit: "g" }],
  });

  for (const targetServings of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "2"]) {
    assert.throws(() => recipe.scaledIngredients(targetServings), {
      name: "RangeError",
      message: "servings must be a positive number",
    });
  }
});

test("ShoppingList aggregates by name and unit, rounds, sorts, and returns copies", () => {
  const shoppingList = new ShoppingList();

  assert.deepEqual(shoppingList.entries(), []);

  const firstBatch = [
    { name: "Sugar", quantity: 0.1, unit: "kg" },
    { name: "Flour", quantity: 500, unit: "g" },
    { name: "Flour", quantity: 1, unit: "kg" },
  ];
  const firstBatchSnapshot = structuredClone(firstBatch);

  shoppingList.addIngredients(firstBatch);
  shoppingList.addIngredients([
    { name: "Flour", quantity: 250, unit: "g" },
    { name: "Sugar", quantity: 0.2, unit: "kg" },
    { name: "Butter", quantity: 100, unit: "g" },
  ]);

  const entries = shoppingList.entries();

  assert.deepEqual(firstBatch, firstBatchSnapshot);
  assert.deepEqual(entries, [
    { name: "Butter", quantity: 100, unit: "g" },
    { name: "Flour", quantity: 750, unit: "g" },
    { name: "Flour", quantity: 1, unit: "kg" },
    { name: "Sugar", quantity: 0.3, unit: "kg" },
  ]);

  entries[0].quantity = 999;
  entries.push({ name: "Salt", quantity: 1, unit: "g" });

  const freshEntries = shoppingList.entries();
  assert.deepEqual(freshEntries, [
    { name: "Butter", quantity: 100, unit: "g" },
    { name: "Flour", quantity: 750, unit: "g" },
    { name: "Flour", quantity: 1, unit: "kg" },
    { name: "Sugar", quantity: 0.3, unit: "kg" },
  ]);
  assert.notEqual(freshEntries, entries);
});

test("BakeryPlanner coordinates multiple orders without mutating inputs", () => {
  const recipes = [
    {
      name: "Bread",
      servings: 2,
      ingredients: [
        { name: "Flour", quantity: 500, unit: "g" },
        { name: "Water", quantity: 300, unit: "ml" },
      ],
    },
    {
      name: "Cookies",
      servings: 12,
      ingredients: [
        { name: "Flour", quantity: 240, unit: "g" },
        { name: "Sugar", quantity: 120, unit: "g" },
        { name: "Butter", quantity: 100, unit: "g" },
      ],
    },
  ];
  const orders = [
    { recipeName: "Bread", servings: 3 },
    { recipeName: "Cookies", servings: 6 },
    { recipeName: "Bread", servings: 1 },
  ];
  deepFreeze(recipes);
  deepFreeze(orders);
  const recipesSnapshot = structuredClone(recipes);
  const ordersSnapshot = structuredClone(orders);
  const planner = new BakeryPlanner({ recipes });

  const plan = planner.planOrders(orders);

  assert.deepEqual(plan, [
    { name: "Butter", quantity: 50, unit: "g" },
    { name: "Flour", quantity: 1120, unit: "g" },
    { name: "Sugar", quantity: 60, unit: "g" },
    { name: "Water", quantity: 600, unit: "ml" },
  ]);
  assert.deepEqual(recipes, recipesSnapshot);
  assert.deepEqual(orders, ordersSnapshot);
  assert.deepEqual(planner.planOrders(orders), plan);
  assert.deepEqual(planner.planOrders([]), []);
});

test("BakeryPlanner rejects unknown recipes and invalid order servings", () => {
  const planner = new BakeryPlanner({
    recipes: [
      {
        name: "Bread",
        servings: 2,
        ingredients: [{ name: "Flour", quantity: 500, unit: "g" }],
      },
    ],
  });

  assert.throws(() => planner.planOrders([{ recipeName: "Pie", servings: 2 }]), {
    name: "RangeError",
    message: "Unknown recipe: Pie",
  });

  assert.throws(() => planner.planOrders([{ recipeName: "Bread", servings: 0 }]), {
    name: "RangeError",
    message: "servings must be a positive number",
  });
});
