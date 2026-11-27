import { parseOrigins } from './cors.js';

describe('parseOrigins', () => {
  it('splits on commas, trims, and drops empty entries', () => {
    expect(
      parseOrigins(' http://localhost:3001 ,https://app.example.com,, ,'),
    ).toEqual(['http://localhost:3001', 'https://app.example.com']);
  });

  it('falls back to the local web app when the value is missing or blank', () => {
    expect(parseOrigins(undefined)).toEqual(['http://localhost:3001']);
    expect(parseOrigins('  , ')).toEqual(['http://localhost:3001']);
  });
});
