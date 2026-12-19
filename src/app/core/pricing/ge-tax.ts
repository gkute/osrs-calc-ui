/** The Grand Exchange tax adjustment the calculators apply to output prices. */
export const GE_TAX_RATE = 0.02;
/** Prices at or above this lose `GE_TAX_RATE` of their value (rounded down); cheaper prices lose `GE_TAX_FLAT`. */
export const GE_TAX_THRESHOLD = 100;
export const GE_TAX_FLAT = 1;

/** The price after the calculators' tax adjustment. */
export function priceAfterTax(price: number): number {
  const tax = price >= GE_TAX_THRESHOLD ? Math.floor(price * GE_TAX_RATE) : GE_TAX_FLAT;
  return price - tax;
}
