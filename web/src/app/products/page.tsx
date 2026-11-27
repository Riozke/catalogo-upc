"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "../../components/auth-gate";
import { ApiError } from "../../lib/api/client";
import { listProducts } from "../../lib/api/products";
import type { Product } from "../../lib/api/types";
import { formatUtc } from "../../lib/format-date";
import { filterProducts, nextSort, sortProducts } from "../../lib/product-table";
import type { Sort, SortKey } from "../../lib/product-table";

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
  const [sort, setSort] = useState<Sort>({ key: "upcDescription", direction: "asc" });

  useEffect(() => {
    let active = true;
    listProducts()
      .then((loaded) => {
        if (active) setProducts(loaded);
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
        <input
          type="search"
          aria-label="Search products"
          placeholder="Search description, UPC, category…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full max-w-sm rounded border border-current/30 bg-transparent px-3 py-2 text-sm"
        />
      </div>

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
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={COLUMNS.length} className="px-3 py-6 text-center opacity-70">
                      No products match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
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
