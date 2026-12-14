# Architecture

Every entry below answers three questions: **where it is used**, **why it was chosen**, and **what
it costs**. Choices that turned out badly are recorded too, with the evidence.

---

## Angular Signals

**Where** — local UI state inside `DocumentsPage`:
`query` (`documents-page.ts:26`), `selectedType` (`:27`), `isFormOpen` (`:28`), and the derived
`filteredDocuments` (`:37`, a `computed`). Also `DocumentCard.dateValue` (`document-card.ts:23`)
and `DocumentForm.submitted` (`document-form.ts:70`).

**Why** — a state change drives the view directly; derived values are cached and recomputed only
when their inputs change. No `subscribe`, no `unsubscribe`, no `AsyncPipe` for the synchronous
case, so there is nothing to leak.

**Trade-off** — signals suit _synchronous_ state. Async work with cancellation, de-duplication and
retry is still RxJS territory, which is why `HttpClient` observables were not rewritten as signals.
The project deliberately does not convert everything.

---

## NgRx SignalStore (`DocumentsStore`)

**Where** — `documents.store.ts`. Root-provided. Holds `documents`, `loading`, `error`, exposes
`loadDocuments()` and `addDocument()`, plus `documentCount` as a `computed`.

**Why** — state and the only operations allowed to change it live in one place. Components call
methods; they never write state. This is enforced, not just documented:
`grep -rn "patchState" apps/web/src --include=*.ts | grep -v documents.store` returns nothing.

**Trade-off**

- Adds a concept compared to a plain service.
- `loadDocuments` / `addDocument` use `async/await` + `firstValueFrom` instead of `rxMethod`:
  simpler, easier to test, and lets `addDocument()` return `boolean` so the form knows whether to
  close. The cost is **no automatic cancellation** — two overlapping loads still both complete.
  What is guarded is the write: `loadDocuments` takes a monotonic sequence number and only the
  newest one may `patchState`, so a slow, superseded response is discarded instead of overwriting
  fresher data (unit-tested: "ignores a stale load response").
- ℹ️ **A reactive-method alternative was evaluated and deliberately not adopted.** It replaces
  both calls with `rxMethod` + `switchMap` from `@ngrx/signals/rxjs-interop` (no extra dependency)
  and cancels a superseded load, so a late response is discarded instead of overwriting newer data.
  It was not adopted because `/documents` loads the list exactly once per page view: with no second
  load to cancel, `switchMap` never changes behaviour and the indirection buys nothing. It would also
  be the wrong tool for `addDocument`, where cancelling an in-flight write would lose the save.
  Revisit it only if the page starts re-loading concurrently (polling, repeated refresh, reactive
  filters).
- ✅ **The list half and the save half are separate** (`loadingList` / `listError` and
  `saving` / `saveError`), which was finding **M1** in [`code-review.md`](code-review.md). The page
  reads only the list fields, the form only the save fields, so the two UI compensations this
  used to need are gone: `isLoadingEmpty` no longer has to mean "loading and not saving" (a save
  never sets `loadingList`), and `showPageError` no longer suppresses itself while the form is
  open — a list error is about the list. Cost: two fields instead of one, and four spec files to
  update. Rejected alternative: a discriminated `status: 'idle' | 'loading' | 'error'` per
  operation, which buys exhaustive switches the UI never needed.

---

## Reactive Forms

**Where** — `DocumentForm` (`document-form.ts`), the create-document form.

**Why** — a typed `FormGroup` declares the shape once, the validation rules sit next to the
controls (`required`, `maxLength(120)`, and a custom `trimmedMinLength(3)` that returns the same
error shape as the built-in `minlength`), and validity can be asserted in a unit test without a
browser. 16 unit tests cover the matrix.

**Trade-off** — more boilerplate than template-driven forms, in exchange for explicit control and
testability. Form state stays inside the component and never enters the store; only data that has
already passed validation is handed to `addDocument()`.

---

## Dates are formatted in UTC

**Where** — `document-card.ts` builds the `Date` with `Date.UTC(...)` and renders it through
`dateValue() | date: 'mediumDate' : 'UTC'`.

**Why** — `DatePipe` parses a bare `2026-12-14` as _local_ midnight, so formatting in UTC shifts the
day for anyone east of Greenwich. A card must show the date the API sent, on the server and in the
browser alike; a `2026-11-02` document is 2 November everywhere.

**Trade-off** — none worth naming: the field is a calendar date, not an instant, so there is no
time zone to preserve.

---

## SSR and hydration — **Plan A**

