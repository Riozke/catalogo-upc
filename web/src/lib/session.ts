// Session storage for the access token (Q-1: localStorage, as the PDF asks).
// The token is only read here and in the API client; nothing renders it.
const STORAGE_KEY = "catalog.accessToken";

export type Role = "admin" | "manager";

export interface SessionUser {
  username: string;
  role: Role;
  /** Expiry as a Unix timestamp in seconds, when the token carries one. */
  exp?: number;
}

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, token);
  } catch {
    // Storage can be blocked (private mode); the user simply is not signed in.
  }
  emit();
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
  emit();
}

/** Subscribe to token changes in this tab and, via `storage`, in other tabs. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * Reads the claims for display only. The signature is NOT verified here: the
 * API is the only place that trusts or rejects a token.
 */
export function decodeToken(token: string): SessionUser | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof claims !== "object" || claims === null) return null;
    const { username, role, exp } = claims as Record<string, unknown>;
    if (typeof username !== "string") return null;
    if (role !== "admin" && role !== "manager") return null;
    return { username, role, exp: typeof exp === "number" ? exp : undefined };
  } catch {
    return null;
  }
}

export function isExpired(user: SessionUser, nowMs: number = Date.now()): boolean {
  return user.exp !== undefined && user.exp * 1000 <= nowMs;
}
