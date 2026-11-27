"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { clearToken, decodeToken, getToken, isExpired, subscribe } from "./session";
import type { SessionUser } from "./session";

const noopSubscribe = () => () => {};

/** `ready` is false during server render and hydration, when storage is unreadable. */
export function useSession(): { ready: boolean; user: SessionUser | null } {
  const token = useSyncExternalStore(subscribe, getToken, () => null);
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const user = useMemo(() => {
    const decoded = token ? decodeToken(token) : null;
    return decoded && !isExpired(decoded) ? decoded : null;
  }, [token]);

  // A stored token that is malformed or already expired is dropped right away.
  useEffect(() => {
    if (ready && token && !user) clearToken();
  }, [ready, token, user]);

  return { ready, user };
}
