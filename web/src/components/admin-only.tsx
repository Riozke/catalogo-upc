"use client";

import Link from "next/link";
import { FORBIDDEN_MESSAGE } from "../lib/api/errors";
import { canWrite } from "../lib/permissions";
import { useSession } from "../lib/use-session";

/**
 * Write screens are for admins (HU-FE-02 Q-2). A manager who types the URL sees
 * the same sentence the API's 403 would give; the API is still the real gate.
 */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  if (canWrite(user)) return <>{children}</>;
  return (
    <main className="flex flex-1 flex-col gap-3 p-6">
      <p role="alert" className="text-sm text-red-600">
        {FORBIDDEN_MESSAGE}
      </p>
      <Link href="/products" className="text-sm underline-offset-4 hover:underline">
        ← Back to products
      </Link>
    </main>
  );
}
