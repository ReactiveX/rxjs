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

The site is served from Firebase Hosting (project `rxjs-dev`, site `rxjs-dev`, which serves https://rxjs.dev).
`firebase.json` holds the hosting config, including 301 redirects from the old Angular site's URLs
(for example `/api/operators/map` and `/api/index/function/of`) to the TypeDoc URLs.

**From CI:** the `Docs site` workflow deploys on every push to `7.x` that touches the docs or `src`, and can be run by
hand from the Actions tab. It needs a `FIREBASE_SERVICE_ACCOUNT` secret on the `docs-production` environment.

**By hand:**

```sh
npm ci --ignore-scripts            # repo root
npm --prefix rxjs.dev-next ci
npm run docs:build:vitepress
cd rxjs.dev-next
npx firebase-tools login
npx firebase-tools hosting:channel:deploy preview --only stable --expires 7d   # optional: preview URL first
npx firebase-tools deploy --only hosting:stable
```

To check redirects locally after a build, run `npx firebase-tools emulators:start --only hosting` from this folder.

`docs/public/ngsw-worker.js` replaces the Angular service worker that the old site installed, so returning visitors
are not stuck on a cached copy of the old site. Keep it for a while after the switch.
