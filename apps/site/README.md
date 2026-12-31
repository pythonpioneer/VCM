# VCM public site (`apps/site`)

Static Next.js export that presents the VCM project, engineering notes, web app link, API documentation link, and Android download. The site does not call the backend API at runtime.

## Local development

```bash
cp .env.example .env
pnpm install
pnpm --filter @vcm/site dev      # http://localhost:3000
pnpm --filter @vcm/site build    # static export to apps/site/out
pnpm --filter @vcm/site start    # serve apps/site/out locally
```

## Environment variables

| Variable                   | Purpose                                                    | Local value in `.env`        |
| -------------------------- | ---------------------------------------------------------- | ---------------------------- |
| `PORT`                     | Port for `dev` and local static preview servers            | `3000`                       |
| `NEXT_PUBLIC_SITE_URL`     | Canonical origin for metadata, Open Graph, sitemap, robots | `http://localhost:3000`      |
| `NEXT_PUBLIC_WEB_APP_URL`  | "Try the web app" link                                     | `http://localhost:3001`      |
| `NEXT_PUBLIC_API_DOCS_URL` | API reference link (Scalar route on `apps/api`)            | `http://localhost:8000/docs` |
| `MOBILE_APP_DOWNLOAD_URL`  | Optional absolute HTTPS APK URL                            | local public APK if present  |

All public URLs come exclusively from `apps/site/.env`; there are no hardcoded URL defaults in source. Missing or invalid values fail the dev/build/start command with a clear error. `NEXT_PUBLIC_*` values are inlined at build time because the site is a static export, so rebuild after changing them.

The Android download resolves in this order: `MOBILE_APP_DOWNLOAD_URL` (HTTPS only, no credentials) then `public/downloads/vcm-mobile.apk` (non-empty file). If neither exists, the page shows an availability notice. Static hosting platforms may reject very large files; prefer a remote APK URL in that case.

## Cloudflare Workers (static assets)

The site deploys as a Workers Builds project with static assets; no Worker script or server runtime is used.

- Worker name: must match `name` in `apps/site/wrangler.jsonc` (`vcm-site`).
- Build command: `pnpm --filter @vcm/site build`
- Deploy command: `cd apps/site && npx wrangler deploy`
- Set `NODE_VERSION=24`, `PNPM_VERSION=10.34.9`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WEB_APP_URL`, `NEXT_PUBLIC_API_DOCS_URL`, and optionally `MOBILE_APP_DOWNLOAD_URL` in the Worker build environment (Production and Preview).
- `apps/site/wrangler.jsonc` uploads `apps/site/out` and serves `404.html` for unknown paths.
- `public/_headers` is copied to `out/_headers` and applies security and cache headers on Workers static assets.
- Attach the custom domain under the Worker's **Settings → Domains & Routes**.

## Structure

- `src/app/page.tsx` — landing page and project overview
- `src/app/articles/` — engineering notes list and static article pages
- `src/app/download/page.tsx` — web app, APK, and API docs entry points
- `src/content/articles.ts` — article content
- `src/lib/site-config.ts` — validated public link configuration
- `src/lib/downloads.ts` — Android APK resolution
