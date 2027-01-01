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

## Cloudflare Pages

The site deploys as a Cloudflare Pages project. `apps/site/wrangler.jsonc` sets the Pages project name (`vcm-artnhrk`) and output directory (`./out`).

### GitHub Pages build

Connect the repository with the Cloudflare Workers and Pages GitHub app and configure the Pages project:

- Root directory: `/`
- Build command: `pnpm --filter @vcm/site build`
- Build output directory: `apps/site/out`
- Production branch: `production`
- Build variables: all `NEXT_PUBLIC_*` values from the production `.env` (they are inlined at build time), plus `NODE_VERSION=24`

### Manual Direct Upload

```bash
# Build with production values, then deploy from apps/site so Wrangler reads wrangler.jsonc.
pnpm --filter @vcm/site build
cd apps/site
npx wrangler login   # first time only
npx wrangler pages deploy out --project-name=vcm-artnhrk --branch production
npx wrangler pages deployment list --project-name=vcm-artnhrk
```

- `public/_headers` is copied to `out/_headers` and applies security and cache headers on Pages.
- Attach `vcm.artnhrk.dev` under the Pages project's **Custom domains** settings, then point the Spaceship `CNAME` record for `vcm` to the project's `pages.dev` hostname.
- Local builds read `apps/site/.env.production` automatically. Cloudflare builds need the same values configured in the Pages project's **Variables and Secrets** settings.
- Pages Direct Upload projects cannot be converted to Git integration; create a new Pages project if the existing project has no Git repository connected.

## Structure

- `src/app/page.tsx` - landing page composition backed by typed content in `src/content/home.ts`
- `src/app/architecture/` - static architecture overview and detail routes (`domain`, `workflows`, `security`, `operations`)
- `src/app/articles/` - engineering notes list and statically generated article pages
- `src/app/download/page.tsx` - web app, APK, and API docs entry points
- `src/content/document.ts` - shared typed block model for paragraphs, lists, steps, tables, callouts, code, diagrams, and internal links
- `src/content/architecture.ts`, `src/content/articles.ts` - structured content rendered by server components
- `src/components/document-blocks.tsx`, `src/components/architecture-diagram.tsx` - rich-block renderer and accessible SVG diagrams
- `src/components/site-nav.tsx`, `src/components/site-shell.tsx`, `src/components/theme-toggle.tsx` - responsive navigation, keyboard-safe mobile drawer, and theme controls
- `src/lib/site-config.ts` - validated public link configuration
- `src/lib/metadata.ts`, `src/lib/json-ld.ts` - canonical, Open Graph, Twitter, and safe JSON-LD builders
- `src/lib/theme.ts` - system-aware, cross-tab theme store with guarded storage access
- `src/lib/downloads.ts` - Android APK resolution
