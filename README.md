<div align="center">

# 🗂️ FactTrail — Document Review Lab

**An Angular 22 document-review dashboard: server rendered, type safe, accessible, and measured.**

<sub>pnpm monorepo · standalone components · NgRx SignalStore · Reactive Forms · Vitest · Playwright</sub>

</div>

---

## ✨ What this is

A small but complete slice of a legal-document review UI. It is not a tutorial skeleton — every
decision in it was measured, tested, and written down.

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

Open **http://localhost:3600/documents** 🎉

<details>
<summary>First-time E2E setup — install the browser binaries</summary>

```bash
pnpm exec playwright install chromium firefox webkit
```

</details>

### Prerequisites

| Tool       | Required                                  | Notes                                                     |
| ---------- | ----------------------------------------- | --------------------------------------------------------- |
| Node.js    | `^22.22.3` \|\| `^24.15.0` \|\| `^26.0.0` | Angular 22 dropped Node 20                                |
| pnpm       | `10.33.0`                                 | pinned by `packageManager` — `corepack enable` handles it |
| TypeScript | `>=6.0 <6.1`                              | Angular 22 only accepts TypeScript 6.0.x                  |

> ⚠️ Run `pnpm exec tsc` (or `npx tsc`), never a global `tsc` — a global TypeScript 7 will not
> type-check this project.

---

## 🧭 Architecture

```mermaid
flowchart LR
    subgraph UI["🖼️ Presentation"]
        P["DocumentsPage<br/><i>signals · computed</i>"]
        C["DocumentCard<br/><i>input.required, no store</i>"]
        F["DocumentForm<br/><i>Reactive Forms</i>"]
    end

    subgraph STATE["🧠 Business state"]
        S["DocumentsStore<br/><i>NgRx SignalStore</i>"]
    end

    subgraph CORE["🔌 API boundary"]
        A["DocumentApiService<br/><i>HttpClient</i>"]
    end

    P -->|"reads"| S
    P --> C
    P --> F
    F -->|"addDocument()"| S
    S -->|"getDocuments / createDocument"| A
    A --> URL["/api/documents<br/><i>API_BASE_URL token</i>"]
    URL --> PROXY["ng serve proxy"]
    PROXY --> MOCK["🐣 Mock API :3700"]
```

**The rule:** UI state lives in the component, business state lives in the store, and _only_ the
service knows a URL exists. Components never import `HttpClient`, and only the store touches
`patchState`.

**Routes:** `/` redirects to `/documents`; anything else renders the app's own 404 page. Each
route sets its own `<title>`.

**The API boundary checks its data.** `http.get<LegalDocument[]>()` is only a compile-time
promise, so every response passes through `parseDocument` / `parseDocumentList`
(`document.model.ts`) and a shape that breaks the contract raises `ApiContractError` instead of
reaching the template. A 400 from the server has its `errors[]` surfaced in the banner rather
than collapsed into a blanket "failed".

### Who owns which state?

| State                                 | Owner                        | Why                                                    |
| ------------------------------------- | ---------------------------- | ------------------------------------------------------ |
| `documents`, `loading`, `error`       | 🧠 `DocumentsStore`          | Shared, survives the component, is the source of truth |
| `query`, `selectedType`, `isFormOpen` | 🖼️ `DocumentsPage` signals   | Pure UI, disposable with the view                      |
| `filteredDocuments`                   | 🖼️ `computed`                | Derived — never stored, never out of sync              |
| `form` value / validity / touched     | 📝 `DocumentForm`            | Local to the form                                      |
| `dateValue` (UTC)                     | 🖼️ `DocumentCard` `computed` | Presentation concern                                   |

### Repository layout

```
angular-FE-Engineering-lab-2027/
├── apps/web/                    🖼️ the Angular 22 application (SSR)
├── packages/shared-ui/          📦 @fe-lab/shared-ui — workspace skeleton, no components yet
├── mock-api/server.mjs          🐣 in-memory mock API on :3700 (node:http, no deps)
├── e2e/                         🎭 9 Playwright spec files
├── docs/                        📚 architecture, acceptance, performance, QA, a11y, review
├── scripts/                     🛠️ performance + screenshot measurement (no deps)
├── .github/workflows/ci.yml     🔄 quality + e2e jobs
├── .github/dependabot.yml       🤖 weekly grouped updates (pnpm + actions)
├── playwright.config.ts         🎭 3 browser projects
├── pnpm-workspace.yaml          🧩 apps/* + packages/*
├── .nvmrc                       🟢 Node 26, matching CI
└── LICENSE                      ⚖️ MIT
```

