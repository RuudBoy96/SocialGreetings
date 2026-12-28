# Social Greetings

An online shop for printed greeting cards made from real chat histories. Chats are read in the
customer's browser and are never uploaded.

The app is being rebuilt from Flask to Next.js in milestones. So far it has the design system, brand
and page shell. The card studio, checkout and printing are not built yet. The old Flask app is in the
git history before this change.

## Run it locally

You need Node.js 22 or newer. No environment variables are needed yet.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

## Where things are

- `app/`: pages, layout, icons and `globals.css`, which holds the brand colours and fonts
- `components/`: shared components, with shadcn/ui parts in `components/ui/`
- `lib/`: shared code
- `public/themes/`: artwork for the messenger card themes

## Deploy

`Dockerfile` builds a standalone server that listens on port 10000. `render.yaml` deploys it to Render.
