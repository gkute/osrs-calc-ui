const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** 13034431 -> "13,034,431"; 86.5 -> "86.5". Locale is fixed so server and browser render identical text. */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** True when an item would read as two items inside a list: it holds " and ", " & " or a comma. */
function isCompound(item: string): boolean {
  return / and | & |,/.test(item);
}

/**
 * `["a"]` -> "a"; `["a","b"]` -> "a and b"; `["a","b","c"]` -> "a, b and c". When an item itself
 * contains "and", "&" or a comma, a serial comma keeps the items apart: "Egg and tomato, and Tuna and corn".
 */
export function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  const comma = items.some(isCompound) ? ',' : '';
  return `${items.slice(0, -1).join(', ')}${comma} and ${items[items.length - 1]}`;
}

/** "1 method", "2 methods". */
export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

/**
 * First `max` items, with an "and N more" tail when the list was cut. A tail of exactly one is never
 * written ("and 1 more"): that item is listed instead. The serial comma before the tail depends on the
 * items shown only.
 */
export function listWithMore(items: readonly string[], max: number): string {
  const shown = shownIn(items, max);
  if (shown.length === items.length) return joinList(items);
  const comma = shown.some(isCompound) ? ',' : '';
  return `${shown.join(', ')}${comma} and ${formatNumber(items.length - max)} more`;
}

/** The items `listWithMore(items, max)` writes out: all of them, or the first `max` when the list is cut. */
export function shownIn<T>(items: readonly T[], max: number): readonly T[] {
  return items.length <= max + 1 ? items : items.slice(0, max);
}

/** Percentage of `part` in `whole` rounded to a whole number. */
export function percentOf(part: number, whole: number): number {
  return whole <= 0 ? 0 : Math.round((part / whole) * 100);
}

/** XP with up to two decimals, trailing zeros dropped: 15.75, 4.5, 13034431 -> "13,034,431". */
export function formatXp(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
    Math.round(value * 100) / 100,
  );
}
