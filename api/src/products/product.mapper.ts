import { toIsoUtc } from '../common/iso-date.js';
import type { Product } from '../catalog/product.entity.js';

// The response shape of the HU-BE-02 contract. The Category is reached through
// the SubCategory, so the entity must be loaded with `subCategory.category`.
export type ProductView = {
  id: number;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string | null;
  modifiedBy: string | null;
};

export function toProductView(product: Product): ProductView {
  return {
    id: product.id,
    upcCode: product.upcCode,
    upcDescription: product.upcDescription,
    categoryCode: product.subCategory.category.code,
    subCategoryCode: product.subCategory.code,
    dateAdded: toIsoUtc(product.dateAdded),
    updatedDate: toIsoUtc(product.updatedDate),
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
  };
}
