"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { listCategories, listSubCategories } from "../lib/api/categories";
import { ApiError } from "../lib/api/client";
import { createProduct, listProducts, updateProduct } from "../lib/api/products";
import type { Category, Product, ProductInput, SubCategory } from "../lib/api/types";
import { createLatestGuard, withCategory } from "../lib/category-cascade";
import { formatUtc } from "../lib/format-date";
import { setFlash } from "../lib/flash";
import {
  duplicateUpcMessage,
  fieldErrorsFromApi,
  findDuplicateUpc,
  toProductInput,
  validateProduct,
} from "../lib/product-validation";
import type { ProductErrors, ProductField } from "../lib/product-validation";

const inputClass = "rounded border border-current/30 bg-transparent px-3 py-2 text-sm";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="text-xs text-red-600">
      {message}
    </span>
  );
}

/**
 * Create / edit form. With `product` it edits (PUT), without it creates (POST).
 * Validation mirrors the API (Q-8); the UPC pre-check is only a hint (Q-3);
 * audit fields are shown read-only and never sent (HU-BE-02 Q-3).
 */
export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [values, setValues] = useState<ProductInput>({
    upcCode: product?.upcCode ?? "",
    upcDescription: product?.upcDescription ?? "",
    categoryCode: product?.categoryCode ?? "",
    subCategoryCode: product?.subCategoryCode ?? "",
  });
  const [errors, setErrors] = useState<ProductErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [existing, setExisting] = useState<Product[]>([]);

  const initialCategory = product?.categoryCode;
  const subCategoryRequests = useRef(createLatestGuard());

  useEffect(() => {
    let active = true;
    const fail = (caught: unknown) => {
      if (active) setFormError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
    };
    listCategories()
      .then((loaded) => active && setCategories(loaded))
      .catch(fail);
    // The full list only feeds the quick UPC hint; the API's 409 is the authority.
    listProducts()
      .then((loaded) => active && setExisting(loaded))
      .catch(() => undefined);
    if (initialCategory) {
      // Same guard as a Category change: picking another Category before this
      // answer arrives must not let it overwrite the new list.
      const isCurrent = subCategoryRequests.current.begin();
      listSubCategories(initialCategory)
        .then((loaded) => active && isCurrent() && setSubCategories(loaded))
        .catch((caught) => isCurrent() && fail(caught));
    }
    return () => {
      active = false;
    };
  }, [initialCategory]);

  useEffect(() => {
    const requests = subCategoryRequests.current;
    return () => requests.cancel();
  }, []);

  function setField(field: ProductField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function onCategoryChange(code: string) {
    // Re-selecting the current Category is not a change: keep the SubCategory and the list.
    if (code === values.categoryCode) return;
    setValues((current) => withCategory(current, code));
    setErrors((current) => ({ ...current, categoryCode: undefined, subCategoryCode: undefined }));
    setSubCategories([]);
    // Always begin a ticket, even for an empty code, so an older answer is dropped.
    const isCurrent = subCategoryRequests.current.begin();
    if (!code) return;
    try {
      const loaded = await listSubCategories(code);
      if (isCurrent()) setSubCategories(loaded);
    } catch (caught) {
      if (isCurrent()) {
        setFormError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
      }
    }
  }

  function checkDuplicate(upcCode: string): string | undefined {
    return findDuplicateUpc(existing, upcCode, product?.id) ? duplicateUpcMessage(upcCode) : undefined;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const found = validateProduct(values);
    if (!found.upcCode) {
      const duplicate = checkDuplicate(values.upcCode);
      if (duplicate) found.upcCode = duplicate;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const body = toProductInput(values);
      if (product) await updateProduct(product.id, body);
      else await createProduct(body);
      setFlash(product ? "Product updated." : "Product created.");
      router.push("/products");
    } catch (caught) {
      if (!(caught instanceof ApiError)) {
        setFormError("Something went wrong. Try again.");
      } else if (caught.status === 409) {
        setErrors({ upcCode: caught.message });
      } else if (caught.status === 400) {
        const { fields, general } = fieldErrorsFromApi(caught.message);
        setErrors(fields);
        if (general.length > 0) setFormError(general.join(", "));
      } else {
        setFormError(caught.message);
      }
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        UpcCode
        <input
          name="upcCode"
          inputMode="numeric"
          autoComplete="off"
          value={values.upcCode}
          onChange={(event) => setField("upcCode", event.target.value)}
          onBlur={() => {
            const duplicate = values.upcCode ? checkDuplicate(values.upcCode) : undefined;
            if (duplicate) setErrors((current) => ({ ...current, upcCode: duplicate }));
          }}
          aria-invalid={Boolean(errors.upcCode)}
          aria-describedby="upcCode-error"
          className={`${inputClass} font-mono`}
        />
        <FieldError id="upcCode-error" message={errors.upcCode} />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        UpcDescription
        <input
          name="upcDescription"
          autoComplete="off"
          value={values.upcDescription}
          onChange={(event) => setField("upcDescription", event.target.value)}
          aria-invalid={Boolean(errors.upcDescription)}
          aria-describedby="upcDescription-error"
          className={inputClass}
        />
        <FieldError id="upcDescription-error" message={errors.upcDescription} />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Category
        <select
          name="categoryCode"
          value={values.categoryCode}
          onChange={(event) => void onCategoryChange(event.target.value)}
          aria-invalid={Boolean(errors.categoryCode)}
          aria-describedby="categoryCode-error"
          className={inputClass}
        >
          <option value="" className="text-black">
            Select a category
          </option>
          {categories.map((category) => (
            <option key={category.code} value={category.code} className="text-black">
              {category.name ?? category.code}
            </option>
          ))}
        </select>
        <FieldError id="categoryCode-error" message={errors.categoryCode} />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        SubCategory
        <select
          name="subCategoryCode"
          value={values.subCategoryCode}
          onChange={(event) => setField("subCategoryCode", event.target.value)}
          disabled={!values.categoryCode}
          aria-invalid={Boolean(errors.subCategoryCode)}
          aria-describedby="subCategoryCode-error"
          className={`${inputClass} disabled:opacity-60`}
        >
          <option value="" className="text-black">
            {values.categoryCode ? "Select a subcategory" : "Select a category first"}
          </option>
          {subCategories.map((subCategory) => (
            <option key={subCategory.code} value={subCategory.code} className="text-black">
              {subCategory.name ?? subCategory.code}
            </option>
          ))}
        </select>
        <FieldError id="subCategoryCode-error" message={errors.subCategoryCode} />
      </label>

      {product && (
        <dl className="grid grid-cols-1 gap-3 rounded border border-current/20 p-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide opacity-60">Date added</dt>
            <dd>{formatUtc(product.dateAdded)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide opacity-60">Added by</dt>
            <dd>{product.addedBy ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide opacity-60">Date modified</dt>
            <dd>{formatUtc(product.updatedDate)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide opacity-60">Modified by</dt>
            <dd>{product.modifiedBy ?? "—"}</dd>
          </div>
        </dl>
      )}

      {formError && (
        <p role="alert" className="text-sm text-red-600">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-foreground px-4 py-2 text-sm text-background disabled:opacity-60"
        >
          {submitting ? "Saving…" : product ? "Save changes" : "Create product"}
        </button>
        <Link href="/products" className="text-sm underline-offset-4 hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
