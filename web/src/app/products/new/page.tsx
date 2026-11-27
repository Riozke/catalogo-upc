"use client";

import { AdminOnly } from "../../../components/admin-only";
import { AuthGate } from "../../../components/auth-gate";
import { ProductForm } from "../../../components/product-form";

export default function NewProductPage() {
  return (
    <AuthGate>
      <AdminOnly>
        <main className="flex flex-1 flex-col gap-6 p-6">
          <h1 className="text-2xl font-semibold">New product</h1>
          <ProductForm />
        </main>
      </AdminOnly>
    </AuthGate>
  );
}
