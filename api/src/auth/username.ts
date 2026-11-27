// Usernames are opaque, case-insensitive logins stored lowercase (HU-BE-03 Q-7).
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}