**Where** — `app.routes.server.ts` sets both `/documents` and the catch-all to `RenderMode.Server`.
`app.config.ts` has `provideClientHydration(withEventReplay())` and `provideHttpClient(withFetch())`.

**Event replay** — without `withEventReplay()` a click that lands before hydration finishes is
lost silently; the feature is opt-in in Angular 22 (`provideClientHydration()` alone does not
enable it). `e2e/helpers.ts` still waits for the custom element before driving the page, because
typing into a server-rendered input before hydration is a different race that replay does not fix.

**Why** — the server fetches the list, renders the cards into the HTML, and the browser hydrates
that markup instead of rebuilding it. The server response is placed in `TransferState`, so the
browser does not fetch `/api/documents` a second time.

**Measured, not assumed** (see [`performance-report.md`](performance-report.md)):

- `curl -s http://localhost:3600/documents | grep -c '<article'` → **4** (the seeded documents).
- With JavaScript disabled, the card list is still present (`e2e/ssr.spec.ts`).
- No `NG05xx` hydration errors; no duplicated `/api/documents` request after hydration.

**Why not Plan B** — the earlier `RenderMode.Client` existed only to dodge a prerender timeout, and
that timeout was a _prerender_ problem: the build tried to render `/documents` while the mock API
was not running. `RenderMode.Server` renders per request instead of at build time, so the timeout
cannot occur, and the SSR benefit is kept.

**Trade-off** — the server must be able to reach the API. Here it works because the dev server
proxies the relative `/api/documents` to port 3700; a production `node dist/.../server.mjs` has no
such proxy, so it reads `API_BASE_URL` (an absolute origin) from the environment through the
`API_BASE_URL` injection token (`core/api/api.config.ts`).

**Host allow-list** — `angular.json` → `security.allowedHosts` is baked into the SSR manifest, and
an **empty** list does not mean "allow anything": `isHostAllowed()` in `@angular/platform-server`
returns `false` for an empty set, so every production request answered `400 Header "host" is not
allowed`. It now allow-lists `localhost` and `127.0.0.1` for local smoke runs, and `server.ts`
appends `ALLOWED_HOSTS` (comma separated) for a real deployment. Turning the check off entirely
would re-open the SSR host-poisoning hole the option exists to close. For a document-review screen that will
require authentication, the SEO gain is close to zero and the real reasons for SSR are first paint
and social previews — plus the cost of forwarding user credentials on the server. This project has
no authentication, so that part is out of scope and unhandled.

---

## Client-only interaction

**Where** — search input and type filter events, opening/closing the form, submitting it, and moving
focus to the first invalid control (`document-form.ts`, `focusFirstInvalid`).

**Why** — these are user-event driven; nothing needs re-rendering per request. The form is closed
by default, so it is absent from the server output and cannot cause a hydration mismatch.

**Trade-off** — the SSR'd list is not searchable until hydration finishes. In practice the gap is
the time to fetch and execute the JS bundle.

---

## Web Components (Angular Elements)

**Where** — `elements/document-badge.ts` (the component) and
`elements/register-document-badge.ts` (the registration function), tag
`facttrail-document-badge`. Registered from `app.config.ts:25-26` behind `isPlatformBrowser`.

**Why** — it demonstrates turning an Angular component into a native custom element driven by
attributes, with **no Angular knowledge required by the consumer**.

**Trade-off — the honest version:**

1. **It is not independently distributable.** The element ships inside this application's bundle
   and depends on the app's Angular runtime. A standalone distributable would need its own build;
   that is out of scope.
2. **Its content is not server rendered.** Angular does not server-render shadow-DOM content, so the
   status text would be invisible before JavaScript loads, and for no-JS clients and some crawlers.
   This is exactly why the cards use a plain styled `<span>` badge instead — see
   [`code-review.md`](code-review.md), rejected suggestion **R1**.
3. **It must be dynamically imported.** `@angular/elements` executes
   `class NgElement extends HTMLElement` at module scope and crashes Node during SSR
   (`HTMLElement is not defined`). A dynamic `import()` inside the browser-only path is mandatory;
   the registration function checks `customElements.get()` before _and_ after the import because
   defining the same tag twice throws `NotSupportedError`.
4. Payload: it lands in its own **4.79 kB lazy chunk**, never in the initial bundle — verified in the
   build output.

---

## Shadow DOM

**Where** — the badge element, `encapsulation: ViewEncapsulation.ShadowDom`.

