import { describe, expect, it } from "vitest";
import {
  DESCRIPTION_MAX_LENGTH,
  duplicateUpcMessage,
  fieldErrorsFromApi,
  findDuplicateUpc,
  toProductInput,
  validateProduct,
} from "./product-validation";

const valid = {
  upcCode: "778100434956",
  upcDescription: "Milk 1L",
  categoryCode: "LAC",
  subCategoryCode: "LAC-LEC",
};

describe("validateProduct", () => {
  it("accepts a complete input", () => {
    expect(validateProduct(valid)).toEqual({});
  });

  it.each(["upcCode", "upcDescription", "categoryCode", "subCategoryCode"] as const)(
    "names %s when it is empty",
    (field) => {
      const errors = validateProduct({ ...valid, [field]: "" });
      expect(Object.keys(errors)).toEqual([field]);
      expect(errors[field]).toMatch(new RegExp(`^${field} `));
    },
  );

  it("reports every missing field at once", () => {
    const errors = validateProduct({
      upcCode: "",
      upcDescription: "",
      categoryCode: "",
      subCategoryCode: "",
    });
    expect(Object.keys(errors).sort()).toEqual([
      "categoryCode",
      "subCategoryCode",
      "upcCode",
      "upcDescription",
    ]);
  });

  it.each(["12345678901", "1234567890123", "77810043495a", " 77810043495"])(
    "rejects the upcCode %j",
    (upcCode) => {
      expect(validateProduct({ ...valid, upcCode }).upcCode).toBe("upcCode must be exactly 12 digits");
    },
  );

  it("keeps leading zeros: the upcCode is text", () => {
    expect(validateProduct({ ...valid, upcCode: "000000000042" })).toEqual({});
  });

  it.each(["   ", "\t\n"])("rejects the blank description %j", (upcDescription) => {
    expect(validateProduct({ ...valid, upcDescription }).upcDescription).toBe(
      "upcDescription should not be empty",
    );
  });

  it("accepts a description of 255 characters and rejects 256", () => {
    const at = "a".repeat(DESCRIPTION_MAX_LENGTH);
    expect(validateProduct({ ...valid, upcDescription: at })).toEqual({});
    expect(validateProduct({ ...valid, upcDescription: `${at}a` }).upcDescription).toBeDefined();
  });

  it("measures the description after trimming", () => {
    const padded = ` ${"a".repeat(DESCRIPTION_MAX_LENGTH)} `;
    expect(validateProduct({ ...valid, upcDescription: padded })).toEqual({});
  });
});

describe("toProductInput", () => {
  it("trims the description and sends only the four editable fields", () => {
    expect(toProductInput({ ...valid, upcDescription: "  Milk 1L  " })).toEqual(valid);
  });
});

describe("findDuplicateUpc", () => {
  const products = [
    { id: 1, upcCode: "778100434956" },
    { id: 2, upcCode: "000000000042" },
  ];

  it("finds a code that is already in the list", () => {
    expect(findDuplicateUpc(products, "778100434956")).toBe(true);
  });

  it("does not flag a new code", () => {
    expect(findDuplicateUpc(products, "111111111111")).toBe(false);
  });

  it("ignores the product being edited", () => {
    expect(findDuplicateUpc(products, "778100434956", 1)).toBe(false);
  });

  it("still flags a code that belongs to another product while editing", () => {
    expect(findDuplicateUpc(products, "000000000042", 1)).toBe(true);
  });

  it("words the message like the API's 409", () => {
    expect(duplicateUpcMessage("778100434956")).toBe("UPC code 778100434956 already exists");
  });
});

describe("fieldErrorsFromApi", () => {
  it("puts each API message under the field it names", () => {
    const { fields, general } = fieldErrorsFromApi(
      "upcCode must be exactly 12 digits, upcDescription should not be empty",
    );
    expect(fields).toEqual({
      upcCode: "upcCode must be exactly 12 digits",
      upcDescription: "upcDescription should not be empty",
    });
    expect(general).toEqual([]);
  });

  it("maps a category mismatch to the subCategoryCode field", () => {
    const { fields } = fieldErrorsFromApi("subCategoryCode LAC-LEC does not belong to category BEB");
    expect(fields.subCategoryCode).toBe("subCategoryCode LAC-LEC does not belong to category BEB");
  });

  it("keeps messages that name no field as general", () => {
    const { fields, general } = fieldErrorsFromApi("Something odd");
    expect(fields).toEqual({});
    expect(general).toEqual(["Something odd"]);
  });
});
