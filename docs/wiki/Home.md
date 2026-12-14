# FactTrail — Document Review Lab

An Angular 22 document-review dashboard: **server rendered, type safe, accessible, and measured**.

This wiki page is the tour. The repository's [README](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027#readme)
is the quick start; the `docs/` folder holds the evidence.

---

## What was built

A small but complete slice of a legal-document review UI — not a tutorial skeleton. Every decision
in it was measured, tested and written down, including the ones that turned out badly.

|                      |                                                                                  |
| -------------------- | -------------------------------------------------------------------------------- |
| **What works**       | Browse, search, filter and create documents against a local mock API             |
| **What it proves**   | SSR + hydration, a typed API boundary, business/UI state separation, WCAG 2.2 AA |
| **What it measured** | 320 kB initial bundle · LCP 96 ms · CLS 0 · no leak over 80 form cycles          |

---

## Features

**Document list**

- Server-rendered card grid (4 seeded documents) with type, status badge and a UTC-formatted date
- Three mutually exclusive non-list states: empty (no documents), no matches (filters), load error
- Skeleton only when there is nothing on screen yet, so a reload never flickers over existing cards

**Search and filter**

- Case-insensitive title search plus a type filter, combined as an intersection
- "Showing X of Y documents" counter, and a "Clear filters" escape from the no-match state

**Create a document**

- Typed reactive form: title (3–120 characters, trimmed), type, date, status
- Per-field `aria-invalid` / `aria-describedby` messages, `role="alert"` on failures
- Focus moves to the first invalid control; on success focus returns to the "Add document" trigger
- Double-submit guard: one request, no matter how fast the button is pressed

**Routing**

- `/` answers `302` → `/documents`; unknown paths render the app's own 404 page
- Every route sets its own `<title>`

**Accessibility**

- Skip link as the first tab stop; landmarks, `label`/`for`/`id`, described errors
- axe-core: 0 violations on 5 states under the WCAG 2.0/2.1/2.2 AA rule sets
- Lowest text contrast 5.91 : 1 (needs 4.5), smallest target 44 px (needs 44)

**Custom element**

- `facttrail-document-badge` — an Angular Element with an open shadow root, registered in the
  browser only, behind a dynamic `import()` (static import crashes SSR)

---

## Architecture at a glance

```
apps/web/src/app/
├── core/api/            DocumentApiService — the only place that knows a URL
├── features/documents/  DocumentsStore · DocumentsPage · DocumentCard · DocumentForm
├── elements/            facttrail-document-badge custom element
├── app.routes.ts        '' → /documents · /documents · ** → NotFound
└── core/api/api.config  API_BASE_URL injection token (server reads it from env)
```

| Layer          | Rule                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| Presentation   | reads the store through signals; never imports `HttpClient`            |
| Business state | `DocumentsStore` is the only code that calls `patchState`              |
| API boundary   | one service, typed responses, runtime contract checks on every payload |

`DocumentsStore` keeps the list and the save apart: `loadingList` / `listError` for loading,
`saving` / `saveError` for creating. The page reads only the list half, the form only the save
half — no shared flag, no UI workaround.

---

## Highlights

### Measured, not asserted

| Metric                           | Value                                | Budget      |
| -------------------------------- | ------------------------------------ | ----------- |
| Largest Contentful Paint         | 96 ms                                | < 2.5 s     |
| Cumulative Layout Shift          | 0                                    | < 0.1       |
| Longest long task                | 59 ms                                | < 200 ms    |
| JS heap used                     | 3.8 MB                               | —           |
| Initial bundle (raw / transfer)  | 320 kB / 88 kB                       | warn 350 kB |
| Memory churn over 80 form cycles | sub-linear, flat DOM/listener counts | —           |

### Engineering

