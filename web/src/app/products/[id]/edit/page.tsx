"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminOnly } from "../../../../components/admin-only";
import { AuthGate } from "../../../../components/auth-gate";
import { ProductForm } from "../../../../components/product-form";
import { ApiError } from "../../../../lib/api/client";
import { getProduct } from "../../../../lib/api/products";
import type { Product } from "../../../../lib/api/types";

function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const [loaded, setLoaded] = useState<{ id: string; product: Product } | null>(null);
  const [failed, setFailed] = useState<{ id: string; error: ApiError | null } | null>(null);

  useEffect(() => {
    let active = true;
    getProduct(id)
      .then((product) => {
        if (active) setLoaded({ id, product });
      })
      .catch((caught: unknown) => {
        if (active) setFailed({ id, error: caught instanceof ApiError ? caught : null });
      });
    return () => {
      active = false;
    };
  }, [id]);

  const product = loaded?.id === id ? loaded.product : null;
  const failure = failed?.id === id ? failed : null;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <Link href="/products" className="text-sm underline-offset-4 hover:underline">
          ← Back to products
        </Link>
      </div>
      {failure && (
        <div role="alert" className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">
            {failure.error?.status === 404 ? "Product not found" : "Could not load the product"}
          </h1>
          <p className="text-sm text-red-600">
            {failure.error ? failure.error.message : "Something went wrong. Try again."}
          </p>
        </div>
      )}
      {!product && !failure && <p className="text-sm opacity-70">Loading product…</p>}
      {product && (
        <>
          <h1 className="text-2xl font-semibold">Edit product</h1>
          <ProductForm product={product} />
        </>
      )}
    </main>
  );
}

export default function EditProductPage() {
  return (
    <AuthGate>
      <AdminOnly>
        <EditProduct />
      </AdminOnly>
    </AuthGate>
  );
}
