const FONT_VARIABLES = ["--font-inter", "--font-fraunces"];

/** The parts of the site's base styles that the card panels rely on. */
const BASE_CSS = `
  *, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
  svg, img { display: block; }
`;

const fontFiles = new Map<string, Promise<string>>();

async function readAsDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("A card font could not be loaded.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("A card font could not be loaded."));
    reader.readAsDataURL(blob);
  });
}

function fontDataUrl(url: string): Promise<string> {
  const known = fontFiles.get(url);
  if (known) return known;
  const loading = readAsDataUrl(url);
  fontFiles.set(url, loading);
  loading.catch(() => fontFiles.delete(url));
  return loading;
}

const firstFamily = (value: string) => (value.split(",")[0] ?? "").replace(/["']/g, "").trim();
const fontKey = (family: string, style: string, range: string) =>
  [firstFamily(family), style || "normal", range.replace(/\s/g, "").toUpperCase()].join("|");

function fontFaceRules(): { rule: CSSFontFaceRule; base: string }[] {
  return Array.from(document.styleSheets).flatMap((sheet) => {
    try {
      const base = sheet.href ?? document.baseURI;
      return Array.from(sheet.cssRules)
        .filter((rule) => rule instanceof CSSFontFaceRule)
        .map((rule) => ({ rule, base }));
    } catch {
      return []; // Another site's stylesheet, such as one added by a browser extension.
    }
  });
}

/**
 * An SVG used as an image cannot load anything, so the fonts have to be inside it. Only
 * the font files the card has already used on the page are included.
 */
export async function embeddedFonts(): Promise<string> {
  const root = getComputedStyle(document.documentElement);
  const variables = FONT_VARIABLES.map((name) => [name, root.getPropertyValue(name)] as const);
  const families = new Set(variables.map(([, value]) => firstFamily(value)));
  const loaded = new Set(
    Array.from(document.fonts)
      .filter(({ status }) => status === "loaded")
      .map(({ family, style, unicodeRange }) => fontKey(family, style, unicodeRange)),
  );

  const faces = await Promise.all(
    fontFaceRules().map(async ({ rule: { style }, base }) => {
      const get = (name: string) => style.getPropertyValue(name);
      const family = firstFamily(get("font-family"));
      const range = get("unicode-range");
      const url = /url\(["']?([^"')]+)["']?\)/.exec(get("src"))?.[1];
      if (!url || !families.has(family)) return "";
      if (!loaded.has(fontKey(family, get("font-style"), range || "U+0-10FFFF"))) return "";
      const data = await fontDataUrl(new URL(url, base).href);
      return `@font-face { font-family: "${family}"; font-style: ${get("font-style") || "normal"};
        font-weight: ${get("font-weight") || "400"}; ${range && `unicode-range: ${range};`}
        src: url(${data}) format("woff2"); }`;
    }),
  );
  return `${faces.join("\n")} :root { ${variables.map(([name, value]) => `${name}: ${value};`).join(" ")} }`;
}

/** Pasted text can hold characters that are not allowed in an SVG and would stop it loading. */
export function toValidXml(text: string): string {
  return text.toWellFormed().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}

/** Turns an element into an SVG image. It must carry its own styles, as the panels do. */
export function toSvgUrl(node: HTMLElement, width: number, height: number, css: string): string {
  const html = toValidXml(new XMLSerializer().serializeToString(node));
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<style>${BASE_CSS}${css}</style>` +
    `<foreignObject x="0" y="0" width="${width}" height="${height}">${html}</foreignObject></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
