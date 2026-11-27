// Shapes of the HU-BE-02 contract (specs/HU-BE-02.md). Dates are UTC ISO 8601.

export interface Product {
  id: number;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string | null;
  modifiedBy: string | null;
}

/** The editable fields. Audit fields are set by the API and never sent (Q-3). */
export interface ProductInput {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

export interface Category {
  code: string;
  name: string | null;
}

export interface SubCategory {
  code: string;
  name: string | null;
  categoryCode: string;
}
