"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearToken } from "../lib/session";
import { useSession } from "../lib/use-session";

/** Shows who is signed in and the logout action; renders nothing on /login. */
export function SessionHeader() {
  const { user } = useSession();
  const router = useRouter();
  if (!user) return null;

  function logout() {
    clearToken();
    router.replace("/login");
  }

  return (
    <header className="flex items-center gap-3 border-b border-current/20 px-6 py-3 text-sm">
      <nav className="mr-auto shrink-0">
        <Link href="/products" className="font-medium underline-offset-4 hover:underline">
          Products
        </Link>
      </nav>
      <span className="min-w-0 truncate" title={`${user.username} (${user.role})`}>
        {user.username} <span className="opacity-60">({user.role})</span>
      </span>
      <button type="button" onClick={logout} className="shrink-0 whitespace-nowrap rounded border border-current/30 px-3 py-1">
        Log out
      </button>
    </header>
  );
}
