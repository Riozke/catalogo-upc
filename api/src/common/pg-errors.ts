import { QueryFailedError } from 'typeorm';

// PostgreSQL error 23505 (unique_violation) on one named constraint. The unique
// index decides duplicates, so a race between two requests ends here and not in
// a 500 (HU-BE-02 Q-4).
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return driver?.code === '23505' && driver.constraint === constraint;
}