**Why** — global styles cannot leak in and the badge's styles cannot leak out. Theming is exposed
deliberately through CSS custom properties (`var(--ft-badge-reviewed-bg, #dcfce7)` — the same
`--ft-badge-*` tokens `styles.scss` declares, so a page-level theme reaches inside the shadow root) and
`part="badge"` for `::part()`.

**Trade-off** — global styles and accessibility tooling need extra care with shadow boundaries, and
the server does not render the shadow content at all. `createCustomElement` does **not** create the
shadow root; the encapsulation mode does. The resulting root is `open`, so `element.shadowRoot` is
readable (the tests rely on this).

---

## CSS Grid vs Flexbox

**Grid — two-dimensional:**

- The card list: `grid-template-columns: minmax(0, 1fr)` at mobile, `repeat(2, minmax(0, 1fr))` from
  600 px, `repeat(3, minmax(0, 1fr))` from 1024 px (`documents-page.scss`).
- The form: one column on phones, two columns from 600 px (`document-form.scss`).

`minmax(0, 1fr)` rather than a bare `1fr` because a bare `1fr` has an automatic minimum size equal
to the content's min-content width — a long unbroken title would widen the track and cause
horizontal overflow. Measured with a 120-character title at 390/768/1440 px: no overflow
([`visual-qa.md`](visual-qa.md)).

Explicit breakpoints rather than `repeat(auto-fill, minmax(280px, 1fr))` because `auto-fill` cannot
guarantee the required 3 / 2 / 1 columns.

**Flexbox — one-dimensional:**

- Page header (`app.scss`), the toolbar with `flex-wrap: wrap`, the card header (title + badge,
  badge wraps below when space runs out), and the form's action row.

**Rule of thumb** — two axes → Grid; one axis, alignment or distribution → Flexbox.

---

## Test strategy

| Level              | What it proves                                                                                                            | Evidence                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Unit (66)          | Logic: validators, store transitions, component state, card rendering, element registration                               | 6 spec files                    |
| Integration (9)    | Real `DocumentsStore` + real `DocumentApiService`, only HTTP faked with `HttpTestingController`, real components rendered | `documents.integration.spec.ts` |
| E2E (27 scenarios) | Real browser: main flows, routing, responsive breakpoints, cross-browser, keyboard, axe                                   | 9 spec files × 3 engines        |

The duplication rule is enforced socially, not mechanically: the validation matrix and the four UI
states are tested only at unit/integration level; E2E asserts only "the happy path works" and "an
empty submit shows errors". This keeps E2E from becoming slow and brittle.

E2E runs on **Chromium, Firefox and WebKit**; axe runs on **Chromium only** (`@axe` tag +
`grepInvert`) because it inspects DOM and computed styles and repeating it three times adds cost
without value.

---

## Accessibility

Semantic HTML (`header`, `main`, `ul`/`li`/`article`, `dl`/`dt`/`dd`), `label`/`for`/`id`
association, `aria-invalid` + `aria-describedby` on invalid controls, `role="alert"` for errors,
`role="status"` for the results counter and loading text, visible `:focus-visible` outlines, ≥44 px
targets, and contrast ≥ 5.91:1 on every token pair.

**Skip link** — `app.html` opens with `<a class="skip-link" href="#main-content">`, off-screen until
it takes focus (`:focus`, not `:focus-visible`), and `main` carries `tabindex="-1"` so the link can
actually move focus there. `e2e/keyboard.spec.ts` asserts it is the first tab stop and that Enter
lands focus on `#main-content`.

**Honest status** — automated axe checks pass with **0 violations** under the WCAG 2.2 AA rule set,
plus keyboard tests and a manual checklist. That is **not** a claim of full WCAG conformance:
automation catches only a subset, and the 12 manual screen-reader items in
[`accessibility-manual-check.md`](accessibility-manual-check.md) are still marked _Not performed_.

---

## Routing — **Plan A**

**Where** — `app.routes.ts`: `''` → `redirectTo: 'documents'`, `documents` (lazy, titled),
`**` → `NotFound`.

**Why** — before this, `/` and every unknown path were answered by the bare server with
`Cannot GET /`: the router had no matching route, so the outlet rendered nothing. A portfolio-grade
app cannot greet a visitor with a Node 404 page, and `/documents` is not a URL anyone types first.

**Redirect, not a second page** — `/` is a 302 from the SSR server (verified: `curl -sI /` →
`302 Location: /documents`), so there is one canonical list URL and no duplicate content.

**Titles** — each route declares `title`, so the `<title>` is `Document Review — FactTrail`
instead of the CLI default `Web`; `index.html` carries the same title plus a meta description for
the pre-hydration HTML.

