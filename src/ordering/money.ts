const wholeDigits = /^\d+$/;
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const crc = (amount: number) => `₡${number.format(amount)}`;

export function quantityOf(raw: string) {
  const value = Number(raw);
  return wholeDigits.test(raw) && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function rowSubtotal(quantity: number, unit: number) {
  const result = quantity * unit;
  if (
    !Number.isSafeInteger(quantity) ||
    quantity <= 0 ||
    !Number.isSafeInteger(unit) ||
    unit < 0 ||
    !Number.isSafeInteger(result)
  )
    throw new RangeError("Use a positive whole quantity within the supported amount.");
  return result;
}

export function sumCRC(amounts: number[]) {
  let total = 0;
  for (const amount of amounts) {
    total += amount;
    if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(total))
      throw new RangeError("The order total is too large.");
  }
  return total;
}
