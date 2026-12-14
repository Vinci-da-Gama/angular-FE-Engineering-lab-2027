<div align="center">

# 🗂️ FactTrail — Document Review Lab

**An Angular 22 document-review dashboard: server rendered, type safe, accessible, and measured.**

<sub>pnpm monorepo · standalone components · NgRx SignalStore · Reactive Forms · Vitest · Playwright</sub>

</div>

---

## ✨ What this is

A small but complete slice of a legal-document review UI — not a tutorial skeleton: every decision
was measured, tested and written down.

|                          |                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------- |
| 🟢 **What works**        | Browse, search, filter and create documents against a local mock API             |
| 🎯 **What it proves**    | SSR + hydration, a typed API boundary, business/UI state separation, WCAG 2.2 AA |
| 📐 **What was measured** | 320 kB initial bundle · LCP 96 ms · CLS 0 · no memory leak over 80 form cycles   |

---

## 🚀 Quick start

```bash
pnpm install
pnpm mock:api   # terminal 1 → http://localhost:3700
pnpm dev        # terminal 2 → http://localhost:3600/documents
```

Open **http://localhost:3600/documents** 🎉 — for E2E, install the browsers once:
`pnpm exec playwright install chromium firefox webkit`.

Needs Node `^22.22.3 \|\| ^24.15.0 \|\| ^26.0.0`, pnpm `10.33.0` (corepack) and TypeScript `6.0.x`
(Angular 22 accepts only 6.0). The pinned compiler is installed at the repo root as well as in
`apps/web`, so `pnpm exec tsc --version` reports `6.0.3` from either directory. Type-check with
`pnpm typecheck` (app) or `pnpm typecheck:specs` (tests) — a globally installed `tsc` is a
different compiler from the one the build and CI use.

---

## 🧭 Architecture

```
apps/web/src/app/
├── core/api/            🔌 DocumentApiService — the only place that knows a URL
├── features/documents/  🧠 DocumentsStore · 🖼️ DocumentsPage · 🎴 DocumentCard · 📝 DocumentForm
├── elements/            🧩 facttrail-document-badge — browser-only custom element
├── app.routes.ts        🧭 '' → /documents · /documents · ** → NotFound
└── core/api/api.config  🔑 API_BASE_URL injection token (server reads it from env)
```

| Layer          | Rule                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| Presentation   | reads the store through signals; never imports `HttpClient`            |
| Business state | `DocumentsStore` is the only code that calls `patchState`              |
| API boundary   | one service, typed responses, runtime contract checks on every payload |

- **Rendering** — `/documents` and the catch-all are `RenderMode.Server`; hydration uses
  `provideClientHydration(withEventReplay())`, so clicks made before hydration are not lost.
- **Routing** — `/` answers `302` → `/documents`, unknown paths render the app's own 404 page, and
  every route sets its own `<title>`.
- **The element** — `facttrail-document-badge` (open shadow root) is registered in the browser only,
  behind a dynamic `import()`: `@angular/elements` touches `HTMLElement` at module scope and would
  crash SSR.

Why each choice was made, and what it costs: **[`docs/architecture.md`](docs/architecture.md)**.

Repository layout: `apps/web` (the app) · `packages/shared-ui` (workspace skeleton) · `mock-api` ·
`e2e` · `docs` · `scripts` · `.github` (CI + Dependabot).

---

## 📜 Scripts

| Script                                 | What it does                                                   |
| -------------------------------------- | -------------------------------------------------------------- |
| `pnpm dev` 🟢                          | Dev server on **:3600**, proxies `/api` → **:3700**            |
| `pnpm mock:api` 🐣                     | In-memory mock API on **:3700** (`node:http`, no dependencies) |
| `pnpm build` 📦                        | Production build with SSR                                      |
| `pnpm test` 🧪                         | Unit + integration tests (Vitest)                              |
| `pnpm test:coverage` 📈                | Same suite + v8 coverage; thresholds live in `angular.json`    |
| `pnpm e2e` 🎭                          | Playwright — starts the mock API and dev server automatically  |
| `pnpm lint` 🔍                         | ESLint (flat config, type-aware, `@angular-eslint`)            |
| `pnpm typecheck` / `typecheck:specs`   | `tsc --noEmit` over the app / the specs, with the pinned 6.0.3 |
| `pnpm format` / `pnpm format:check` ✨ | Prettier write / verify                                        |
| `pnpm husky:version` 🪝                | Print the installed husky version                              |