### Layers at a glance

```
apps/web/src/app/
├── core/api/          🔌 DocumentApiService — URLs and types only, errors propagate
├── app.routes.ts      🧭 '' → /documents redirect, documents, ** → NotFound
├── features/documents/
│   ├── document.model.ts      📦 DOCUMENT_TYPES / STATUSES const arrays → derived types
│   ├── documents.store.ts     🧠 SignalStore: state, computed, async methods
│   ├── documents-page.*       🖼️ Page: toolbar, 4 exclusive states, form mount
│   ├── document-card.*        🎴 Presentational card, Shadow-free, text badge
│   ├── document-form.*        📝 Typed reactive form, accessible errors
│   └── testing/               🧪 Shared fixtures (fixed dates, factory function)
└── elements/          🧩 facttrail-document-badge custom element (browser only)
```

---

## 🖥️ Rendering: SSR, hydration, and what stays client-side

| Route           | Mode                       | Why                                                                               |
| --------------- | -------------------------- | --------------------------------------------------------------------------------- |
| `/`             | 🟢 redirect → `/documents` | `302` from the server; one canonical list URL                                     |
| `/documents`    | 🟢 `RenderMode.Server`     | The card list is in the first HTML response                                       |
| everything else | 🟢 `RenderMode.Server`     | Renders the app's own 404 page — a `**` Prerender entry produced no routes at all |

```mermaid
sequenceDiagram
    autonumber
    participant B as 🌐 Browser
    participant D as 🖥️ Dev server (Node)
    participant A as 🐣 Mock API

    B->>D: GET /documents
    D->>A: GET /api/documents
    A-->>D: 4 documents
    D-->>B: HTML already containing the 4 cards + TransferState
    Note over B: First paint = server HTML (LCP 96 ms)
    B->>B: Hydration reuses that DOM
    Note over B: No second /api/documents request<br/>(transfer cache hit)
    B->>B: 🔍 search · filter · 📝 form · ⌨️ focus
```

**Server rendered** 🟢 — the page shell, the toolbar, the document cards, status badges, UTC dates.

**Client only** 🔵 — search and filter events, opening and submitting the form, moving focus to the
first invalid control, and registering the custom element.

> ℹ️ SSR only works here because the dev server proxies the relative `/api/documents` call to the
> mock API. A production `node dist/web/server/server.mjs` has no such proxy — it needs an absolute
> API URL or a server-side proxy. That limitation is deliberate and documented, not hidden.

---

## 🎛️ The four UI states are mutually exclusive

```mermaid
stateDiagram-v2
    [*] --> Loading: DocumentsPage created
    Loading --> List: documents.length > 0
    Loading --> EmptyNoDocs: 0 documents, no error
    Loading --> LoadError: request failed
    LoadError --> Loading: 🔁 Retry
    List --> NoMatch: filters match nothing
    NoMatch --> List: 🧹 Clear filters
    List --> List: ➕ add document
```

Two subtle rules worth knowing:

- **The skeleton only appears when there is nothing on screen yet** (`loading && total === 0`).
  Otherwise adding a document would replace the list with skeletons and flicker.
- **The page error banner is suppressed while the form is open**, because the form already
  announces the error in its own `role="alert"`.

---

## 🧩 The Angular Element

`facttrail-document-badge` is a real custom element with an **open shadow root**, registered in the
browser only.

```mermaid
flowchart TD
    INIT["provideAppInitializer"] --> Q{"isPlatformBrowser?"}
    Q -->|"no (SSR)"| NOTHING["🛑 do nothing"]
    Q -->|"yes"| CHK{"customElements.get(tag)?"}
    CHK -->|"already defined"| SKIP["return false"]
    CHK -->|"not defined"| IMP["await import('@angular/elements')"]
    IMP --> CHK2{"defined meanwhile?"}
    CHK2 -->|"yes"| SKIP
    CHK2 -->|"no"| DEF["customElements.define()"]
```

