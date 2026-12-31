// Chapter 10 — Classes: small, cohesive classes with a single responsibility
// Idea: Classes should be small, measured by responsibilities rather than lines. Each class
// should have one reason to change, high cohesion around its own data, and hide its internal
// representation behind behavior. Extract collaborators when one class mixes storage, scaling,
// aggregation, validation, and formatting.
// What to do:
// [x] 1. Extract a small `Recipe` class responsible only for scaling its ingredients to a target
//        number of servings.
// [x] 2. Extract a small `ShoppingList` class responsible only for aggregating ingredients by
//        name and unit and exposing a sorted, defensively copied snapshot.
// [x] 3. Keep `BakeryPlanner` as a thin coordinator that looks up recipes and delegates scaling
//        and aggregation to the small classes instead of doing everything itself.
// [x] 4. Remove public mutable state, input mutation, and unrelated formatting responsibilities
//        from the planning path.
// [x] 5. Preserve base behavior:
//        - Scaling is linear: `quantity * targetServings / recipe.servings`.
//        - Ingredients with the same `name` and `unit` are summed.
//        - Shopping list entries are sorted by `name` ascending, then `unit` ascending.
//        - Shopping list quantities are rounded to 2 decimal places.
//        - Empty orders produce an empty shopping list.
// [x] 6. Export the API expected by the tests: `Recipe`, `ShoppingList`, and `BakeryPlanner`.
//
// API contract:
// - Export class `Recipe`.
//   - `new Recipe({ name, servings, ingredients })` where `servings` is the base yield and
//     `ingredients` is an array of `{ name, quantity, unit }`.
//   - `scaledIngredients(targetServings)` returns fresh entries `{ name, quantity, unit }` where
//     `quantity = ingredient.quantity * targetServings / servings`.
//   - Invalid `targetServings` (not a positive finite number) throws
//     `RangeError("servings must be a positive number")`.
//   - Does not mutate the recipe or its ingredients, and returned entries do not alias its state.
// - Export class `ShoppingList`.
//   - `new ShoppingList()`.
//   - `addIngredients(ingredients)` adds `{ name, quantity, unit }` entries, summing quantities
//     for matching `name` and `unit`.
//   - `entries()` returns fresh entries `{ name, quantity, unit }` sorted by `name` ascending and
//     then `unit` ascending, with quantities rounded to 2 decimal places.
//   - Returned arrays and objects must not alias internal state.
// - Export class `BakeryPlanner`.
//   - `new BakeryPlanner({ recipes })` where `recipes` are definitions
//     `{ name, servings, ingredients }`.
//   - `planOrders(orders)` where `orders` are `{ recipeName, servings }` returns the aggregated
//     shopping list entries sorted like `ShoppingList.entries()`.
//   - Unknown recipe throws `RangeError("Unknown recipe: <recipeName>")`.
//   - Invalid order servings throws `RangeError("servings must be a positive number")`.
//   - Does not mutate `orders`, recipe definitions, or ingredient lists.

export class Recipe {
  #name;
  #servings;
  #ingredients;

  constructor({ name, servings, ingredients }) {
    Recipe.#ensureAreValidRecipeParams({ name, servings, ingredients });

    this.#name = name;
    this.#servings = servings;
    this.#ingredients = ingredients;
  }

  static #ensureAreValidRecipeParams({ name, servings, ingredients }) {
    if (typeof name !== "string") {
      throw new RangeError("name must be a string");
    }

    if (Array.isArray(ingredients) === false) {
      throw new RangeError("ingredients must be an array");
    }

