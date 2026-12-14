# angular-FE-Engineering-lab-2027

Angular 22 standalone application (pnpm monorepo) with SSR, hydration, NgRx SignalStore,
Reactive Forms and a small Node mock API.

## Scripts (run from the repo root)

| Script                              | What it does                                                         |
| ----------------------------------- | -------------------------------------------------------------------- |
| `pnpm dev`                          | Dev server on http://localhost:3600 (proxies `/api` to the mock API) |
| `pnpm mock:api`                     | Mock API on http://localhost:3700                                    |
| `pnpm build`                        | Production build (SSR)                                               |
| `pnpm test`                         | Unit tests (Vitest)                                                  |
| `pnpm e2e`                          | Playwright E2E (starts the mock API and dev server automatically)    |
| `pnpm lint`                         | ESLint                                                               |
| `pnpm format` / `pnpm format:check` | Prettier write / check                                               |

## Rendering modes (`apps/web/src/app/app.routes.server.ts`)

- `/documents` uses **`RenderMode.Server`** (per-request SSR).
- Everything else falls back to `RenderMode.Prerender`.

### Why `/documents` is server rendered

The initial document list is rendered on the server, so the HTML already contains the cards
before any JavaScript runs. The browser then hydrates that markup and takes over the
interactive parts (search, type filter, the reactive form).

Verified in development (`pnpm mock:api` + `pnpm dev`):

- `curl -s http://localhost:3600/documents | grep -c '<article'` → **4** (the seeded documents).
- No `HTMLElement is not defined` in the dev-server output.
- No `NG05xx` hydration errors in the browser console (`e2e/ssr.spec.ts` asserts this).
- With JavaScript disabled the cards are still present (`e2e/ssr.spec.ts` asserts this).

Notes and limitations:

- SSR works because the dev server proxies the relative `/api/documents` request to the mock
  API on port 3700. A production `node dist/web/server/server.mjs` has no such proxy, so a real
  deployment would need an absolute API URL or a server-side proxy.
- The root injector is created per request on the server, so the SignalStore state does not
  leak between requests.
- Previously this route used `RenderMode.Client` to avoid a prerender timeout. Switching to
  `RenderMode.Server` fixes the timeout differently: the build no longer prerenders the route
  at all, it renders per request instead.

## Angular Element

`facttrail-document-badge` is registered in the browser only (`provideAppInitializer` +
`isPlatformBrowser`). `@angular/elements` is loaded with a dynamic `import()` because it
extends `HTMLElement` at module scope and would crash Node during SSR.

The element is **not** used in page templates; the cards use a plain styled `<span>` badge so
the status text is visible in server-rendered HTML.
