import { apiFetch } from "./client";
import type { Category, SubCategory } from "./types";

/** `GET /categories`: read-only list that fills the form (HU-BE-02 contract). */
export function listCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/categories");
}

/** `GET /categories/:categoryCode/subcategories`: 404 for an unknown Category. */
export function listSubCategories(categoryCode: string): Promise<SubCategory[]> {
  return apiFetch<SubCategory[]>(`/categories/${encodeURIComponent(categoryCode)}/subcategories`);
}
