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

| Variable                       | Purpose                                                    | Local value in `.env`        |
| ------------------------------ | ---------------------------------------------------------- | ---------------------------- |
| `PORT`                         | Port for `dev` and local static preview servers            | `3000`                       |
| `NEXT_PUBLIC_SITE_URL`         | Canonical origin for metadata, Open Graph, sitemap, robots | `http://localhost:3000`      |
| `NEXT_PUBLIC_WEB_APP_URL`      | "Try the web app" link                                     | `http://localhost:3001`      |
| `NEXT_PUBLIC_API_DOCS_URL`     | API reference link (Scalar route on `apps/api`)            | `http://localhost:8000/docs` |
| `MOBILE_APP_DOWNLOAD_URL`      | Optional absolute HTTPS APK URL                            | local public APK if present  |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional Umami Cloud analytics website ID                  | empty (analytics disabled)   |

All public URLs come exclusively from `apps/site/.env`; there are no hardcoded URL defaults in source. Missing or invalid values fail the dev/build/start command with a clear error. `NEXT_PUBLIC_*` values are inlined at build time because the site is a static export, so rebuild after changing them.

The Android download resolves in this order: `MOBILE_APP_DOWNLOAD_URL` (HTTPS only, no credentials) then `public/downloads/vcm-mobile.apk` (non-empty file). If neither exists, the page shows an availability notice. Static hosting platforms may reject very large files; prefer a remote APK URL in that case.

## Cloudflare Pages

The site deploys as a static Cloudflare Pages project. `apps/site/wrangler.jsonc` sets the project name (`vcm-artnhrk`), compatibility date, and build output directory (`./out`).

Production build values live in the git-ignored `apps/site/.env.production`:

```dotenv
NEXT_PUBLIC_SITE_URL=https://vcm.artnhrk.dev
NEXT_PUBLIC_WEB_APP_URL=https://app.vcm.artnhrk.dev
NEXT_PUBLIC_API_DOCS_URL=https://api.vcm.artnhrk.dev/docs
NEXT_PUBLIC_UMAMI_WEBSITE_ID=8051f413-cf12-4636-9379-05bbababa3eb
```

`NEXT_PUBLIC_*` values are inlined into the static export at build time, so every deployment method must provide them to `next build`. `MOBILE_APP_DOWNLOAD_URL` is optional.

The current Workers & Pages create flow (`workers-and-pages/create?method=github-repository`) only offers Workers Static Assets options (From Git repository, Start with Hello World!, Select a template, Upload your static files). Those create a Worker, not a Pages project, and the Git flow asks for a Deploy command. For a Cloudflare Pages project, use the Wrangler Direct Upload flow below; for automatic deploys, use the GitHub Actions workflow.

### Deploy Pages with Wrangler

Run from the repository root:

```bash
pnpm install
pnpm --filter @vcm/site exec wrangler login
pnpm --filter @vcm/site exec wrangler pages project create vcm-artnhrk --production-branch production
pnpm --filter @vcm/site run deploy
pnpm --filter @vcm/site exec wrangler pages deployment list --project-name=vcm-artnhrk
```

- `pnpm --filter @vcm/site run deploy` builds with `apps/site/.env.production` and uploads `apps/site/out` to the `production` branch. Use `pnpm --filter @vcm/site run deploy:preview` for a preview deployment.
- Skip `wrangler login` after the first time, and skip `pages project create` if the project already exists in your account.
- Run these from the repository root so pnpm resolves the workspace package; `pnpm run` avoids clashing with pnpm's built-in `deploy` command.

### Automatic deploys with GitHub Actions

`.github/workflows/deploy-site.yml` builds and deploys the site on manual `workflow_dispatch`, and on pushes to `production` when the repository variable `CLOUDFLARE_SITE_DEPLOY` is set to `true`.

1. Create the Pages project once with `wrangler pages project create` above.
2. Add repository secrets `CLOUDFLARE_API_TOKEN` (API token with **Account -> Cloudflare Pages -> Edit**) and `CLOUDFLARE_ACCOUNT_ID`.
3. Optionally override the production URLs with repository variables `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WEB_APP_URL`, `NEXT_PUBLIC_API_DOCS_URL`, and `NEXT_PUBLIC_UMAMI_WEBSITE_ID`. Defaults match `.env.production`.
4. Run the **Deploy site** workflow from the Actions tab. Set the repository variable `CLOUDFLARE_SITE_DEPLOY=true` to auto-deploy on pushes to `production`.

### Alternative: Workers Static Assets

Cloudflare now recommends Workers Static Assets for new Git-connected static sites. Using the dashboard's **From Git repository** option creates a Worker and requires changing `apps/site/wrangler.jsonc` from `pages_build_output_dir` to `assets.directory`, plus updating the deploy script to `wrangler deploy`. Workers custom domains require `artnhrk.dev` to be an active zone in Cloudflare DNS.

### Custom domain

Attach `vcm.artnhrk.dev` under the Pages project's **Custom domains** settings. If DNS stays at Spaceship, set the `vcm` CNAME to `vcm-artnhrk.pages.dev` (replace the stale `vcm-site.pages.dev` target) and wait for certificate activation.

### Headers and caching

`public/_headers` is copied to `out/_headers` and applies security and cache headers on Pages. Next.js `headers()` cannot be used with `output: "export"`.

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