**Trade-off** — a server-rendered 404 page returns HTTP 200 (Angular renders the component);
only `/` is a real redirect status.

---

## Type safety — **Plan A**

**Where** — `apps/web/tsconfig.json`: `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, and `angularCompilerOptions.strictTemplates`. `eslint.config.js`
extends `tseslint.configs.recommendedTypeChecked` with `parserOptions.projectService`.

**Why** — the README claimed "strict" while the config had no `strict` and no `strictTemplates`,
so template type errors were invisible to `pnpm build` (a probe confirmed `ngc` reports
`TS2339` for a bad template binding only with `strictTemplates` on). The four compiler flags cost
two spec-level guards (`result[0]` and a `posts[0]` under `noUncheckedIndexedAccess`). The
type-aware ESLint rules did find real app code: `AbstractControl.value` is `any`, so the trimmed
length validator now narrows `unknown` to `string` instead of `String(value)`, and
`inject(ElementRef<HTMLElement>)` became `inject<ElementRef<HTMLElement>>(ElementRef)`.

**Type-aware lint is the other half** — `recommendedTypeChecked` is what brings
`no-floating-promises`, `no-misused-promises` and the `no-unsafe-*` family in; the non-type-aware
preset cannot see them. Spec files switch off the `no-unsafe-*` family only because
`ComponentFixture.nativeElement` is `any` by Angular's own typing; every rule stays on for app
code.

**One compiler everywhere** — the pinned TypeScript is a root devDependency as well as an
`apps/web` one, so `pnpm exec tsc` resolves 6.0.3 from either directory; before that, the root
command fell through to whatever global `tsc` was on PATH (7.0.2 on the machine this was written
on — it did type-check the project, but it was a different compiler from the one CI uses).
`pnpm typecheck` / `pnpm typecheck:specs` wrap the two `tsconfig`s with `--noEmit` so there is one
obvious command (~1 s each).

**Runtime boundary** — `parseDocument` / `parseDocumentList` in `document.model.ts` validate what
`http.get<LegalDocument[]>()` only promised at compile time; a bad shape throws
`ApiContractError`. The store turns a `400` into the server's own `errors[]` text, and a `status: 0`
into "the server could not be reached".

**Trade-off** — `noUncheckedIndexedAccess` makes `arr[0]` possibly-undefined everywhere; tests
that index into results need a guard. Two lines, once.

---

## Production server hardening

**Where** — `apps/web/src/server.ts`.

| Concern          | What it does                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host allow-list  | `ALLOWED_HOSTS` (comma separated) is merged with the manifest list from `angular.json`                                                                                        |
| Security headers | CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`), `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`    |
| Liveness         | `GET /healthz` → `200 {"status":"ok"}` — no Angular render, no API call                                                                                                       |
| Readiness        | `GET /readyz` → `200 {"status":"ready"}`, or `503 {"status":"draining"}` once shutdown started                                                                                |
| Shutdown         | `SIGTERM` / `SIGINT` flip `/readyz` to 503, keep serving for `SHUTDOWN_GRACE_MS` (default 3 s) so a load balancer can drop the instance, then close idle connections and exit |
| Noise            | `x-powered-by` disabled                                                                                                                                                       |

**The CSP allows inline scripts, deliberately.** With `script-src 'self'` the production page
logged three CSP violations — Angular's SSR bootstrap and event-replay scripts are inline — so
the policy would have broken the very hydration feature it is meant to protect. The remaining
directives still hold; a per-request nonce is the stricter follow-up and is listed as a known
limitation.

**Trade-off** — no response compression (would mean a new dependency) and no rate limiting; both
belong to the deployment layer.

---

## Repeated literals live in one place

A value that has to be the same in two files gets one home; where that is impossible (the mock
API is plain Node, the app is TypeScript) a test holds the two copies together.

| Value                      | Single home                                                        | What holds it together                                                                     |
| -------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Badge tag name             | `elements/document-badge-tag.ts` (no Angular imports, so Node can) | `register-document-badge.ts`, `e2e/helpers.ts`, `e2e/web-component`                        |
| Badge colours              | `styles.scss` `--ft-badge-*` tokens                                | the element reads the _same_ token names, hex only as a fallback                           |
| Title length limits        | `TITLE_MIN_LENGTH` / `TITLE_MAX_LENGTH` in `document.model.ts`     | the validator and the message it explains both read the constant                           |
| Mock API port              | `mock-api/server.mjs`, `PORT` env, default 3700                    | `proxy.conf.json`, `playwright.config.ts` use the same default                             |
| Dev/API origins for e2e    | `E2E_DEV_ORIGIN` / `E2E_API_ORIGIN` env, defaults in the config    | nothing to edit when a port is busy                                                        |
| Document type/status lists | `document.model.ts`                                                | `e2e/api-contract.spec.ts`: the mock must accept every known value and reject unknown ones |
| The date the form fills in | `VALID_FORM_DATE` in `e2e/helpers.ts`                              | one constant instead of a literal per spec                                                 |

