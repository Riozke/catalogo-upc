// BR-DATE-001: dates leave the API as UTC ISO 8601 without milliseconds
// (2026-01-15T14:30:00Z). The milliseconds are dropped, not rounded.
export function toIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
