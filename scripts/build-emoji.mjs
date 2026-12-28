// Packs the Twemoji drawings into a few files in public/emoji. Each file holds many
// unrelated emoji, so a request for one does not show which emoji is on the card.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules/@twemoji/svg");
const target = join(root, "public/emoji");
const GROUPS = 16; // Keep in step with lib/emoji.ts.

const groups = Array.from({ length: GROUPS }, () => ({}));
for (const file of readdirSync(source).filter((name) => name.endsWith(".svg"))) {
  const key = file.slice(0, -4).replaceAll("-fe0f", "");
  groups[Number.parseInt(key, 16) % GROUPS][key] = readFileSync(join(source, file), "utf8");
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
groups.forEach((group, i) => writeFileSync(join(target, `${i}.json`), JSON.stringify(group)));
