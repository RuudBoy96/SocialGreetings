import { describe, expect, it } from "vitest";

import { PLATFORMS } from "@/lib/parser/types";

import { getTheme, THEMES } from ".";

describe("themes", () => {
  it("has a look for every messaging app", () => {
    for (const platform of PLATFORMS) expect(getTheme(platform).id).toBe(platform);
  });

  it("gives each theme its own id and name", () => {
    expect(new Set(THEMES.map(({ id }) => id)).size).toBe(THEMES.length);
    expect(new Set(THEMES.map(({ name }) => name)).size).toBe(THEMES.length);
  });
});
