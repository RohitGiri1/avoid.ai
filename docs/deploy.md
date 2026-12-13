# Deployment Guide

This application is a static single-page app built with Vite, React, and self-hosted fonts (`dist/`). All runtime verification runs client-side with zero external network requests.

## 1. Primary Host: Cloudflare Pages

Cloudflare Pages serves static files directly from `dist/` and reads `dist/_headers` (copied from `public/_headers`) automatically at the edge.

### Connect & Build Settings

1. Open the Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Select the repository and configure:
   - **Production branch**: `master` (or your release branch)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Under **Settings** -> **Environment variables**, set:
   - `NODE_VERSION`: `24.11.1` (matches `.nvmrc` and `package.json` `engines`)
4. Save and deploy. (`npm run build` runs `prebuild` -> `eslint .` + `scripts/generate-hosting-config.mjs`, then `tsc -b && vite build`.)

### Custom Domain & DNS

1. In your Pages project, go to **Custom domains** -> **Set up a custom domain** (for example `avoid.ai` or `pitch.avoid.ai`).
2. Follow the prompt to create the `CNAME` DNS record (or Apex alias if DNS is hosted on Cloudflare) pointing to `<project>.pages.dev`.
3. Wait for SSL/TLS certificate issuance (`Active` status) before setting `site.seo.siteUrl` to `https://<your-domain>`.
4. Rebuild (`npm run build`) and redeploy once `site.seo.siteUrl` is updated so canonical, Open Graph, and `X-Robots-Tag` metadata match the live domain.

### Confirm Headers & `noindex` with `curl -I`

Verify HTML routes, immutable assets, sample PDFs, and `robots.txt` after deployment:

```bash
# HTML route: expect Content-Security-Policy, X-Robots-Tag: noindex, nofollow, no-cache
curl -I https://<your-domain>/
curl -I https://<your-domain>/team

# Hashed asset: expect 1-year immutable cache
curl -I https://<your-domain>/assets/<index-hash>.js

# Test documents: expect 1-hour cache with must-revalidate
curl -I https://<your-domain>/test-docs/manifest.json

# Robots directive
curl -s https://<your-domain>/robots.txt
```

While `site.seo.indexable` is `false`:
- `X-Robots-Tag: noindex, nofollow` is present on all HTTP responses.
- `<meta name="robots" content="noindex, nofollow" />` is injected into `dist/index.html`.
- `/robots.txt` returns `User-agent: *\nDisallow: /`.

### Roll Back a Deployment

1. Open the Pages project -> **Deployments**.
2. Locate the last known-good deployment -> open its action menu (`...`) -> **Rollback to this deployment**.
3. Re-verify `curl -I https://<your-domain>/` to confirm the rolled-back build is live.

---

## 2. Alternative Host: Vercel

The generated root [vercel.json](../vercel.json) defines equivalent security/cache headers and SPA rewrites that exclude static asset directories (`/assets/*`, `/test-docs/*`, icons, `og.png`, `site.webmanifest`, `robots.txt`).

> **Important Licensing Note:** Vercel's **Hobby** plan is restricted to non-commercial personal use. Because this is a company investor pitch site, deploying on Vercel requires a paid **Pro** (or Enterprise) plan.

---

## 3. Investor Email Gating (To Evaluate, Not Set Up Here)

*(Status: **To evaluate — not configured in this repository.**)*

Because this codebase is a pure static site with no backend session store, gating access by invited investor email can be added later at the CDN edge—for example via Cloudflare Zero Trust (**Access**) email OTP policies over the pitch hostname or preview branch URL.

---

## 4. Regenerating Assets, Hosting Config, & Running Checks

- **Regenerate synthetic demo PDFs & manifest**: `npm run gen:docs`
- **Recompute homepage teaser snapshot** (run after changing underwriting demo logic or packs): `npm run gen:teaser`
- **Regenerate deterministic OG card, favicons, and `site.webmanifest`**: `npm run gen:og`
- **Regenerate `public/_headers`, `vercel.json`, and `public/robots.txt`** from `deploy/headers.config.json` and `src/data/site.ts`: `npm run gen:config` (also runs automatically in `prebuild`)
- **Run full validation**:
  ```bash
  npm run lint
  npm run test
  npm run build
  npm run check:budget
  npm run check:prelaunch
  ```
- **Test production build locally with exact production headers & SPA fallback**:
  ```bash
  npm run serve:prod
  # Serves dist/ at http://127.0.0.1:4173 with public/_headers applied
  ```
