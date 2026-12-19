# RxJS Dev Next

This is the next-generation documentation site for RxJS, built with VitePress.

## Development

```bash
npm run dev
```

## Build

```bash
npm run build
```

## Preview

```bash
npm run preview
```

## Deploying

The site is served by a Cloudflare Worker named `rxjs-dev` that has static assets only (no Worker script). It is
configured in `wrangler.jsonc`, and https://rxjs.dev is attached to it as a custom domain.

- `docs/public/_redirects` holds 301 redirects from the old Angular site's URLs (for example `/api/operators/map` and
  `/api/index/function/of`) to the TypeDoc URLs. Rules without placeholders must come before rules with them.
- `docs/public/_headers` sets cache headers.
- VitePress copies both files into the build output, and Cloudflare reads them from there.

**From CI:** the `Docs site` workflow deploys on every push to `7.x` that touches the docs or `src`. You can also run
it by hand from the Actions tab. It needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets on the
`docs-production` environment.

**By hand:**

```sh
npm ci --ignore-scripts            # repo root
npm --prefix rxjs.dev-next ci
npm run docs:build:vitepress
cd rxjs.dev-next
npx wrangler login
npx wrangler versions upload       # optional: gives a preview URL without changing the live site
npx wrangler deploy
```

To check redirects locally after a build, run `npx wrangler dev` from this folder.

`docs/public/ngsw-worker.js` replaces the Angular service worker that the old site installed. Without it, returning
visitors could be stuck on a cached copy of the old site. Keep it for a while after the switch.