> 🪝 Don't run `pnpm exec husky --version`: husky's CLI treats the argument as an install directory
> and silently creates a stray `--version/` folder. `pnpm husky:version` is the safe check.

### Mock API

| Method | Path             | Behaviour                                            |
| ------ | ---------------- | ---------------------------------------------------- |
| `GET`  | `/api/documents` | `200` + 4 seeded documents                           |
| `POST` | `/api/documents` | `201` + generated id, or `400` with per-field errors |

Validation mirrors the client: title 3–120 characters (trimmed minimum, raw maximum), a known
type, an ISO `YYYY-MM-DD` date and a known status. `e2e/api-contract.spec.ts` pins the boundary
in both directions, so the two copies of the rules cannot drift apart.

```bash
curl -s http://localhost:3700/api/documents | jq 'length'   # → 4
```

> ⚠️ The mock API is a **development tool**: in-memory, unauthenticated, no persistence. It must
> never be deployed.

---

## 🧪 Testing

| Suite       | Files                           |  Tests | What it protects                                      |
| ----------- | ------------------------------- | -----: | ----------------------------------------------------- |
| API service | `document-api.service.spec.ts`  |      9 | verbs, URLs, bodies, 400/500/network, contract check  |
| Store       | `documents.store.spec.ts`       |     13 | state transitions, stale loads, split load/save state |
| Form        | `document-form.spec.ts`         |     16 | validation matrix, submit/reset, ARIA wiring          |
| Page states | `documents-page.spec.ts`        |     15 | 4 states, retry, filters, clear, which error shows    |
| Card        | `document-card.spec.ts`         |      3 | text badge, UTC date                                  |
| Element     | `document-badge.spec.ts`        |      8 | registration, shadow root, attribute changes          |
| Integration | `documents.integration.spec.ts` |      9 | API → DOM, loading, retry, submit, double-submit      |
| App shell   | `app.spec.ts`                   |      2 | creates the app, renders the brand                    |
| **Total**   | **8 files**                     | **75** |                                                       |

- **E2E**: 33 scenarios × 3 engines → 89 runs (axe on Chromium only, `grepInvert` skips `@axe`
  elsewhere). Two `test.fixme` are documented platform behaviour: macOS WebKit puts neither links
  nor buttons in the Tab order without Full Keyboard Access.
- **Coverage**: statements 96.0 / branches 92.0 / functions 95.1 / lines 95.4, with thresholds
  (90 / 85 / 90 / 90) in `angular.json` — CI runs the suite through `pnpm test:coverage`, so they
  are enforced, not advisory.
- **Production smoke** (CI, after the build): `/healthz`, `/readyz`, `/documents` with its title,
  the `/` 302, the 404 page, then `SIGTERM` and `/readyz` → `503` before exit.

---

## 📊 Measured performance

Cold load of `/documents` — CPU throttled **4×**, **Fast 4G**, 1440×900, 3 runs, median.

| Metric                          |             Median | 🎯 Budget   |
| ------------------------------- | -----------------: | ----------- |
| First Contentful Paint          |          **96 ms** | —           |
| Largest Contentful Paint        |          **96 ms** | < 2.5 s     |
| Cumulative Layout Shift         |              **0** | < 0.1       |
| Longest long task               |          **59 ms** | < 200 ms    |
| JS heap used                    |         **3.8 MB** | —           |
| Initial bundle (raw / transfer) | **320 kB / 88 kB** | warn 350 kB |

Reproduce: `pnpm mock:api`, `pnpm --dir apps/web exec ng serve --configuration production --port 3600`,
then `node scripts/measure-performance.mjs`. Full evidence — bundle breakdown, hydration timing,
memory churn, and everything marked _Not measured_ — is in
**[`docs/performance-report.md`](docs/performance-report.md)**.

---

## ♿ Accessibility

| Check                                  | Result                                                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| axe-core, WCAG 2.0/2.1/2.2 **AA** tags | 🟢 **0 violations** on 5 states                                                                                   |
| Lowest text contrast                   | 🟢 **5.91 : 1** (needs 4.5)                                                                                       |
| Smallest interactive target            | 🟢 **44 px** (needs 44)                                                                                           |
| Status meaning                         | 🟢 Text, never colour alone                                                                                       |
| Keyboard                               | 🟢 Skip link first, Tab order, Enter to open/submit, focus to first invalid control, focus returns to the trigger |
| Forms                                  | 🟢 `label`/`for`/`id`, `aria-invalid`, `aria-describedby`, `role="alert"`, `novalidate`                           |

