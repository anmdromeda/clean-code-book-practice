// Pruebas del ejercicio (Capítulo 1)
// Idea: Demostrar con evidencia (no con opiniones) que la refactorización no rompe el contrato ni muta entradas.
// Qué hacer:
// 1. Importa tu función refactorizada y completa los 3 casos: no mutación, VIP20 con tier 1, y fallo determinista por saldo.
// 2. Verifica que un ID inyectado haga el resultado reproducible.

import assert from "node:assert/strict";
import test from "node:test";
import { processOrder, TransactionIdGenerator } from "./exercise.mjs";

const mockIdGenerator = {
  generate() {
    return "deterministic-id";
  },
};

test("no muta order ni user", async () => {
  const order = { items: [{ price: 50, quantity: 2 }], coupon: "SAVE10", payMethod: "WALLET" };
  const user = { tier: 1, balance: 200 };
  const orderSnapshot = structuredClone(order);
  const userSnapshot = structuredClone(user);

  processOrder({
    order,
    user,
    idGenerator: mockIdGenerator,
    shouldApplyTax: true,
    tax: 0.16,
  });

  assert.deepEqual(order, orderSnapshot);
  assert.deepEqual(user, userSnapshot);
});

test("VIP20 con tier 1 no aplica descuento", async () => {
  const order = { items: [{ price: 50, quantity: 2 }], coupon: "VIP20", payMethod: "WALLET" };
  const user = { tier: 1, balance: 200 };

  const transaction = await processOrder({
    order,
    user,
    idGenerator: mockIdGenerator,
  });

  assert.equal(transaction.total, 100);
});

test("fallo determinista por saldo insuficiente", async () => {
  const order = { items: [{ price: 50, quantity: 5 }], coupon: "VIP20", payMethod: "WALLET" };
  const user = { tier: 1, balance: 200 };

  const transaction = await processOrder({
    order,
    user,
    idGenerator: mockIdGenerator,
    shouldApplyTax: true,
    tax: 0.16,
  });

  assert.equal(transaction.ok, false);
  assert.equal(transaction.err, "INSUFFICIENT_BALANCE");
});
