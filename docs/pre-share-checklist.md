# Pre-Share Checklist

Run through every item below before sharing an external link with investors or partners.

## 1. Content, Placeholders, & Source Verification

- [ ] Fill every `"TODO"` field in [src/data/site.ts](../src/data/site.ts) (contact email, LinkedIn, founder details, photo, ask terms if sharing round terms).
- [ ] Run `npm run check:prelaunch` until it exits **0** (`RESULT: PASS (exit 0)`), and verify zero GPS EXIF warnings on `public/team/` photos.
- [ ] Review every item printed under **Verify before sharing** (`todoVerify` in [src/data/stats.ts](../src/data/stats.ts)) directly against its primary source (official RBI circulars/Master Directions or primary NBFC operator notes). Remove or update any claim that is not verified.
- [ ] Set `site.seo.siteUrl` (exact `https://...` origin) in [src/data/site.ts](../src/data/site.ts) so `<link rel="canonical">` and absolute `og:image` URLs are emitted.
- [ ] Confirm `site.seo.indexable` in [src/data/site.ts](../src/data/site.ts): keep `false` for private investor sharing, or switch to `true` only if intentionally making the site public.
- [ ] Run through the **Landscape** and **Validation** scenes and verify you can defend every number, target badge, vendor summary, and assumption aloud in a live meeting.
- [ ] Read the **Ask** numbers aloud against your actual fundraising plan and confirm all totals, percentages, runway, commitment, and instrument notes match.

## 2. Build, Budget, & Quality Gates

- [ ] Run all checks cleanly on the final commit:
  - `npm run test`
  - `npm run lint`
  - `npm run build`
  - `npm run check:budget`
- [ ] Confirm **no `"TODO"` text** is visible anywhere on `/`, `/team`, `/demo/underwriting`, or `/demo/compliance`.
- [ ] Confirm **Concept stage** badges and disclosure lines are clearly visible (navbar pill, footer note, ProductTeaser, and `/demo/compliance` banner).
- [ ] Confirm all contact links (`mailto:` email, LinkedIn URL) open and point to the right destinations.

## 3. Interactive Demo & Device QA

- [ ] Test every sample pack end-to-end:
  - All 5 underwriting packs on `/demo/underwriting` (`Use this pack`, edit mode, ZIP & PDF downloads, file drop)
  - All 4 compliance packs on `/demo/compliance` (including Amendment & Layer switches)
- [ ] Open the live production URL on a **real iPhone** (Safari) and a **real Android phone** (Chrome) and scroll end-to-end (check sticky headers, pinned scenes, and `100svh` layout).
- [ ] Open the production URL in a **private / incognito window** to ensure zero cached state is required.
- [ ] Paste the link in a **messaging app** (WhatsApp, iMessage, Slack, or LinkedIn inspector) to verify the `og.png` card (`1200×630`), title, and description render properly.
- [ ] Confirm `noindex` headers and `/robots.txt` on the live domain via `curl`:
  ```bash
  curl -I https://<your-domain>/
  curl -s https://<your-domain>/robots.txt
  ```
