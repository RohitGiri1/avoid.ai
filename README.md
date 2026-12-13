# Avoid (`avoid.ai`)

**Avoid before it happens.** — AI underwriting layer for Indian NBFCs.

This repository contains the P0 foundation for the scroll-driven investor pitch site (Vite + React + strict TypeScript + Tailwind CSS v4 + React Router + GSAP + Lenis, with self-hosted Fontsource typography and zero external runtime network calls).

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm run prebuild` — Run ESLint and regenerate `public/_headers`, `vercel.json`, and `public/robots.txt` before `npm run build`
- `npm run build` — Run strict TypeScript check (`tsc -b`) and Vite production build into `dist/` (fails if lint or TS fails)
- `npm run lint` — Run ESLint across the repository
- `npm run preview` — Preview built `dist/` using Vite's built-in preview server
- `npm run serve:prod` — Serve `dist/` locally on port `4173` with exact production `public/_headers` rules and SPA fallback
- `npm run test` — Run Vitest unit, generator, SEO, header-parity, and budget test suites
- `npm run gen:docs` — Deterministically regenerate synthetic underwriting & compliance PDF test packs in `public/test-docs/` (see [docs/test-packs.md](docs/test-packs.md) and [docs/compliance-packs.md](docs/compliance-packs.md))
- `npm run gen:teaser` — Recompute `src/data/teaserSnapshot.json` from the live underwriting scenario logic over the 5 underwriting packs (keeps the Story teaser in sync with `/demo/underwriting` without bundling demo code)
- `npm run gen:og` — Deterministically generate `public/og.png` (`1200×630`), `favicon.svg`, `favicon-32x32.png`, `apple-touch-icon.png`, and `site.webmanifest`
- `npm run gen:config` — Generate `public/_headers`, `vercel.json`, and `public/robots.txt` from `deploy/headers.config.json` and `src/data/site.ts`
- `npm run check:prelaunch` — Scan `src/data/*.ts` and `public/` for unresolved `"TODO"` fields, invalid ask/SEO config, missing photos/GPS EXIF, and `todoVerify` items
- `npm run check:budget` — Verify bundle chunk gzip sizes and `public/test-docs` total byte size against `deploy/budgets.json`

## Documentation

- [docs/deploy.md](docs/deploy.md) — Cloudflare Pages deployment, custom domain setup, Vercel Pro note, header verification, and rollback steps
- [docs/pre-share-checklist.md](docs/pre-share-checklist.md) — Final checklist to complete before sharing an investor link externally
- [docs/licenses.md](docs/licenses.md) — Production dependency license inventory (`license-checker-rseidelsohn --production`)
- [docs/test-packs.md](docs/test-packs.md) & [docs/compliance-packs.md](docs/compliance-packs.md) — Synthetic demo pack specifications

## Folder Structure

```text
public/
  test-docs/            # Placeholder directory for future demo documents (.gitkeep)
src/
  app/
    App.tsx             # Root RouterProvider
    router.tsx          # Lazy-loaded routes (/, /demo/underwriting, /demo/compliance, /team, *)
  components/
    layout/
      AppShell.tsx      # Skip link, sticky Nav, main outlet, Lenis lifecycle, footer
      Nav.tsx           # Wordmark + navigation links + "Skip to ask"
      ScrollProgress.tsx# Thin coral progress bar synced with scroll
    ui/
      Button.tsx        # Reusable accessible button primitives
      Scene.tsx         # Full-height <section data-scene-id> wrapper (paper / dark stage)
      SourceNote.tsx    # Accessible citation toggletip helper for stats
      Wordmark.tsx      # "avoid" + coral dot wordmark component
  data/
    scenes.ts           # Ordered scene registry (hook -> ask)
    site.ts             # Typed site config (product, investor, founder, ask, contact)
    stats.ts            # Single source of truth for all numeric stats and todoVerify claims
  hooks/
    useActiveScene.ts   # IntersectionObserver tracker over [data-scene-id]
    useReducedMotion.ts # Subscribes to (prefers-reduced-motion: reduce)
  lib/
    gsap.ts             # Registers ScrollTrigger and useGSAP once
    lenis.ts            # Initializes Lenis and syncs it with ScrollTrigger via gsap.ticker
  pages/
    Story.tsx           # Long-scroll pitch page rendering Scene placeholders
    DemoUnderwriting.tsx# Placeholder route (/demo/underwriting)
    DemoCompliance.tsx  # Placeholder route (/demo/compliance)
    Team.tsx            # Placeholder route (/team)
    NotFound.tsx        # 404 route
  styles/
    globals.css         # Tailwind v4 @theme tokens, CSS variables, typography & utility classes
```

## Swapping the Investor Name

All investor-specific metadata lives in `src/data/site.ts` under `site.investor`:

```ts
investor: {
  name: 'AJVC',
  metaphor: 'bull',
}
```

Update `site.investor.name` (and optionally `site.investor.metaphor`) in `src/data/site.ts`. Anywhere the investor name is displayed updates automatically—never hardcode investor names or logos in components.

## Numbers & Citations Rule (`src/data/stats.ts`)

**Every number displayed on the site must come from `src/data/stats.ts`.**

Each entry in `stats` conforms to `StatEntry`:

```ts
{
  id: string
  value: string
  unit: string
  label: string
  kind: 'cited' | 'estimate' | 'illustrative'
  source?: string
  url?: string
  asOf?: string
}
```

- Always assign an explicit `kind` (`cited`, `estimate`, or `illustrative`).
- Unverified industry claims belong in `todoVerify` until checked against primary sources (such as RBI circulars or primary NBFC operator interviews).
- Pair displayed numbers with `<SourceNote stat={...} />` so viewers can inspect the source and classification.

## Before sharing this link

Run the prelaunch audit before sending the site externally:

```bash
npm run check:prelaunch
```

It scans `src/data/*.ts` and `public/` for leftover `"TODO"` placeholders, missing contact details, missing `ask.amountInr` / `ask.useOfFunds` (or percents not summing to `100%`), missing `founder.photo` files (including a JPEG GPS EXIF warning check), prints optional `ask.runwayMonths` / `ask.founderCommitment` status without failing, and lists `todoVerify` items from `src/data/stats.ts` as reminders to verify before sharing. The command exits with code `1` if any required placeholder, ask split, or referenced file is missing/invalid, and is intentionally separate from `npm run build`.
