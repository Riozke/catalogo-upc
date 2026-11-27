import type { SessionUser } from "./session";

/**
 * The one place that decides whether write controls and write screens are
 * available (HU-FE-04 Q-2). Only `admin` writes. The role is the token's
 * claim, read for display only: the API still answers 403 to any other role
 * (HU-BE-04), so this rule decides what the UI offers, not what is allowed.
 */
export function canWrite(user: SessionUser | null | undefined): boolean {
  return user?.role === "admin";
}
