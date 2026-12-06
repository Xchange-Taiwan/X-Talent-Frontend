import { describe, expect, it } from 'vitest';

import { toggleLimitedSelection } from './category-selection';

describe('toggleLimitedSelection', () => {
  it('appends an unselected option in click order', () => {
    expect(toggleLimitedSelection(['a'], 'b', 10)).toEqual(['a', 'b']);
  });

  it('removes a selected option', () => {
    expect(toggleLimitedSelection(['a', 'b', 'c'], 'b', 10)).toEqual([
      'a',
      'c',
    ]);
  });

  it('does not add past the limit but still removes at the limit', () => {
    expect(toggleLimitedSelection(['a', 'b'], 'c', 2)).toEqual(['a', 'b']);
    expect(toggleLimitedSelection(['a', 'b'], 'a', 2)).toEqual(['b']);
  });

  it('keeps values that are not in the catalog', () => {
    expect(toggleLimitedSelection(['legacy'], 'x', 10)).toEqual([
      'legacy',
      'x',
    ]);
  });

  it('never mutates the input', () => {
    const value = ['a'];
    toggleLimitedSelection(value, 'b', 10);
    expect(value).toEqual(['a']);
  });
});
