import { apiFetch } from "./client";
import type { Product, ProductInput } from "./types";

/** `GET /products`: the whole catalog, ordered by id (no pagination, HU-BE-02 Q-7). */
export function listProducts(): Promise<Product[]> {
  return apiFetch<Product[]>("/products");
}

/** `GET /products/:id`: 404 for an unknown id, 400 when the id is not a positive integer. */
export function getProduct(id: string): Promise<Product> {
  return apiFetch<Product>(`/products/${encodeURIComponent(id)}`);
}

/** `POST /products`: the body holds only the four editable fields (HU-BE-02 Q-1, Q-3). */
export function createProduct(input: ProductInput): Promise<Product> {
  return apiFetch<Product>("/products", { method: "POST", body: JSON.stringify(input) });
}

/** `PUT /products/:id`: replaces the editable fields; the API sets the audit fields. */
export function updateProduct(id: number, input: ProductInput): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

/** `DELETE /products/:id` answers 204; 404 when the product is already gone. */
export function deleteProduct(id: number): Promise<void> {
  return apiFetch<void>(`/products/${id}`, { method: "DELETE" });
}
