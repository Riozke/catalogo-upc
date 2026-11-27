"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthGate } from "../../../components/auth-gate";
import { DeleteProductDialog } from "../../../components/delete-product-dialog";
import { ApiError } from "../../../lib/api/client";
import { getProduct } from "../../../lib/api/products";
import type { Product } from "../../../lib/api/types";
import { setFlash } from "../../../lib/flash";
import { formatUtc } from "../../../lib/format-date";
import { canWrite } from "../../../lib/permissions";
import { useSession } from "../../../lib/use-session";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs uppercase tracking-wide opacity-60">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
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
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-2xl font-semibold">{product.upcDescription}</h1>
            {canWrite(user) && (
              <Link
                href={`/products/${product.id}/edit`}
                className="rounded border border-current/30 px-3 py-1 text-sm"
              >
                Edit
              </Link>
            )}
            {canWrite(user) && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="rounded border border-red-600 px-3 py-1 text-sm text-red-600"
              >
                Delete
              </button>
            )}
          </div>
          <dl className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Id">{product.id}</Field>
            <Field label="UpcCode">
              <span className="font-mono">{product.upcCode}</span>
            </Field>
            <Field label="UpcDescription">{product.upcDescription}</Field>
            <Field label="Category">{product.categoryCode}</Field>
            <Field label="SubCategory">{product.subCategoryCode}</Field>
            <Field label="Date added">{formatUtc(product.dateAdded)}</Field>
            <Field label="Added by">{product.addedBy ?? "—"}</Field>
            <Field label="Date modified">{formatUtc(product.updatedDate)}</Field>
            <Field label="Modified by">{product.modifiedBy ?? "—"}</Field>
          </dl>
          {confirming && (
            <DeleteProductDialog
              product={product}
              onCancel={() => setConfirming(false)}
              onDeleted={() => {
                setFlash("Product deleted.");
                router.push("/products");
              }}
            />
          )}
        </>
      )}
    </main>
  );
}

export default function ProductDetailPage() {
  return (
    <AuthGate>
      <ProductDetail />
    </AuthGate>
  );
}
