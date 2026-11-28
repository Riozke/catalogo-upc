import type { ProductInput } from "./api/types";

/**
 * Changing the Category clears the SubCategory chosen before: it belonged to
 * the previous Category and would be a classification error (HU-E3).
 * Selecting the Category that is already selected is not a change: the values
 * come back untouched and the SubCategory is kept (HU-FE-E3 Q-1).
 */
export function withCategory(values: ProductInput, categoryCode: string): ProductInput {
  if (categoryCode === values.categoryCode) return values;
  return { ...values, categoryCode, subCategoryCode: "" };
}

/**
 * "Latest wins" for the SubCategory request. Each `begin()` invalidates every
 * earlier ticket, so a slow answer for a Category the user already left can
 * never replace the list of the current one. `cancel()` (unmount) invalidates
 * the open ticket without starting another.
 */
export function createLatestGuard() {
  let current = 0;
  return {
    begin(): () => boolean {
      const ticket = ++current;
      return () => ticket === current;
    },
    cancel(): void {
      current += 1;
    },
  };
}