Not a claim of full conformance: the manual screen-reader checklist in
[`docs/accessibility-manual-check.md`](docs/accessibility-manual-check.md) is still unperformed.

---

## ⚠️ Known limitations

Listed honestly, because a green CI does not mean "ready for production".

| #   | Limitation                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 🐣 **The mock API is development only** — no auth, in-memory, no persistence. It validates title length, type, date and status like the client does, but it is not a real backend.                           |
| 2   | 🖥️ **Nothing deploys the SSR bundle.** It is smoke-tested in CI, but it still needs `API_BASE_URL` (absolute origin — no dev proxy) and `ALLOWED_HOSTS` (an empty allow-list makes every request a **400**). |
| 3   | 🧩 **The custom element is not independently distributable** — it ships inside this bundle and depends on its Angular runtime.                                                                               |
| 4   | 📦 **`packages/shared-ui` is a workspace skeleton only** — wired into the workspace, no components migrated yet.                                                                                             |
| 5   | ⌨️ **macOS WebKit skips links and buttons in the Tab order** unless Full Keyboard Access is enabled; two `test.fixme` document it.                                                                           |
| 6   | 📈 **Change-detection profiling was not measured** — Angular DevTools cannot be driven from Playwright.                                                                                                      |
| 7   | 🔐 **The CSP allows inline scripts** (`script-src 'self' 'unsafe-inline'`) because Angular's SSR bootstrap and event replay emit them; everything else is locked down. A per-request nonce is the follow-up. |

---

## 🔄 Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `master`.

| Job       | Steps                                                                                                                                          | Typical duration |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------: |
| `quality` | frozen-lockfile install → ESLint → Prettier check → tests **with coverage thresholds** → production build → production SSR smoke (incl. drain) |        **≈30 s** |
| `e2e`     | frozen-lockfile install → three Playwright engines with `--with-deps` → full suite → upload `playwright-report`                                |       **≈2 min** |

Least privilege: `permissions: contents: read`, `persist-credentials: false`, `HUSKY: 0`, no
secrets, no deployment, no `pull_request_target`. Branch protection requires a PR and both checks,
with `enforce_admins` on — the owner cannot push past the gate either (verified with a deliberately
failing test).

---

## 📚 Documentation

| Document                                                                         | Contents                                                                                       |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 🧭 [`docs/architecture.md`](docs/architecture.md)                                | Every architectural choice: where it is used, why, and what it costs                           |
| ✅ [`docs/acceptance.md`](docs/acceptance.md)                                    | Evidence matrix: every claim mapped to a command output, a test or a file                      |
| 📊 [`docs/performance-report.md`](docs/performance-report.md)                    | Bundle breakdown, paint metrics, hydration timing, memory churn                                |
| 🎨 [`docs/visual-qa.md`](docs/visual-qa.md)                                      | 15 screenshots reviewed (12 scripted + 3 probes), measured contrast, 1 defect fixed            |
| 🔎 [`docs/code-review.md`](docs/code-review.md)                                  | Severity-rated findings, one fix, two rejected suggestions                                     |
| ♿ [`docs/accessibility-manual-check.md`](docs/accessibility-manual-check.md)    | The manual screen-reader checklist — still unperformed                                         |
| 📖 [Wiki](https://github.com/Vinci-da-Gama/angular-FE-Engineering-lab-2027/wiki) | Tour of what was built, the highlights, and what to improve next (source: `docs/wiki/Home.md`) |

---

## 🧰 Toolchain

| Layer              | Tool                                                                             |
| ------------------ | -------------------------------------------------------------------------------- |
| Framework          | Angular 22 (standalone, zoneless, OnPush by default)                             |
| State              | `@ngrx/signals` 22 (`signalStore`, `withState` / `withComputed` / `withMethods`) |
| Forms              | Reactive Forms with typed `FormGroup` + custom validator                         |
| SSR                | `@angular/ssr`, `provideClientHydration(withEventReplay())`, `withFetch()`       |
| Unit / integration | Vitest 5 + `provideHttpClientTesting`                                            |
| E2E                | Playwright 1.66 (3 engines) + `@axe-core/playwright`                             |
| Lint / format      | ESLint 10 (flat config, **type-aware**) + Prettier 3, enforced by husky          |
| Commits            | commitlint (`@commitlint/config-conventional`) via the `commit-msg` hook         |
| Types              | TypeScript 6.0 (`strict`, `strictTemplates`, `noUncheckedIndexedAccess`)         |

---

<div align="center">
<sub>Built as an engineering lab: every claim above is backed by a test, a measurement, or a document.</sub>
</div>
