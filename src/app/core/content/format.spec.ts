import {
  countOf,
  formatNumber,
  formatXp,
  joinList,
  listWithMore,
  percentOf,
  shownIn,
} from './format';

describe('format helpers', () => {
  it('formats numbers with fixed locale grouping and at most one decimal', () => {
    expect(formatNumber(13034431)).toBe('13,034,431');
    expect(formatNumber(86.5)).toBe('86.5');
    expect(formatNumber(2)).toBe('2');
  });

  it('formatXp keeps two decimals and drops trailing zeros', () => {
    expect(formatXp(4.5 * 3.5)).toBe('15.75');
    expect(formatXp(4.5)).toBe('4.5');
    expect(formatXp(255)).toBe('255');
  });

  it('joins lists in natural English', () => {
    expect(joinList([])).toBe('');
    expect(joinList(['a'])).toBe('a');
    expect(joinList(['a', 'b'])).toBe('a and b');
    expect(joinList(['a', 'b', 'c'])).toBe('a, b and c');
  });

  it('adds a serial comma when an item itself contains "and", "&" or a comma', () => {
    expect(joinList(['Egg and tomato', 'Tuna and corn'])).toBe('Egg and tomato, and Tuna and corn');
    expect(joinList(['Egg and tomato', 'Cake', 'Pie'])).toBe('Egg and tomato, Cake, and Pie');
    expect(joinList(['Fish & chips', 'Pie'])).toBe('Fish & chips, and Pie');
    expect(joinList(['Wine, red', 'Pie'])).toBe('Wine, red, and Pie');
    expect(joinList(['Sandy', 'Brandy'])).toBe('Sandy and Brandy');
    expect(listWithMore(['Egg and tomato', 'b', 'c', 'd', 'e'], 2)).toBe(
      'Egg and tomato, b, and 3 more',
    );
  });

  it('decides the serial comma of a cut list from the items shown, not the hidden ones', () => {
    expect(listWithMore(['a', 'b', 'Egg and tomato', 'd', 'e'], 2)).toBe('a, b and 3 more');
    expect(listWithMore(['a', 'Egg and tomato', 'c', 'd', 'e'], 2)).toBe(
      'a, Egg and tomato, and 3 more',
    );
    expect(listWithMore(['a', 'b', 'c', 'Fish & chips'], 3)).toBe('a, b, c, and Fish & chips');
  });

  it('counts with the right plural', () => {
    expect(countOf(1, 'method')).toBe('1 method');
    expect(countOf(2, 'method')).toBe('2 methods');
    expect(countOf(2, 'category', 'categories')).toBe('2 categories');
  });

  it('cuts long lists with an "and N more" tail', () => {
    expect(listWithMore(['a', 'b'], 3)).toBe('a and b');
    expect(listWithMore(['a', 'b', 'c', 'd', 'e'], 3)).toBe('a, b, c and 2 more');
  });

  it('lists everything instead of writing "and 1 more"', () => {
    expect(listWithMore(['a', 'b', 'c', 'd'], 3)).toBe('a, b, c and d');
    expect(listWithMore(['a', 'b', 'c', 'd'], 2)).toBe('a, b and 2 more');
  });

  it('reports which items a cut list writes out', () => {
    expect(shownIn(['a', 'b', 'c', 'd'], 3)).toEqual(['a', 'b', 'c', 'd']);
    expect(shownIn(['a', 'b', 'c', 'd', 'e'], 3)).toEqual(['a', 'b', 'c']);
  });

  it('computes whole-number percentages', () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(1, 0)).toBe(0);
  });
});
