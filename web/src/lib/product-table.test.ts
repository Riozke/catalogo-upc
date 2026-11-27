import { describe, expect, it } from "vitest";
import type { Product } from "./api/types";
import { filterProducts, nextSort, sortProducts } from "./product-table";

function product(id: number, over: Partial<Product>): Product {
  return {
    id,
    upcCode: "000000000000",
    upcDescription: "Item",
    categoryCode: "LAC",
    subCategoryCode: "LAC-LEC",
    dateAdded: "2026-01-01T00:00:00Z",
    updatedDate: "2026-01-01T00:00:00Z",
    addedBy: "mrivera",
    modifiedBy: "mrivera",
    ...over,
  };
}

const products = [
  product(1, { upcDescription: "Whole milk", upcCode: "778100434956", dateAdded: "2026-03-01T10:00:00Z" }),
  product(2, { upcDescription: "apple juice", categoryCode: "BEB", subCategoryCode: "BEB-JUG" }),
  product(3, { upcDescription: "Butter", upcCode: "778100000003", dateAdded: "2026-02-01T10:00:00Z" }),
];

describe("filterProducts", () => {
  it("returns every product for an empty or blank query", () => {
    expect(filterProducts(products, "")).toHaveLength(3);
    expect(filterProducts(products, "   ")).toHaveLength(3);
  });

  it("matches the description without regard to case", () => {
    expect(filterProducts(products, "MILK").map((p) => p.id)).toEqual([1]);
  });

  it("matches the UPC code, the category, and the subcategory", () => {
    expect(filterProducts(products, "7781").map((p) => p.id)).toEqual([1, 3]);
    expect(filterProducts(products, "beb").map((p) => p.id)).toEqual([2]);
    expect(filterProducts(products, "jug").map((p) => p.id)).toEqual([2]);
  });

  it("returns nothing when no field matches", () => {
    expect(filterProducts(products, "zzz")).toEqual([]);
  });

  it("does not change the list it receives", () => {
    const copy = [...products];
    filterProducts(products, "milk");
    expect(products).toEqual(copy);
  });
});

describe("sortProducts", () => {
  it("sorts text without regard to case", () => {
    const sorted = sortProducts(products, { key: "upcDescription", direction: "asc" });
    expect(sorted.map((p) => p.upcDescription)).toEqual(["apple juice", "Butter", "Whole milk"]);
  });

  it("sorts descending", () => {
    const sorted = sortProducts(products, { key: "upcDescription", direction: "desc" });
    expect(sorted.map((p) => p.id)).toEqual([1, 3, 2]);
  });

  it("sorts the ISO dates in time order", () => {
    const sorted = sortProducts(products, { key: "dateAdded", direction: "desc" });
    expect(sorted.map((p) => p.id)).toEqual([1, 3, 2]);
  });

  it("keeps the id order for equal values", () => {
    const sorted = sortProducts(products, { key: "categoryCode", direction: "desc" });
    expect(sorted.map((p) => p.id)).toEqual([1, 3, 2]);
  });
});

describe("nextSort", () => {
  it("flips the direction of the sorted column", () => {
    expect(nextSort({ key: "upcCode", direction: "asc" }, "upcCode")).toEqual({
      key: "upcCode",
      direction: "desc",
    });
  });

  it("starts another column ascending", () => {
    expect(nextSort({ key: "upcCode", direction: "desc" }, "dateAdded")).toEqual({
      key: "dateAdded",
      direction: "asc",
    });
  });
});
