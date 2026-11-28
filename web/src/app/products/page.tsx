"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "../../components/auth-gate";
import { DeleteProductDialog } from "../../components/delete-product-dialog";
import { ApiError } from "../../lib/api/client";
import { listProducts } from "../../lib/api/products";
import type { Product } from "../../lib/api/types";
import { clearFlash, peekFlash } from "../../lib/flash";
import { formatUtc } from "../../lib/format-date";
import { canWrite } from "../../lib/permissions";
import { useSession } from "../../lib/use-session";
import { filterProducts, nextSort, sortProducts } from "../../lib/product-table";
import type { Sort, SortKey } from "../../lib/product-table";

/**
 * The actions column stays pinned to the right edge while the other columns
 * scroll on narrow screens; the shadow hints that there is more to the left.
 */
const ACTIONS_CELL = "sticky right-0 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.35)] lg:shadow-none";

/** At least 44 px tall on touch-sized screens; compact again from `sm` up. */
const TOUCH_TARGET = "inline-flex min-h-11 items-center sm:min-h-0";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "upcDescription", label: "UpcDescription" },
  { key: "upcCode", label: "UpcCode" },
  { key: "categoryCode", label: "Category" },
  { key: "subCategoryCode", label: "SubCategory" },
  { key: "dateAdded", label: "Date added" },
  { key: "updatedDate", label: "Date modified" },
];

function ProductsTable() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const { user } = useSession();
  const showWrite = canWrite(user);
  const [sort, setSort] = useState<Sort>({ key: "upcDescription", direction: "asc" });

  useEffect(() => {
    // The confirmation left by the form after a save (AC7), shown with the list.
    const flash = peekFlash();
    let active = true;
    listProducts()
      .then((loaded) => {
        if (!active) return;
        setProducts(loaded);
        setNotice(flash);
        clearFlash();
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo(
    () => (products ? sortProducts(filterProducts(products, query), sort) : []),
    [products, query, sort],
  );

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Products</h1>
        {showWrite && (
          <Link href="/products/new" className="rounded bg-foreground px-3 py-2 text-sm text-background">
            New product
          </Link>
        )}
        <input
          type="search"
          aria-label="Search products"
          placeholder="Search description, UPC, category…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full max-w-sm rounded border border-current/30 bg-transparent px-3 py-2 text-sm"
        />
      </div>

      {notice && (
        <p role="status" className="text-sm text-green-600">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {!products && !error && <p className="text-sm opacity-70">Loading products…</p>}

      {products && (
        <>
          <p className="text-sm opacity-70" aria-live="polite">
            {rows.length} of {products.length} products
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-current/30">
                  {COLUMNS.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        sort.key === column.key
                          ? sort.direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className="px-3 py-2 font-medium"
                    >
                      <button type="button" onClick={() => setSort(nextSort(sort, column.key))}>
                        {column.label}
                        {sort.key === column.key && (sort.direction === "asc" ? " ▲" : " ▼")}
                      </button>
                    </th>
                  ))}
                  {showWrite && (
                    <th scope="col" className={`px-3 py-2 font-medium ${ACTIONS_CELL}`}>
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((product) => (
                  <tr key={product.id} className="border-b border-current/10">
                    <td className="px-3 py-2">
                      <Link href={`/products/${product.id}`} className="underline-offset-4 hover:underline">
                        {product.upcDescription}
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-mono">{product.upcCode}</td>
                    <td className="px-3 py-2">{product.categoryCode}</td>
                    <td className="px-3 py-2">{product.subCategoryCode}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatUtc(product.dateAdded)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatUtc(product.updatedDate)}</td>
                    {showWrite && (
                      <td className={`px-3 py-2 ${ACTIONS_CELL}`}>
                        <div className="flex gap-3">
                          <Link
                            href={`/products/${product.id}/edit`}
                            className={`underline-offset-4 hover:underline ${TOUCH_TARGET}`}
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setToDelete(product)}
                            className={`text-red-600 underline-offset-4 hover:underline ${TOUCH_TARGET}`}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={COLUMNS.length + (showWrite ? 1 : 0)} className="px-3 py-6 text-center opacity-70">
                      No products match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
      {toDelete && (
        <DeleteProductDialog
          product={toDelete}
          onCancel={() => setToDelete(null)}
          onDeleted={(deleted) => {
            setProducts((current) => current && current.filter((item) => item.id !== deleted.id));
            setNotice("Product deleted.");
            setToDelete(null);
          }}
        />
      )}
    </main>
  );
}

export default function ProductsPage() {
  return (
    <AuthGate>
      <ProductsTable />
    </AuthGate>
  );
}
