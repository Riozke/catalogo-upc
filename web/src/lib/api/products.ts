import { apiFetch } from "./client";
import type { Product } from "./types";

/** `GET /products`: the whole catalog, ordered by id (no pagination, HU-BE-02 Q-7). */
export function listProducts(): Promise<Product[]> {
  return apiFetch<Product[]>("/products");
}
