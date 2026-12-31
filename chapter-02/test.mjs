// Pruebas del ejercicio (Capítulo 2)
// Idea: Demostrar que renombrar para expresar intención y usar el dominio no cambia el contrato.
// Qué hacer:
// 1. Importa la función refactorizada y cubre los casos: plazo según membresía, límite alcanzado y ejemplar no disponible.
// 2. Verifica que el resultado sea determinista con un generador de IDs inyectado y que no se muten las entradas.

import assert from "node:assert/strict";
import test from "node:test";
import { lendBook, LoanIdGenerator } from "./exercise.mjs";

const mockIdGenerator = {
  generate() {
    return "deterministic-loan-id";
  },
};

const borrowedAt = new Date("2026-01-10T00:00:00.000Z");

test("un socio premium obtiene un plazo de 21 días y un ID determinista", () => {
  const member = { id: "M-1", membership: "PREMIUM", loans: [] };
  const book = { id: "B-1", availableCopies: 2 };

  const result = lendBook({
    member,
    book,
    borrowedAt,
    idGenerator: mockIdGenerator,
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.loan, {
    id: "deterministic-loan-id",
    bookId: "B-1",
    memberId: "M-1",
    borrowedAt: "2026-01-10T00:00:00.000Z",
    dueAt: "2026-01-31T00:00:00.000Z",
  });
});

test("un socio estándar con el límite de préstamos alcanzado no puede pedir otro", () => {
  const member = {
    id: "M-2",
    membership: "STANDARD",
    loans: [
      { returnedAt: null },
      { returnedAt: null },
      { returnedAt: "2026-01-05T00:00:00.000Z" },
    ],
  };
  const book = { id: "B-2", availableCopies: 1 };

  const result = lendBook({
    member,
    book,
    borrowedAt,
    idGenerator: mockIdGenerator,
  });

  assert.equal(result.ok, false);
  assert.equal(result.err, "LOAN_LIMIT_EXCEEDED");
});

test("un ejemplar no disponible no se puede prestar", () => {
  const member = { id: "M-3", membership: "STANDARD", loans: [] };
  const book = { id: "B-3", availableCopies: 0 };

  const result = lendBook({
    member,
    book,
    borrowedAt,
    idGenerator: mockIdGenerator,
  });

  assert.equal(result.ok, false);
  assert.equal(result.err, "BOOK_NOT_AVAILABLE");
});

test("no muta las entradas", () => {
  const member = { id: "M-4", membership: "STANDARD", loans: [] };
  const book = { id: "B-4", availableCopies: 3 };
  const memberSnapshot = structuredClone(member);
  const bookSnapshot = structuredClone(book);
  const borrowedAtSnapshot = new Date(borrowedAt);

  lendBook({
    member,
    book,
    borrowedAt,
    idGenerator: mockIdGenerator,
  });

  assert.deepEqual(member, memberSnapshot);
  assert.deepEqual(book, bookSnapshot);
  assert.deepEqual(borrowedAt, borrowedAtSnapshot);
});

test("el generador de IDs por defecto produce un identificador", () => {
  const generatedId = new LoanIdGenerator().generate();

  assert.equal(typeof generatedId, "string");
  assert.ok(generatedId.length > 0);
});
