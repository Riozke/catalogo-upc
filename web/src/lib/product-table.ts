import type { Product } from "./api/types";

export type SortKey =
  | "upcDescription"
  | "upcCode"
  | "categoryCode"
  | "subCategoryCode"
  | "dateAdded"
  | "updatedDate";

export type SortDirection = "asc" | "desc";

export interface Sort {
  key: SortKey;
  direction: SortDirection;
}

// Search and sort run in the browser over the full list (HU-BE-02 Q-7).

/** Keeps the products whose description, UPC, or category codes contain the text. */
export function filterProducts(products: readonly Product[], query: string): Product[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...products];
  return products.filter((product) =>
    [product.upcDescription, product.upcCode, product.categoryCode, product.subCategoryCode].some(
      (value) => value.toLowerCase().includes(needle),
    ),
  );
}

/** Returns a sorted copy; ties keep the API order (by id), so the result is stable. */
export function sortProducts(products: readonly Product[], sort: Sort): Product[] {
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...products].sort((a, b) => {
    const compared = a[sort.key].localeCompare(b[sort.key], "en", { sensitivity: "base" });
    return compared !== 0 ? compared * factor : a.id - b.id;
  });
}

/** Clicking the sorted column flips its direction; another column starts ascending. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: "asc" };
}