**Why not share the code outright** — importing the client's TypeScript from `mock-api/server.mjs`
would mean running the app's build to start a 120-line dev server, and importing the mock's
JavaScript into the Angular bundle would pull Node code into the browser. The contract test is the
cheaper guard.

---

## Quality gates and CI

- **Local**: husky `pre-commit` → `pnpm exec lint-staged` → Prettier on staged files; husky
  `commit-msg` → `commitlint --edit` with `@commitlint/config-conventional`. Merge commits are
  ignored by the preset's defaults, so GitHub merges stay valid. Verified: a type-less message and
  a 120-character body line both fail the hook.
- **Coverage**: `pnpm test:coverage` (v8) with thresholds in `angular.json` — statements 90,
  branches 85, functions 90, lines 90. Current: **96.04 / 91.97 / 95.08 / 95.42**, so the gate has
  headroom but will catch a drop. CI runs the suite through this script, so the thresholds are
  enforced rather than advisory.
- **Production smoke**: after the build, CI starts `dist/web/server/server.mjs` and asserts
  `/healthz`, `/readyz`, `/documents` (title included), the `/` 302 and the 404 page — then sends
  `SIGTERM` and asserts `/readyz` answers **503** before the process exits.
- **Remote**: `.github/workflows/ci.yml`, two jobs named `quality` and `e2e`.
  `quality` = frozen-lockfile install, ESLint, Prettier check, tests + coverage thresholds, production
  build, production SSR smoke (≈30 s).
  `e2e` = install, three Playwright engines with `--with-deps`, the full suite, HTML report artifact
  (≈2 min).
- **Gate**: branch protection on `master` requires both checks before merging, `enforce_admins` on.
- **Dependency drift**: `.github/dependabot.yml` opens weekly grouped PRs for the pnpm workspace
  (Angular kept in one PR, toolchain in another) and for the pinned workflow actions.
- **Least privilege**: `permissions: contents: read`, `persist-credentials: false`, `HUSKY: 0`, no
  secrets, no deployment, no `pull_request_target`.

---

## The role of AI

AI produced drafts and suggestions; a human review loop decided what was accepted. Concretely, in
this repository AI-authored work was only kept when it came with evidence: a failing test that was
made to pass, a command output, or a measurement. Suggestions without evidence were rejected —
see the two rejected recommendations in [`code-review.md`](code-review.md) and the dismissed false
positives in [`visual-qa.md`](visual-qa.md).

---

## Known limitations

| #   | Limitation                                                  | Detail                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a   | The mock API is development-only                            | No authentication, no per-request authorisation, in-memory storage, no persistence. Title, type, date and status are validated the same way the client validates them (the limits are restated there and pinned by `e2e/api-contract.spec.ts`). |
| b   | E2E runs against the dev server                             | `ng serve` is what the e2e job drives. The production bundle is smoke-tested in CI (`/healthz`, `/documents`, `/` redirect, 404 page) but never deployed; it needs `API_BASE_URL` and `ALLOWED_HOSTS`.                                          |
| c   | The custom element is not independently distributable       | It ships with the app and depends on its Angular runtime.                                                                                                                                                                                       |
| d   | The production SSR server ships untested against a real API | The `API_BASE_URL` token exists and is unit-tested, but no run has pointed the built server at a deployed API.                                                                                                                                  |
| e   | WebKit does not Tab to buttons                              | macOS WebKit skips buttons in the Tab order unless Full Keyboard Access is enabled. One `test.fixme` documents it; Firefox and Chromium assert the full order.                                                                                  |
| f   | `packages/shared-ui` is only a workspace skeleton           | The package exists and is wired into the pnpm workspace, but **no components have been migrated into it**.                                                                                                                                      |
| g   | Screen-reader verification was not performed                | No manual VoiceOver pass has been done; the checklist exists but its 12 items are unmarked.                                                                                                                                                     |
| h   | Change-detection profiling was not measured                 | Angular DevTools cannot be driven from Playwright, and no manual profiling session was recorded, so `docs/performance-report.md` marks it _Not measured_.                                                                                       |
