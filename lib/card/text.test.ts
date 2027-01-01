import { describe, expect, it } from "vitest";

import { cleanLine, cleanMessage } from "./text";

describe("cleanLine", () => {
  it("makes one tidy line and removes hidden characters", () => {
    expect(cleanLine("  i love\n\ncats\u0000 \u202egnp.exe\u2066", 60)).toBe("i love cats gnp.exe");
    expect(cleanLine("bad \ud83d half", 60)).toBe("bad  half");
  });

  it("keeps code as harmless text", () => {
    expect(cleanLine("<b>i <3 you</b>", 60)).toBe("<b>i <3 you</b>");
  });

  it("never cuts an emoji in half", () => {
    expect(cleanLine("ab👩‍❤️‍👨", 5)).toBe("ab");
    expect(cleanLine("👩‍❤️‍👨", 20)).toBe("👩‍❤️‍👨");
  });
});

describe("cleanMessage", () => {
  it("keeps line breaks and removes hidden characters", () => {
    expect(cleanMessage("Happy birthday\n\n\nLove you\u0000", 60)).toBe("Happy birthday\n\nLove you");
  });

  it("never cuts an emoji in half", () => {
    expect(cleanMessage("ab👩‍❤️‍👨", 5)).toBe("ab");
  });
});