Why the dynamic `import()`: `@angular/elements` executes `class NgElement extends HTMLElement` at
module scope, which **crashes Node during SSR** (`HTMLElement is not defined`). It must never be
statically imported.

> 🧠 The element is _not_ used in page templates. Angular does not server-render shadow-DOM content,
> so a card badge made from it would lose its status text with JavaScript disabled. The cards keep a
> plain, styled `<span>` instead. (Measured consequence: the element ships as a **4.79 kB lazy
> chunk**, never in the initial bundle.)

---

## 📜 Scripts

| Script                                 | What it does                                                   |
| -------------------------------------- | -------------------------------------------------------------- |
| `pnpm dev` 🟢                          | Dev server on **:3600**, proxies `/api` → **:3700**            |
| `pnpm mock:api` 🐣                     | In-memory mock API on **:3700** (`node:http`, no dependencies) |
| `pnpm build` 📦                        | Production build with SSR                                      |
| `pnpm test` 🧪                         | Unit + integration tests (Vitest)                              |
| `pnpm e2e` 🎭                          | Playwright — starts the mock API and dev server automatically  |
| `pnpm lint` 🔍                         | ESLint (flat config, `@angular-eslint`)                        |
| `pnpm format` / `pnpm format:check` ✨ | Prettier write / verify                                        |
| `pnpm husky:version` 🪝                | Print the installed husky version                              |

> 🪝 Don't run `pnpm exec husky --version`. Husky's CLI treats its argument as an install
> directory, so it silently creates a stray `--version/` folder instead of printing anything.
> It is git-ignored now, but `pnpm husky:version` is the safe way to check the version.

### Mock API

| Method | Path             | Behaviour                                            |
| ------ | ---------------- | ---------------------------------------------------- |
| `GET`  | `/api/documents` | `200` + 4 seeded documents                           |
| `POST` | `/api/documents` | `201` + generated id, or `400` with per-field errors |

```bash
curl -s http://localhost:3700/api/documents | jq 'length'   # → 4
```

> ⚠️ The mock API is a **development tool**: in-memory, unauthenticated, no persistence. It must
> never be deployed.

---

## 🧪 Testing

```mermaid
flowchart TD
    E2E["🎭 27 E2E scenarios<br/>Chromium · Firefox · WebKit<br/><i>happy paths, a11y, keyboard, SSR, routing</i>"]
    INT["🔗 9 integration tests<br/><i>real store + real service, only HTTP faked</i>"]
    UNIT["⚡ 56 unit tests<br/><i>components, store, service, validators</i>"]
    E2E --- INT --- UNIT
```

| Suite       | Files                           |  Tests | What it protects                                     |
| ----------- | ------------------------------- | -----: | ---------------------------------------------------- |
| API service | `document-api.service.spec.ts`  |      9 | verbs, URLs, bodies, 400/500/network, contract check |
| Store       | `documents.store.spec.ts`       |     11 | state transitions, stale loads, error details        |
| Form        | `document-form.spec.ts`         |     16 | validation matrix, submit/reset, ARIA wiring         |
| Page states | `documents-page.spec.ts`        |     13 | 4 states, retry, filters, clear                      |
| Card        | `document-card.spec.ts`         |      3 | text badge, UTC date                                 |
| Element     | `document-badge.spec.ts`        |      8 | registration, shadow root, attribute changes         |
| Integration | `documents.integration.spec.ts` |      9 | API → DOM, loading, retry, submit, double-submit     |
| App shell   | `app.spec.ts`                   |      2 | renders the brand                                    |
| **Total**   | **8 files**                     | **71** |                                                      |

**Deliberate duplication rules** — so the pyramid does not collapse into one flat blob:

| Concern                 | Where it is tested | Not tested in E2E                  |
| ----------------------- | ------------------ | ---------------------------------- |
| Every validation branch | Unit               | —                                  |
| All four UI states      | Unit + integration | —                                  |
| Filter combinations     | Unit + integration | only "can search / filter / clear" |
| Real browser behaviour  | —                  | E2E only                           |

```bash
pnpm test --watch=false   # non-watch, for CI
pnpm e2e                  # 24 scenarios × 3 engines, axe on Chromium only → 62 runs
```

