import { formatSummary } from './format-summary.js';
import type { LoadSummary } from './load-catalog.js';

const summary: LoadSummary = {
  categories: 5,
  subCategories: 17,
  products: 107,
  usersCreated: 2,
  existing: 0,
  duplicates: 1,
  rejected: [
    {
      line: 32,
      sourceId: '103',
      reason: 'UpcCode "10433218194" must be exactly 12 digits',
    },
    { line: 116, sourceId: '118', reason: 'expected 9 fields, found 10' },
  ],
  warnings: 0,
  totals: { categories: 5, subCategories: 17, products: 107, users: 2 },
};

describe('formatSummary', () => {
  const lines = formatSummary(summary);

  it('starts with the contract line', () => {
    expect(lines[0]).toBe(
      'Load finished: categories=5 subcategories=17 products=107 rejected=2 warnings=0',
    );
  });

  it('lists one line per rejected row with its line number, Id, and reason', () => {
    expect(lines[1]).toBe(
      'line 32 (Id 103): UpcCode "10433218194" must be exactly 12 digits',
    );
    expect(lines[2]).toBe('line 116 (Id 118): expected 9 fields, found 10');
  });

  it('ends with what was skipped and the catalog totals', () => {
    expect(lines.slice(3)).toEqual([
      'Skipped: products already in the catalog=0 identical duplicate rows=1',
      'Catalog totals: categories=5 subcategories=17 products=107 users=2 (users created=2)',
    ]);
  });

  it('prints only the contract line and the footer when nothing is rejected', () => {
    const clean = formatSummary({ ...summary, rejected: [] });

    expect(clean).toHaveLength(3);
    expect(clean[0]).toMatch(/rejected=0/);
  });
});
