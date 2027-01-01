# Social Greetings

An online shop for printed greeting cards made from real chat histories. Chats are read in the
customer's browser and are never uploaded.

The app is being rebuilt from Flask to Next.js in milestones. So far it has the design system, brand
and page shell, the code that reads chats and works out the card stats, the card designs with a 3D
preview, and the 300 DPI print export. `/create` is the card studio. A customer can open their own
chat export or a sample, choose the two people, leave words or dates out, edit the message, and add
a printed inside page. The chat is read in the browser. Checkout recalculates the price on the server and, until
Stripe is configured, takes a mock payment. The old Flask app is in the git history.

## Run it locally

You need Node.js 22 or newer. Checkout works without Stripe. Copy `.env.example` to `.env.local` when you add payment keys.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Where things are

- `app/`: pages, layout, icons and `globals.css`, which holds the brand colours and fonts
- `components/`: shared components, with shadcn/ui parts in `components/ui/`
- `components/Card3DPreview.tsx`: the folded card that tilts and opens
- `components/card/`: the four card panels, used for both the preview and the print file
- `components/studio/`: the controls on `/create`
- `lib/themes/`: colours and bubble shapes for each card style
- `lib/card/`: turns stats into bubbles, fits the message, and lays out the word heart and the collage
- `lib/pricing.ts`: every price, and the total for a card
- `lib/print/`: print sizes and the export to JPEG, PNG and PDF
- `lib/emoji.ts`: finds emoji in text and loads their drawings
- `lib/parser/`: reads chat exports, with one file for each messaging app in `platforms/`
- `lib/stats/`: works out the card stats
- `lib/samples/`: made-up chats for "Try with a sample chat"
- `lib/chat/`: connects the page to the worker
- `workers/chat.worker.ts`: runs all of the above away from the page
- `scripts/build-emoji.mjs`: writes `public/emoji/`, and runs before `dev` and `build`

## How chats are read

`createChatClient()` in `lib/chat/client.ts` starts a Web Worker in the customer's browser. The worker
opens the file, keeps the messages to itself and gives the page only a summary and the stats. Calling
`dispose()` stops the worker and clears everything it read.

| App | File to upload |
| --- | --- |
| WhatsApp | `.txt` or `.zip` |
| Messenger | `.json` or `.zip`, including the separate encrypted chat download |
| Instagram | `.json` or `.zip` |
| Telegram | `result.json` |
| iMessage | `.txt` from TextPort, or from a desktop export tool such as imessage-exporter |

Limits are 50MB of text, 20 files at a time and 500MB for a zip. Photos in a zip are skipped. Zips that
contain other zips, programs or symbolic links are refused.

### Add another messaging app

1. Add its name to `PLATFORMS` in `lib/parser/types.ts`.
2. Write a `ChatParser` in `lib/parser/platforms/`. Clean names and text with `cleanSender()` and `cleanText()`.
3. Add it to `PARSERS` in `lib/parser/index.ts`, and add tests to `lib/parser/parser.test.ts`.

## Card fronts

A card front shows either love stats or a collage of things the couple love.

- `lib/stats/loveThings.ts` finds phrases such as "i love the moon" in the worker. It leaves out "i love you",
  "i love it", swearing and links, joins near-duplicates, and returns up to 80 of the best.
- `lib/card/collage.ts` fills the card with them, balanced between the two people, groups them by month,
  and sizes the text so everything stays inside the safe zone. Text is never smaller than 7.7pt on a
  7x5in card. A fuller card uses smaller text, so it can hold more bubbles. Month labels sit in the same rows.
  Bubbles keep the width of their text. When a row has space, a later phrase from the same months joins it,
  including when the next phrase would leave a wide gap. Longer phrases wrap onto two or three lines.
- The stats front, and the inside left page, show messages together, the first “I love you”, the four love
  stats, the top emoji from affectionate messages, and the longest streak. Those numbers are counted in the
  worker.
- The inside left page is blank unless the customer pays to print it. It can show love messages, love stats,
  or extra stats, with either front. `lib/pricing.ts` charges once for that page, not for each stat.

The header photo is opened, checked and cropped in the browser by `lib/card/photo.ts`.

## Card styles

`lib/themes/` has Classic Green, Modern Gradient, Minimal Blue, Soft Teal and Dark Mode. The wallpaper
drawings are our own. Do not use a messaging app's name, logo, icons, drawings or exact brand colours in a
style. To add one:

1. Add its id to `ThemeId` in `lib/themes/types.ts`.
2. Copy an existing file, such as `lib/themes/soft-teal.ts`, and change it.
3. Add it to `THEMES` in `lib/themes/index.ts`. It then appears in every style picker.

## Print files

`exportCard()` in `lib/print/export-card.tsx` draws the card on the customer's device at 300 DPI.

| Format | Output |
| --- | --- |
| `PRODIGI_7X5` | One 6118 x 2161px image: back, front, inside left, inside right |
| `A5_FOLDED` | Two 3566 x 2550px sheets, outside and inside, with 3mm bleed |
| `asPages(format)` | Four pages with no bleed, for a PDF keepsake |

Sizes, bleed, cut lines and safe margins are all in `lib/print/formats.ts`. Prodigi's fold and cut
lines come from its 7x5in template, so order one printed proof before launch.

## Credits

Emoji drawings are from [Twemoji](https://github.com/jdecked/twemoji), licensed under
[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Deploy

`Dockerfile` builds a standalone server that listens on port 10000. `render.yaml` deploys it to Render.