> 🎭 axe runs on **Chromium only** — it inspects the DOM and computed styles, so repeating the scan
> in three engines costs time and adds nothing. Firefox and WebKit skip `@axe`-tagged tests via
> `grepInvert`.
>
> 📝 Exactly **one** `test.fixme` exists: macOS WebKit does not put buttons in the Tab order unless
> Full Keyboard Access is enabled. It is documented in the test, not silently skipped.

---

## 📊 Measured performance

Cold load of `/documents` — CPU throttled **4×**, **Fast 4G**, 1440×900, 3 runs, median.

| Metric                           |             Median | 🎯 Budget                   |
| -------------------------------- | -----------------: | --------------------------- |
| First Contentful Paint           |          **96 ms** | —                           |
| Largest Contentful Paint         |          **96 ms** | < 2.5 s                     |
| Cumulative Layout Shift          |              **0** | < 0.1                       |
| Longest long task                |          **59 ms** | < 200 ms                    |
| JS heap used                     |         **3.8 MB** | —                           |
| Initial bundle (raw / transfer)  | **320 kB / 88 kB** | warn 350 kB                 |
| `facttrail-document-badge` chunk |   **4.79 kB lazy** | never in the initial bundle |

Reproduce it yourself:

```bash
pnpm mock:api
pnpm --dir apps/web exec ng serve --configuration production --port 3600
node scripts/measure-performance.mjs
```

> 📌 Full evidence, including the memory-churn experiment (20 / 40 / 80 form cycles → sub-linear
> heap growth, flat DOM and listener counts) is in **[`docs/performance-report.md`](docs/performance-report.md)**.
> Anything not measured is marked _Not measured_ there — no invented numbers.

---

## ♿ Accessibility

| Check                                  | Result                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| axe-core, WCAG 2.0/2.1/2.2 **AA** tags | 🟢 **0 violations** on 5 states                                                                  |
| Lowest text contrast                   | 🟢 **5.91 : 1** (needs 4.5)                                                                      |
| Smallest interactive target            | 🟢 **44 px** (needs 44)                                                                          |
| Status meaning                         | 🟢 Text, never colour alone                                                                      |
| Keyboard                               | 🟢 Tab order, Enter to open/submit, focus to first invalid control, focus returns to the trigger |
| Forms                                  | 🟢 `label`/`for`/`id`, `aria-invalid`, `aria-describedby`, `role="alert"`, `novalidate`          |

---

## 🩺 Design decisions, written down

| Decision                                           | Why                                                                                                                                                                                                                                                         | Record                                          |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `/documents` is **server rendered**                | Cards in the first HTML response; measured LCP 96 ms, 0 hydration errors, 0 repeat API calls                                                                                                                                                                | Section **🖥️ Rendering** above                  |
| Dates are formatted in **UTC**                     | `DatePipe` parses `2026-12-14` as _local_ midnight, which shifts a day when formatted in UTC — we build the `Date` in UTC explicitly                                                                                                                        | `document-card.ts`                              |
| **One** `loading` flag                             | Simplest thing that works; a known limitation, recorded as Major M1 in the review                                                                                                                                                                           | [`docs/code-review.md`](docs/code-review.md)    |
| `firstValueFrom`, not `rxMethod`                   | `addDocument()` must return success/failure to the form; simpler to test. Cost: no automatic request cancellation. A `rxMethod` + `switchMap` variant was evaluated and not adopted — the list loads only once per page view, so cancellation never applies | `documents.store.ts` · `docs/architecture.md`   |
| Cards use a `<span>` badge, not the custom element | SSR does not render shadow-DOM content → status text would vanish without JS                                                                                                                                                                                | [`docs/code-review.md`](docs/code-review.md) R1 |
| CSS Grid with explicit breakpoints                 | `auto-fill` cannot guarantee the required 3 / 2 / 1 columns; `minmax(0, 1fr)` prevents long titles widening a track                                                                                                                                         | `documents-page.scss`                           |

---

## 📚 Documentation

