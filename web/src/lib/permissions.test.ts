import { describe, expect, it } from "vitest";
import { canWrite } from "./permissions";
import type { SessionUser } from "./session";

describe("canWrite", () => {
  it("allows an admin", () => {
    expect(canWrite({ username: "admin@prueba.local", role: "admin" })).toBe(true);
  });

  it("denies a manager", () => {
    expect(canWrite({ username: "manager@prueba.local", role: "manager" })).toBe(false);
  });

  it("denies when nobody is signed in", () => {
    expect(canWrite(null)).toBe(false);
    expect(canWrite(undefined)).toBe(false);
  });

  it("denies a role the app does not know, even if it looks like admin", () => {
    for (const role of ["superadmin", "Admin", "ADMIN", " admin", "", "root"]) {
      const user = { username: "x", role } as unknown as SessionUser;
      expect(canWrite(user)).toBe(false);
    }
  });

  it("denies a user with no role at all", () => {
    expect(canWrite({ username: "x" } as unknown as SessionUser)).toBe(false);
  });
});
