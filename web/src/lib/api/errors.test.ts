import { describe, expect, it } from "vitest";
import { describeError, errorIdOf, FORBIDDEN_MESSAGE } from "./errors";

describe("describeError", () => {
  it("joins the messages of a 400", () => {
    const body = { statusCode: 400, message: ["upcCode should not be empty", "upcDescription should not be empty"] };
    expect(describeError(400, body, "Bad Request")).toBe(
      "upcCode should not be empty, upcDescription should not be empty",
    );
  });

  it("shows the API message of a 404", () => {
    expect(describeError(404, { statusCode: 404, message: "Product 42 not found" }, "Not Found")).toBe(
      "Product 42 not found",
    );
  });

  it("shows the API message of a 409", () => {
    const body = { statusCode: 409, message: "UPC code 778100434956 already exists" };
    expect(describeError(409, body, "Conflict")).toBe("UPC code 778100434956 already exists");
  });

  it("always answers a 403 with the forbidden sentence", () => {
    expect(describeError(403, { statusCode: 403, message: "Forbidden resource" }, "Forbidden")).toBe(
      FORBIDDEN_MESSAGE,
    );
  });

  it("shows only the reference of a 500, never technical detail", () => {
    const body = { statusCode: 500, message: "Unexpected error", errorId: "abc-123" };
    expect(describeError(500, body, "Internal Server Error")).toBe("Unexpected error (reference abc-123)");
  });

  it("copes with a 500 that has no errorId", () => {
    expect(describeError(500, null, "Internal Server Error")).toBe("Unexpected error");
  });

  it("falls back to the status text when the body is not JSON", () => {
    expect(describeError(404, null, "Not Found")).toBe("Not Found");
  });
});

describe("errorIdOf", () => {
  it("reads a string errorId and ignores anything else", () => {
    expect(errorIdOf({ errorId: "abc" })).toBe("abc");
    expect(errorIdOf({ errorId: 5 })).toBeUndefined();
    expect(errorIdOf(null)).toBeUndefined();
  });
});
