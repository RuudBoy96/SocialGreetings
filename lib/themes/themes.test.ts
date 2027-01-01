import { describe, expect, it } from "vitest";

import { PLATFORMS } from "@/lib/parser/types";

import { getTheme, STARTING_THEME, THEMES } from ".";

describe("themes", () => {
  it("has a starting theme for every messaging app", () => {
    for (const platform of PLATFORMS) expect(getTheme(STARTING_THEME[platform]).id).toBe(STARTING_THEME[platform]);
  });

  it("uses our own names, never a messaging app's", () => {
    expect(THEMES.map(({ name }) => name)).toEqual([
      "Classic Green", "Modern Gradient", "Minimal Blue", "Soft Teal", "Dark Mode",
    ]);
    expect(JSON.stringify(THEMES)).not.toMatch(/whatsapp|messenger|instagram|telegram|imessage|apple|meta\b/i);
  });

  it("avoids the exact brand colours of messaging apps", () => {
    const brandColours = /#(?:25d366|128c7e|075e54|dcf8c6|ece5dd|34b7f1|0084ff|a033ff|007aff|e9e9eb|feda75|fa7e1e|d62976|962fbf|0088cc|229ed9)/i;
    expect(JSON.stringify(THEMES)).not.toMatch(brandColours);
  });
});
