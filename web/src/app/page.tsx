"use client";

import { AuthGate } from "../components/auth-gate";
import { useSession } from "../lib/use-session";

function Home() {
  const { user } = useSession();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8">
      <h1 className="text-2xl font-semibold">UPC Product Catalog</h1>
      <p className="text-sm opacity-70">
        Signed in as {user?.username} ({user?.role}).
      </p>
    </main>
  );
}

export default function HomePage() {
  return (
    <AuthGate>
      <Home />
    </AuthGate>
  );
}