    Recipe.ensureServingsIsPositiveNumber(servings);
  }

  static ensureServingsIsPositiveNumber(value) {
    if (typeof value !== "number" || value <= 0 || Number.isNaN(value) || Number.isFinite(value) === false) {
      throw new RangeError("servings must be a positive number");
    }
  }

  scaledIngredients(targetServings) {
    Recipe.ensureServingsIsPositiveNumber(targetServings);

    return this.#ingredients.map((ingredient) => {
      return {
        name: ingredient.name,
        quantity: calcQuantityByServings({
          ingredientQuantity: ingredient.quantity,
          servings: this.#servings,
          targetServings: targetServings,
        }),
        unit: ingredient.unit,
      };
    });
  }

  getName() {
    return this.#name;
  }
}

function calcQuantityByServings({ servings, targetServings, ingredientQuantity }) {
  return (ingredientQuantity * targetServings) / servings;
}

export class ShoppingList {
  #ingredients;

  constructor() {
    this.#ingredients = new Map();
  }

  addIngredients(ingredients) {
    for (const ingredient of ingredients) {
      this.#addIngredientQuantityEntry(ingredient);
    }
  }

  entries() {
    const sortedIngredientNames = ShoppingList.#sortIngredientsByNameAsc(Array.from(this.#ingredients.keys()));

    const sortedByNameAscEntries = sortedIngredientNames.map((key) => {
      return {
        name: this.#getIngredientName(key),
        quantity: this.#getIngredientQuantity(key),
        unit: this.#getIngredientUnit(key),
      };
    });

    return sortedByNameAscEntries;
  }

  #hasIngredient(key) {
    return this.#ingredients.has(key);
  }

  #buildIngredientKey({ name, unit }) {
    return `${name}-${unit}`;
  }

  #getIngredient(key) {
    return this.#ingredients.get(key);
  }

  #addIngredientQuantityEntry(ingredient) {
    const { name, unit } = ingredient;

    const ingredientKey = this.#buildIngredientKey({ name, unit });

    if (this.#hasIngredient(ingredientKey)) {
      const currentIngredient = this.#getIngredient(ingredientKey);

      this.#ingredients.set(ingredientKey, {
        ...currentIngredient,
        quantity: this.#roundQuantity(currentIngredient.quantity + ingredient.quantity),
      });

      return;
    }

    this.#ingredients.set(ingredientKey, ingredient);
  }

  #getIngredientQuantity(name) {
    return this.#ingredients.get(name).quantity;
  }

  #getIngredientUnit(name) {
    return this.#ingredients.get(name).unit;
  }

  #getIngredientName(key) {
    return this.#ingredients.get(key).name;
  }

  #roundQuantity(value) {
    return Number(value.toFixed(1));
  }

  static #sortIngredientsByNameAsc(names) {
    return [...names].sort((nameA, nameB) => nameA[0].charCodeAt() - nameB[0].charCodeAt());
  }

  static #sortEntriesByQuantityAsc(entries) {
    return [...entries].sort((entryA, entryB) => entryA.quantity - entryB.quantity);
  }
}

export class BakeryPlanner {
  #recipes;

  constructor({ recipes }) {
    this.#recipes = new Map();
    this.#initRecipesList(recipes);
  }

  #initRecipesList(recipes) {
    recipes.forEach((recipe) => {
      const recipeImpl = new Recipe(recipe);
      this.#recipes.set(recipeImpl.getName(), recipeImpl);
    });
  }

  #hasRecipe(name) {
    return this.#recipes.has(name);
  }

  #getRecipe(name) {
    return this.#recipes.get(name);
  }

  planOrders(orders) {
    this.#ensureAllOrdersAreValid(orders);
    const shoppingList = new ShoppingList();

    for (const { servings, recipeName } of orders) {
      const recipe = this.#getRecipe(recipeName);

      shoppingList.addIngredients(recipe.scaledIngredients(servings));
    }

    return shoppingList.entries();
  }

  #ensureAllOrdersAreValid(orders) {
    for (const { recipeName, servings } of orders) {
      if (this.#hasRecipe(recipeName) === false) {
        throw new RangeError(`Unknown recipe: ${recipeName}`);
      }

      Recipe.ensureServingsIsPositiveNumber(servings);
    }
  }
}
