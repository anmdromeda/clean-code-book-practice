// Chapter 7 — Error Handling: use exceptions with context and keep normal flow clean
// Idea: Handle errors with exceptions rather than return codes or sentinel values. Define
// exception classes in terms of the caller's needs, include useful context, and keep validation
// and error handling out of the happy path.
// What to do:
// [ ] 1. Replace sentinel and error-code returns (`null`, strings, error objects, `-1`) with
//        thrown exceptions.
// [ ] 2. Define and export caller-focused error classes with explicit messages and context:
//        `InvalidOrderError`, `UnknownSkuError`, `InsufficientStockError`, `OverweightOrderError`.
// [ ] 3. Remove swallowed errors and silent fallbacks: invalid `maxWeightKg` must throw
//        RangeError("maxWeightKg must be a positive number") instead of falling back to 10.
// [ ] 4. Preserve base behavior:
//        - Stops are grouped by aisle and sorted by aisle ascending.
//        - Items within each stop are sorted by SKU ascending.
//        - Each stop item is `{ sku, bin, quantity }`.
//        - `totalWeightKg` is the sum of `unitWeightKg * quantity`.
//        - Default `maxWeightKg` is 10.
//        - Do not mutate inputs and return fresh route objects.
// [ ] 5. Export the API expected by the tests: `buildPickingRoute`, `InvalidOrderError`,
//        `UnknownSkuError`, `InsufficientStockError`, and `OverweightOrderError`.
//
// API contract:
// - `buildPickingRoute({ order, stock, maxWeightKg = 10 })` returns:
//   {
//     orderId,
//     stops: [{ aisle, items: [{ sku, bin, quantity }] }],
//     totalWeightKg,
//   }
// - `order`: `{ id, items: [{ sku, quantity }] }`; must have a non-empty items array and every
//   quantity must be a positive integer.
// - `stock`: array of `{ sku, aisle, bin, available, unitWeightKg }`.
// - Invalid `maxWeightKg` throws RangeError("maxWeightKg must be a positive number").
// - Order with no items throws `InvalidOrderError` with message
//   `Order ${orderId} must contain at least one item` and an `orderId` property.
// - Item with invalid quantity throws `InvalidOrderError` with message
//   `Order ${orderId} has invalid quantity for SKU ${sku}` and `orderId` and `sku` properties.
// - Unknown SKU throws `UnknownSkuError` with message
//   `Unknown SKU ${sku} in order ${orderId}` and `sku` and `orderId` properties.
// - Insufficient stock throws `InsufficientStockError` with message
//   `Insufficient stock for SKU ${sku} in order ${orderId}: requested ${quantity}, available ${available}`
//   and `sku`, `orderId`, `requested`, and `available` properties.
// - Total weight above `maxWeightKg` throws `OverweightOrderError` with message
//   `Order ${orderId} weighs ${totalWeightKg}kg, exceeding the ${maxWeightKg}kg limit`
//   and `orderId`, `totalWeightKg`, and `maxWeightKg` properties.

export function buildPickingRoute({ order, maxWeightKg, stock }) {
  OrderValidator.ensureIsValidOrder(order);
  OrderValidator.ensureNonEmptyOrder(order);

  const orderId = order.id;
  const totalWeightKgCalculator = new TotalWeightKgCalculator(maxWeightKg);
  const inspector = new StockInspectorManager({ currentStock: stock, orderId });

  for (const item of order.items) {
    inspector.ensureItemIsEligible(item);

    const stockItem = inspector.findStockItem(item.sku);
    inspector.ensureItemHasStock({ stockItem, item });

    totalWeightKgCalculator.add({ stockItem, item, orderId });

    inspector.createStopByAisleIfNeeded(stockItem);
    inspector.addStopByAisleEntry({ stockItem, item });
  }

  return {
    orderId,
    stops: inspector.getStopsByAisle(),
    totalWeightKg: totalWeightKgCalculator.getTotalValue(),
  };
}

class OrderValidator {
  static ensureIsValidOrder(order) {
    if (order === null || typeof order !== "object" || typeof order.id !== "string") {
      throw new InvalidOrderError({
        message: ORDER_ERRORS.INVALID_ORDER_TYPE,
        orderId: order.id,
      });
    }
  }

  static ensureNonEmptyOrder(order) {
    if (!Array.isArray(order.items) || order.items.length === 0) {
      throw new InvalidOrderError({
        message: ORDER_ERRORS.EMPTY_ORDER(order.id),
        orderId: order.id,
      });
    }
  }

  static ensureIsValidItem({ item, orderId }) {
    if (item === null || typeof item !== "object" || typeof item.sku !== "string") {
      throw new InvalidOrderError({
        message: ORDER_ERRORS.INVALID_ORDER_ITEM_TYPE(orderId),
        orderId,
        sku: item.sku,
      });
    }
  }

  static ensureItemHasValidQuantity({ item, orderId }) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new InvalidOrderError({
        message: ORDER_ERRORS.INVALID_ORDER_ITEM_QUANTITY({ orderId, sku: item.sku }),
        orderId,
        sku: item.sku,
      });
    }
  }
}
export class InvalidOrderError extends Error {
  constructor({ message, orderId, sku }) {
    super(message);
    this.name = "InvalidOrderError";
    this.orderId = orderId;
    this.sku = sku;
  }
}

