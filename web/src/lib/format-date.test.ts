import { afterEach, describe, expect, it } from "vitest";
import { formatUtc } from "./format-date";

const originalTz = process.env.TZ;

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("formatUtc", () => {
  it("formats an API timestamp as YYYY-MM-DD HH:mm UTC", () => {
    expect(formatUtc("2026-01-19T13:52:50Z")).toBe("2026-01-19 13:52 UTC");
  });

  it("keeps the UTC value whatever the machine time zone is", () => {
    for (const tz of ["UTC", "America/Mexico_City", "Asia/Tokyo", "Pacific/Kiritimati"]) {
      process.env.TZ = tz;
      expect(formatUtc("2026-12-31T23:59:59Z")).toBe("2026-12-31 23:59 UTC");
    }
  });

  it("shows a value that is not an ISO timestamp as it came", () => {
    expect(formatUtc("not a date")).toBe("not a date");
  });
});
