import { describe, expect, it } from "vitest";

import { readContact } from "./contact";

describe("readContact", () => {
  it("keeps a name, email and message", () => {
    expect(
      readContact({ name: " Ella ", email: "Ella@Example.com", message: "When will my card arrive?" }),
    ).toEqual({
      name: "Ella",
      email: "ella@example.com",
      message: "When will my card arrive?",
    });
  });

  it("refuses a short message or a missing email", () => {
    expect(readContact({ name: "Ella", email: "nope", message: "When will my card arrive?" })).toMatch(/email/);
    expect(readContact({ name: "Ella", email: "ella@example.com", message: "Hi" })).toMatch(/more/);
  });
});
