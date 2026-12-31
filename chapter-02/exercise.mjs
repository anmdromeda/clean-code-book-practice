// Capítulo 2 — Nombres con significado: intención, dominio y consistencia
// Idea: Un buen nombre revela la intención, usa el vocabulario del dominio y evita que el lector
// tenga que traducir mentalmente abreviaturas, prefijos o nombres engañosos.
// Qué hacer:
// [x] 1. Renombra funciones, clases, variables y constantes para que revelen intención y usen el dominio bibliotecario.
// [x] 2. Elimina abreviaturas, codificaciones, nombres genéricos y nombres engañosos.
// [x] 3. Exporta la API con los nombres claros que esperan las pruebas: `lendBook` y `LoanIdGenerator`.
// [x] 4. Conserva el comportamiento base: límite de préstamos por membresía, disponibilidad, plazo según membresía y errores explícitos.

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;
const LOAN_LIMIT_BY_MEMBERSHIP = { STANDARD: 2, PREMIUM: 5 };
const LOAN_DAYS_BY_MEMBERSHIP = { STANDARD: 14, PREMIUM: 21 };

const TRANSACTION_ERRORS = {
  UNKNOWN: "UNKNOWN_MEMBERSHIP",
  BOOK_NOT_AVAILABLE: "BOOK_NOT_AVAILABLE",
  LOAN_LIMIT_EXCEEDED: "LOAN_LIMIT_EXCEEDED",
};

function getUnreturnedLoansCount(user) {
  return user.loans.filter((loan) => loan.returnedAt === null).length;
}

function canLendBook(user) {
  return getUnreturnedLoansCount(user) < LOAN_LIMIT_BY_MEMBERSHIP[user.membership];
}

function hasAvailableCopies(book) {
  return book.availableCopies > 0;
}

function calcDueAt(borrowDate, loanDays) {
  return new Date(borrowDate.getTime() + loanDays * ONE_DAY_IN_MS);
}

export class LoanIdGenerator {
  generate() {
    return Math.random().toString(36).slice(2);
  }
}

export function lendBook({ member, book, borrowedAt, idGenerator }) {
  const loanDaysInMembership = LOAN_DAYS_BY_MEMBERSHIP[member.membership];

  if (!loanDaysInMembership) {
    return { ok: false, err: TRANSACTION_ERRORS.UNKNOWN };
  }

  if (!hasAvailableCopies(book)) {
    return { ok: false, err: TRANSACTION_ERRORS.BOOK_NOT_AVAILABLE };
  }

  if (!canLendBook(member)) {
    return { ok: false, err: TRANSACTION_ERRORS.LOAN_LIMIT_EXCEEDED };
  }

  return {
    ok: true,
    loan: {
      id: idGenerator.generate(),
      bookId: book.id,
      memberId: member.id,
      borrowedAt: borrowedAt.toISOString(),
      dueAt: calcDueAt(borrowedAt, loanDaysInMembership).toISOString(),
    },
  };
}