const ORDER_ERRORS = {
  INVALID_ORDER_TYPE: "Order must be an object and contain an unique id",
  EMPTY_ORDER(id) {
    return `Order ${id} must contain at least one item`;
  },
  INVALID_ORDER_ITEM_TYPE(orderId) {
    return `Order with id ${orderId} has invalid items`;
  },
  INVALID_ORDER_ITEM_QUANTITY({ orderId, sku }) {
    return `Order ${orderId} has invalid quantity for SKU ${sku}`;
  },
};

class StockInspectorManager {
  #stock;
  #orderId;
  #stopsByAisle;

  constructor({ currentStock, orderId }) {
    this.#stock = currentStock;
    this.#orderId = orderId;
    this.#stopsByAisle = new Map();
  }

  ensureItemIsEligible(item) {
    OrderValidator.ensureIsValidItem({ item, orderId: this.#orderId });
    OrderValidator.ensureItemHasValidQuantity({ item, orderId: this.#orderId });
  }

  findStockItem(sku) {
    const stockItem = this.#stock.find((candidate) => candidate.sku === sku);

    if (stockItem === undefined) {
      throw new UnknownSkuError({
        message: `Unknown SKU ${sku} in order ${this.#orderId}`,
        orderId: this.#orderId,
        sku,
      });
    }

    return stockItem;
  }

  ensureItemHasStock({ stockItem, item }) {
    if (stockItem.available < item.quantity) {
      throw new InsufficientStockError({
        sku: item.sku,
        orderId: this.#orderId,
        quantity: item.quantity,
        available: stockItem.available,
      });
    }
  }

  createStopByAisleIfNeeded(stockItem) {
    if (this.#stopsByAisle.has(stockItem.aisle) === false) {
      this.#stopsByAisle.set(stockItem.aisle, []);
    }
  }

  addStopByAisleEntry({ stockItem, item }) {
    const payload = {
      sku: item.sku,
      bin: stockItem.bin,
      quantity: item.quantity,
    };

    this.#stopsByAisle.get(stockItem.aisle).push(payload);
  }

  getStopsByAisle() {
    const entries = [...this.#stopsByAisle.entries()];
    return mapStopsByAisleEntries(sortStopsEntriesAsc(entries));
  }
}

function sortStopsEntriesAsc(entries) {
  return entries.sort(([aisleA], [aisleB]) => aisleA - aisleB);
}

function mapStopsByAisleEntries(items) {
  return items.map(([aisle, items]) => ({
    aisle,
    items: sortStopEntryItemsAlphabeticallyAsc(items),
  }));
}

function sortStopEntryItemsAlphabeticallyAsc(items) {
  return [...items].sort((a, b) => a.sku.localeCompare(b.sku));
}

export class UnknownSkuError extends Error {
  constructor({ message, sku, orderId }) {
    super(message);
    this.sku = sku;
    this.orderId = orderId;
    this.name = "UnknownSkuError";
  }
}

export class InsufficientStockError extends Error {
  constructor({ sku, orderId, quantity, available }) {
    const message = `Insufficient stock for SKU ${sku} in order ${orderId}: requested ${quantity}, available ${available}`;
    super(message);
    this.sku = sku;
    this.orderId = orderId;
    this.requested = quantity;
    this.available = available;
    this.name = "InsufficientStockError";
  }
}

const DEFAULT_MAX_WEIGHT_KG = 10;

class TotalWeightKgCalculator {
  #value;
  #maxLimit;

  constructor(limit) {
    TotalWeightKgCalculator.#ensureIsValidMaxWeightValue(limit);
    this.#value = 0;
    this.#maxLimit = limit ?? DEFAULT_MAX_WEIGHT_KG;
  }

  static #ensureIsValidMaxWeightValue(value) {
    if (value === undefined) {
      return;
    }

    const numberValue = Number(value);

    if (
      typeof value !== "number" ||
      Number.isFinite(numberValue) === false ||
      numberValue <= 0 ||
      Number.isNaN(numberValue)
    ) {
      throw new RangeError("maxWeightKg must be a positive number");
    }
  }

  getTotalValue() {
    return this.#value;
  }

  add({ item, stockItem, orderId }) {
    this.#value += stockItem.unitWeightKg * item.quantity;
    this.#ensureIsWithinLimit(orderId);
  }

  #ensureIsWithinLimit(orderId) {
    if (this.#value > this.#maxLimit) {
      throw new OverweightOrderError({ orderId, maxWeightKg: this.#maxLimit, totalWeightKg: this.#value });
    }
  }
}

export class OverweightOrderError extends Error {
  constructor({ orderId, totalWeightKg, maxWeightKg }) {
    const message = `Order ${orderId} weighs ${totalWeightKg}kg, exceeding the ${maxWeightKg}kg limit`;
    super(message);
    this.orderId = orderId;
    this.totalWeightKg = totalWeightKg;
    this.maxWeightKg = maxWeightKg;
    this.name = "OverweightOrderError";
  }
}
