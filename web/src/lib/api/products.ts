import { apiFetch } from "./client";
import type { Product } from "./types";

/** `GET /products`: the whole catalog, ordered by id (no pagination, HU-BE-02 Q-7). */
export function listProducts(): Promise<Product[]> {
  return apiFetch<Product[]>("/products");
}

/** `GET /products/:id`: 404 for an unknown id, 400 when the id is not a positive integer. */
export function getProduct(id: string): Promise<Product> {
  return apiFetch<Product>(`/products/${encodeURIComponent(id)}`);
}