| Document                                                      | Contents                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 🧭 [`docs/architecture.md`](docs/architecture.md)             | Every architectural choice: where it is used, why, and what it costs                  |
| ✅ [`docs/acceptance.md`](docs/acceptance.md)                 | Evidence matrix: every claim mapped to a command output, a test or a file             |
| 📊 [`docs/performance-report.md`](docs/performance-report.md) | Bundle breakdown, paint metrics, hydration timing, memory churn                       |
| 🎨 [`docs/visual-qa.md`](docs/visual-qa.md)                   | 12 screenshots reviewed, measured contrast, 1 defect fixed, false positives dismissed |
| 🔎 [`docs/code-review.md`](docs/code-review.md)               | Severity-rated findings, one fix, two rejected suggestions                            |
| 🛠️ `scripts/`                                                 | `measure-performance.mjs`, `capture-visual-qa.mjs` — no extra dependencies            |

---

## ⚠️ Known limitations

Listed honestly, because a green CI does not mean "ready for production".

| #   | Limitation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 🐣 **The mock API is development only** — no authentication, no per-request authorisation, in-memory storage, and it does not enforce the 120-character title limit the client enforces.                                                                                                                                                                                                                                                                                                     |
| 2   | 🖥️ **E2E runs against the dev server.** The production SSR bundle (`node dist/web/server/server.mjs`) is smoke-tested in CI — `/healthz`, `/documents`, the `/` redirect and the 404 page — but nothing deploys it. It still needs two env vars to be useful: `API_BASE_URL` (an absolute origin, because there is no dev-server proxy) and `ALLOWED_HOSTS` (the host allow-list; `angular.json` allow-lists only `localhost`/`127.0.0.1`, and an empty list makes every request a **400**). |
| 3   | 🧩 **The custom element is not independently distributable.** It ships inside this app's bundle and depends on its Angular runtime; a standalone build is out of scope.                                                                                                                                                                                                                                                                                                                      |
| 4   | 📦 **`packages/shared-ui` is a workspace skeleton only** — the package is wired into the workspace but no components have been migrated into it.                                                                                                                                                                                                                                                                                                                                             |
| 5   | ⌨️ **macOS WebKit does not Tab to buttons** unless Full Keyboard Access is enabled. One `test.fixme` documents it; Chromium and Firefox assert the full Tab order.                                                                                                                                                                                                                                                                                                                           |
| 6   | 📈 **Change-detection profiling was not measured.** Angular DevTools cannot be driven from Playwright and no manual session was recorded.                                                                                                                                                                                                                                                                                                                                                    |
| 7   | 🧠 **`loading` / `error` are shared between loading and saving** (finding M1 in the code review) — deliberately deferred; the UI compensates with display rules.                                                                                                                                                                                                                                                                                                                             |
| 8   | 🔐 **The server's CSP allows inline scripts** (`script-src 'self' 'unsafe-inline'`) because Angular's SSR bootstrap and event replay emit them. Everything else is locked down (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`). A per-request nonce is the stricter follow-up.                                                                                                                                                                                         |

---

## 🔄 Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `master`.

```mermaid
flowchart LR
    PR["🔀 Pull request"] --> Q["quality<br/>≈30 s"]
    PR --> E["e2e<br/>≈2 min"]
    Q --> G{"branch protection"}
    E --> G
    G -->|all green| M["✅ merge allowed"]
    G -->|any red| B["⛔ merge blocked"]
```

| Job       | Steps                                                                                                                  | Typical duration |
| --------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------: |
| `quality` | frozen-lockfile install → ESLint → Prettier check → unit + integration tests → production build → production SSR smoke |        **≈30 s** |
| `e2e`     | frozen-lockfile install → three Playwright engines with `--with-deps` → full suite → upload `playwright-report`        |       **≈2 min** |

Least privilege by design: `permissions: contents: read`, `persist-credentials: false`, `HUSKY: 0`,
no secrets, no deployment, no `pull_request_target`. Concurrency cancels superseded runs on pull
requests only, so `master` keeps a complete history.

**Branch protection on `master`** requires a pull request and both checks before merging, and
`enforce_admins` is on — the owner cannot push past the gate either. The gate was verified by
pushing a deliberately failing test: `quality` went red and the PR became unmergeable.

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
| Types              | TypeScript 6.0 (`strict`, `strictTemplates`, `noUncheckedIndexedAccess`)         |

---

<div align="center">
<sub>Built as an engineering lab: every claim above is backed by a test, a measurement, or a document.</sub>
</div>
