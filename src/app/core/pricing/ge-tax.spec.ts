import { GE_TAX_FLAT, GE_TAX_RATE, GE_TAX_THRESHOLD, priceAfterTax } from './ge-tax';

describe('priceAfterTax', () => {
  it('subtracts 2% (rounded down) from prices of 100 and above', () => {
    expect(priceAfterTax(100)).toBe(98);
    expect(priceAfterTax(1000)).toBe(980);
    expect(priceAfterTax(149)).toBe(147); // floor(2.98) = 2
  });

  it('subtracts a flat 1 below 100', () => {
    expect(priceAfterTax(99)).toBe(98);
    expect(priceAfterTax(10)).toBe(9);
  });

  it('exposes the constants the FAQ quotes', () => {
    expect([GE_TAX_RATE, GE_TAX_THRESHOLD, GE_TAX_FLAT]).toEqual([0.02, 100, 1]);
  });
});
