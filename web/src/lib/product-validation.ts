import type { Product, ProductInput } from "./api/types";

export type ProductField = keyof ProductInput;
export type ProductErrors = Partial<Record<ProductField, string>>;

export const DESCRIPTION_MAX_LENGTH = 255;

// Same rules and wording as the API's input DTO (HU-BE-02 Q-8), so the form
// and the server never disagree. The API stays the final authority.
export function validateProduct(input: ProductInput): ProductErrors {
  const errors: ProductErrors = {};

  if (!input.upcCode.trim()) errors.upcCode = "upcCode should not be empty";
  else if (!/^\d{12}$/.test(input.upcCode)) errors.upcCode = "upcCode must be exactly 12 digits";

  const description = input.upcDescription.trim();
  if (!description) errors.upcDescription = "upcDescription should not be empty";
  else if (description.length > DESCRIPTION_MAX_LENGTH) {
    errors.upcDescription = `upcDescription must be shorter than or equal to ${DESCRIPTION_MAX_LENGTH} characters`;
  }

  if (!input.categoryCode) errors.categoryCode = "categoryCode should not be empty";
  if (!input.subCategoryCode) errors.subCategoryCode = "subCategoryCode should not be empty";

  return errors;
}

/** The body to send: the description is trimmed, the codes are kept as typed. */
export function toProductInput(input: ProductInput): ProductInput {
  return { ...input, upcDescription: input.upcDescription.trim() };
}

/**
 * Quick duplicate hint against the list already loaded (Q-3). When editing,
 * the product being edited is left out. The API's 409 is the real check.
 */
export function findDuplicateUpc(
  products: readonly Pick<Product, "id" | "upcCode">[],
  upcCode: string,
  editingId?: number,
): boolean {
  return products.some((product) => product.upcCode === upcCode && product.id !== editingId);
}

export function duplicateUpcMessage(upcCode: string): string {
  return `UPC code ${upcCode} already exists`;
}
