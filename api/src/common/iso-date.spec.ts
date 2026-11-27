import { toIsoUtc } from './iso-date.js';

describe('toIsoUtc', () => {
  it('formats a date as UTC ISO 8601 without milliseconds', () => {
    expect(toIsoUtc(new Date('2026-01-15T14:30:00.000Z'))).toBe(
      '2026-01-15T14:30:00Z',
    );
  });

  it('drops the milliseconds instead of rounding', () => {
    expect(toIsoUtc(new Date('2026-01-15T14:30:59.999Z'))).toBe(
      '2026-01-15T14:30:59Z',
    );
  });

  it('is UTC regardless of the offset the date was written with', () => {
    expect(toIsoUtc(new Date('2026-01-15T09:30:00-05:00'))).toBe(
      '2026-01-15T14:30:00Z',
    );
  });
});
