import { describe, expect, it } from "vitest";
import type { ProductInput } from "./api/types";
import { createLatestGuard, withCategory } from "./category-cascade";

const base: ProductInput = {
  upcCode: "123456789012",
  upcDescription: "Milk",
  categoryCode: "LAC",
  subCategoryCode: "LAC-LEC",
};

describe("withCategory", () => {
  it("sets the new Category and clears the previous SubCategory", () => {
    expect(withCategory(base, "BEB")).toEqual({ ...base, categoryCode: "BEB", subCategoryCode: "" });
  });

  it("clears the SubCategory when the Category is emptied", () => {
    expect(withCategory(base, "")).toMatchObject({ categoryCode: "", subCategoryCode: "" });
  });

  it("keeps the SubCategory when the same Category is selected again", () => {
    expect(withCategory(base, "LAC")).toBe(base);
  });

  it("does not treat an empty Category as unchanged when one was selected", () => {
    expect(withCategory(base, "").subCategoryCode).toBe("");
  });

  it("keeps the other fields and does not mutate its input", () => {
    const out = withCategory(base, "BEB");
    expect(out.upcCode).toBe(base.upcCode);
    expect(out.upcDescription).toBe(base.upcDescription);
    expect(base.subCategoryCode).toBe("LAC-LEC");
  });
});

describe("createLatestGuard", () => {
  it("accepts the only open request", () => {
    const guard = createLatestGuard();
    expect(guard.begin()()).toBe(true);
  });

  it("rejects an earlier request once a newer one begins", () => {
    const guard = createLatestGuard();
    const first = guard.begin();
    const second = guard.begin();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  it("keeps rejecting the earlier request however many come after", () => {
    const guard = createLatestGuard();
    const first = guard.begin();
    guard.begin();
    guard.begin();
    expect(first()).toBe(false);
  });

  it("rejects the open request after cancel (unmount)", () => {
    const guard = createLatestGuard();
    const open = guard.begin();
    guard.cancel();
    expect(open()).toBe(false);
  });

  it("lets a slow answer for Category A lose to a fast answer for B", async () => {
    const guard = createLatestGuard();
    let shown = "";
    const load = async (code: string, ms: number) => {
      const isCurrent = guard.begin();
      await new Promise((resolve) => setTimeout(resolve, ms));
      if (isCurrent()) shown = code;
    };
    await Promise.all([load("A", 20), load("B", 1)]);
    expect(shown).toBe("B");
  });
});