- **Strict where it counts** — `strict`, `strictTemplates`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`; type-aware ESLint (`recommendedTypeChecked`) so
  `no-floating-promises` and the `no-unsafe-*` family actually run. One pinned compiler
  (TypeScript 6.0.3) at the repo root and in `apps/web`, so `pnpm typecheck` is the same
  compiler CI uses.
- **A typed API boundary that checks its data** — responses pass through `parseDocument()`;
  a payload that breaks the contract throws `ApiContractError` instead of reaching the template.
  A server `400` has its `errors[]` surfaced in the banner, not collapsed into "failed".
- **SSR that behaves like a server** — host allow-list (`ALLOWED_HOSTS`), CSP, `X-Content-Type-Options`,
  `Referrer-Policy`, COOP, `GET /healthz`, `GET /readyz` (503 while draining), `SIGTERM` grace window,
  `x-powered-by` off.
- **Hydration without swallowed clicks** — `provideClientHydration(withEventReplay())`.
- **A stale response cannot win** — `loadDocuments()` takes a monotonic sequence number; only the
  newest may write state.
- **One home per repeated literal** — badge tag, badge colours (`--ft-badge-*`), title limits,
  ports, e2e date; the mock API's restated title limit is pinned against the client's constants
  by `e2e/api-contract.spec.ts`.
- **Enforced gates, not advice** — CI runs `pnpm test:coverage` (thresholds 90/85/90/90;
  actual 96.04 / 91.97 / 95.08 / 95.42), then smoke-tests the **built** SSR server including the
  drain sequence. Branch protection requires both jobs and `enforce_admins` is on.
- **Conventional commits enforced** — commitlint via the husky `commit-msg` hook.

### Documentation as a deliverable

- `docs/architecture.md` — every choice: where it is used, why, and what it costs; rejected
  alternatives included
- `docs/acceptance.md` — evidence matrix: every claim mapped to a command output, a test or a file
- `docs/performance-report.md` — bundle breakdown, paint metrics, hydration timing, memory churn
- `docs/visual-qa.md` — 15 screenshots reviewed (12 scripted + 3 probes), measured contrast
- `docs/code-review.md` — severity-rated self-review, one finding since fixed
- `docs/accessibility-manual-check.md` — the manual screen-reader checklist (still unperformed)

### Quality gates

```
pnpm lint          ESLint 10, flat config, type-aware
pnpm typecheck     tsc --noEmit on app and specs, with the pinned TypeScript 6.0.3
pnpm format:check  Prettier 3
pnpm test:coverage Vitest 5 — 75 tests in 8 files, v8 coverage with thresholds
pnpm e2e           Playwright 1.66 — 33 scenarios across 3 engines, 89 runs (axe on Chromium only)
pnpm build         Angular 22 SSR, budget-checked
```

CI: `quality` (install → lint → format → tests + coverage → build → production SSR smoke) ≈ 30 s,
`e2e` (3 engines) ≈ 2 min. Dependabot opens weekly grouped PRs for the pnpm workspace and the
pinned workflow actions.

---

## Known limitations

Listed honestly — a green CI does not mean "ready for production".

| #   | Limitation                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **The mock API is development only** — no auth, in-memory, no persistence                                                                        |
| 2   | **Nothing deploys the SSR bundle.** It needs `API_BASE_URL` (absolute origin) and `ALLOWED_HOSTS`; an empty allow-list makes every request a 400 |
| 3   | **The custom element is not independently distributable** — it ships inside this bundle and depends on its Angular runtime                       |
| 4   | **`packages/shared-ui` is a workspace skeleton** — wired into the workspace, no components migrated                                              |
| 5   | **macOS WebKit skips links and buttons in the Tab order** unless Full Keyboard Access is enabled; two `test.fixme` document it                   |
| 6   | **Change-detection profiling was not measured** — Angular DevTools cannot be driven from Playwright                                              |
| 7   | **The CSP allows inline scripts** (`script-src 'self' 'unsafe-inline'`) because Angular's SSR bootstrap and event replay emit them               |

---

## What to improve next (when there is time)

**Product / features**

1. **Document detail route** (`/documents/:id`) — the list is a dead end today; a detail view with
   history would make the audit-trail story real.
2. **Sorting and pagination** — the mock API returns everything and the page renders everything;
   both should page once the list is bigger than a screen.
3. **Edit and status transitions** — `Reviewed` / `Pending` are read-only right now; an optimistic
   status toggle would exercise the store's save half far better.
4. **Real empty/error simulation in the mock API** — a `?fail=1` or a tiny admin endpoint would
   make the error states demonstrable without stopping the server.
5. **i18n layer** — every user-facing string is inline English; extracting them would also give
   the title-length messages a single source.

**Architecture / code** 6. **`packages/shared-ui` — pick a direction.** Either migrate `document-badge` and `document-card`
into it (they are the natural first candidates) or delete the skeleton; an empty workspace
member is worse than none. 7. **`rxMethod` + `switchMap` in the store** — deliberately not adopted while the list loads once
per page view; revisit if polling, refresh-on-focus or reactive filters arrive. The sequence
guard already stops stale writes, but it does not cancel the request. 8. **Signal Forms / typed form model** — the reactive form is typed by hand; a schema-driven
form would remove the duplicated validity/messages mapping. 9. **Error telemetry** — failures are surfaced in the UI but never logged anywhere; a real app
wants a reporting hook in `describeFailure()`. 10. **Cancel in-flight loads on destroy** — `takeUntilDestroyed` when `loadDocuments()` is called
from a view that can go away.

**Ops / security** 11. **Deploy the SSR bundle** — container image + `API_BASE_URL` / `ALLOWED_HOSTS`, and point the
existing smoke test at a real environment; today nothing has ever run beyond localhost. 12. **CSP nonce instead of `unsafe-inline`** — the remaining hardening step; needs a per-request
nonce plumbed into Angular's `CSP_NONCE` token. 13. **Compression and rate limiting** — both deliberately left to the deployment layer; add them
when there is a deployment layer. 14. **Real API contract** — the client's `parseDocument()` is the contract today; generating it
from an OpenAPI schema (and testing the mock against it) would make it shared.

**Testing** 15. **Manual screen-reader pass** — the 12 items in `docs/accessibility-manual-check.md` are still
unmarked; automated axe checks only cover a subset. 16. **WebKit Tab-order coverage** — the two `test.fixme` are macOS behaviour; a Linux WebKit run
in CI would let the keyboard tests assert there too. 17. **Change-detection profiling session** — the one number that is still "Not measured". 18. **Visual regression** — `visual-qa/` screenshots are captured by hand; committing a baseline
and diffing would catch layout drift.

---

## Where to look next

| Document                                                                                                                                                | What is in it                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [`docs/architecture.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/architecture.md)                             | Every architectural choice, its cost, and the alternatives rejected |
| [`docs/acceptance.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/acceptance.md)                                 | Evidence matrix: claim → command output, test or file               |
| [`docs/performance-report.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/performance-report.md)                 | Bundle, paint metrics, hydration timing, memory churn               |
| [`docs/visual-qa.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/visual-qa.md)                                   | Screenshot review, measured contrast, one defect fixed              |
| [`docs/code-review.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/code-review.md)                               | Self-review findings and what happened to them                      |
| [`docs/accessibility-manual-check.md`](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/blob/master/docs/accessibility-manual-check.md) | The manual screen-reader checklist                                  |
