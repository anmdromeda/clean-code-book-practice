// Capítulo 1 — Clean Code: Coste de mantenimiento, responsabilidad y código legible
// Idea: El código sucio aumenta el coste total de propiedad (TCO) y convierte cambios pequeños en incidentes.
// Qué hacer:
// 1. Elimina el estado global oculto (`lastErr`) y evita mutar `order` y `user`. OK
// 2. Separa el cálculo del total, la validación del método/saldo y la generación de IDs (inyecta `idGenerator` y `taxRate`). OK
// 3. Haz explícitos los motivos de fallo en el retorno. OK
// 4. Mantén el comportamiento base: SAVE10 (-10%), VIP20 (-20% solo si tier >= 2), impuesto opcional, redondeo a 2 decimales. OK

const TRANSACTION_ERRORS = {
  INSUFFICIENT_BALANCE: "INSUFFICIENT_BALANCE",
  UNSUPPORTED_PAYMENT_METHOD: "UNSUPPORTED_PAYMENT_METHOD",
};

const PAYMENT_METHODS = {
  WALLET: "WALLET",
};

const COUPONS = {
  SAVE10: { multiplier: 0.9, shouldApply: () => true },
  VIP20: { multiplier: 0.8, shouldApply: (user) => user.tier >= 2 },
};

function calcTotalItemsAmount(items = []) {
  return items.reduce((total, item) => {
    const { price, quantity } = item;
    const itemTotal = price * quantity;
    return total + itemTotal;
  }, 0);
}

function applyCoupon({ coupon, user, total }) {
  const currentCoupon = COUPONS[coupon];

  if (!currentCoupon) {
    return total;
  }

  const { shouldApply, multiplier } = currentCoupon;

  return shouldApply(user) ? total * multiplier : total;
}

function applyTax({ tax, total }) {
  return total + total * tax;
}

function roundTotal(value) {
  return Number(value.toFixed(2));
}

function userHasBalance(user, total) {
  return user.balance >= total;
}

function isPayedByWallet(order) {
  return order.payMethod === PAYMENT_METHODS.WALLET;
}

export class TransactionIdGenerator {
  generate() {
    return Math.random().toString(36).slice(2);
  }
}

export async function processOrder({ order, user, flag, idGenerator, shouldApplyTax, tax }) {
  if (!isPayedByWallet(order)) {
    return { ok: false, err: TRANSACTION_ERRORS.PAYMENT_METHOD };
  }

  let total = calcTotalItemsAmount(order.items);

  if (order.coupon) {
    total = applyCoupon({ total, user, coupon: order.coupon });
  }

  if (shouldApplyTax) {
    total = applyTax({ total, tax });
  }

  const roundedTotal = roundTotal(total);

  if (!userHasBalance(user, roundedTotal)) {
    return { ok: false, err: TRANSACTION_ERRORS.INSUFFICIENT_BALANCE };
  }

  return { ok: true, id: idGenerator.generate(), total: roundedTotal };
}
