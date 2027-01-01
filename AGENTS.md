# AGENTS.md

## Cursor Cloud specific instructions

Social Greetings is a Next.js App Router site in strict TypeScript. It sells printed greeting cards made
from chat exports. It replaced a Flask app, which is still in the git history.

### Commands

- Install: `npm install` (Node.js 22 or newer)
- Develop: `npm run dev`, then open `http://localhost:3000`
- Check: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`
- Run the production build: copy `public` to `.next/standalone/public` and `.next/static` to
  `.next/standalone/.next/static`, then run `node .next/standalone/server.js`

### Non-obvious rules

- Raw chat text must never reach an API route, server or database. Parsing happens in a Web Worker.
  The worker may send the page only stats and the short "i love…" phrases from `lib/stats/loveThings.ts`.
- The header photo must never be uploaded by itself. It leaves the browser only as part of the finished artwork.
- Name messaging apps only to say which exports work. Card styles must not use their names, logos, icons,
  drawings or exact brand colours. `lib/themes/themes.test.ts` checks names and colours.
- Never show or log a caught error from parsing. Browser errors can quote the chat, so use `ChatError`.
- Message timestamps are local clock times stored as if they were UTC. Read them with `getUTC*()`.
- Chat text is untrusted. Keep regular expressions free of unbounded backtracking, and add new repeated
  patterns to the "very long messages" tests in `lib/chat/session.test.ts`.
- Leave `cacheComponents` off. The planned content security policy uses a fresh nonce for each request,
  which does not work with partial prerendering.
- Brand colours are CSS variables in `app/globals.css`. `--terracotta` is decorative and too light for text.
- Card panels in `components/card/` must carry all their styles inline, because the print export draws
  them inside an SVG where the site's stylesheets do not apply. Only fonts and a small reset are added.
  Tailwind classes have no effect in print.
- Lay panels out at `PANEL_WIDTH` and never in viewport units, or print will not match the preview.
- Put any text a person typed on a card through `EmojiText`. Device emoji differ and do not print reliably.
- `public/emoji/` is generated. Its group count must match in `scripts/build-emoji.mjs` and `lib/emoji.ts`.
- Playwright's WebKit on Linux has no real 3D, so check `Card3DPreview` in Safari before relying on it.
- The build downloads Google Fonts, so it needs network access.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
