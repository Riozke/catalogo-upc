"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "../lib/api/client";
import { deleteProduct } from "../lib/api/products";
import type { Product } from "../lib/api/types";

/**
 * Confirmation before `DELETE /products/:id` (HU-FE-02 Q-4). One component for
 * the table and the detail page; it names the product by UPC and description.
 * Mount it to open it; `onCancel` fires on Cancel, Escape, or a backdrop close.
 */
export function DeleteProductDialog({
  product,
  onCancel,
  onDeleted,
}: {
  product: Product;
  onCancel: () => void;
  onDeleted: (product: Product) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function confirm() {
    setError(null);
    setDeleting(true);
    try {
      await deleteProduct(product.id);
      onDeleted(product);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
      setDeleting(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="delete-title"
      onClose={onCancel}
      className="m-auto w-full max-w-md rounded border border-current/30 bg-background p-6 text-foreground backdrop:bg-black/50"
    >
      <h2 id="delete-title" className="text-lg font-semibold">
        Delete this product?
      </h2>
      <p className="mt-3 text-sm">
        <span className="font-mono">{product.upcCode}</span> — {product.upcDescription}
      </p>
      <p className="mt-2 text-sm opacity-70">This cannot be undone.</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          disabled={deleting}
          className="rounded border border-current/30 px-4 py-2 text-sm disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={deleting}
          className="rounded bg-red-600 px-4 py-2 text-sm text-white disabled:opacity-60"
        >
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </dialog>
  );
}
