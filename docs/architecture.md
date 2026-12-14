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
  close. The cost is **no automatic cancellation** — two overlapping loads would both complete and
  the later result wins.
- ℹ️ **A reactive-method alternative was evaluated and deliberately not adopted.** It replaces
  both calls with `rxMethod` + `switchMap` from `@ngrx/signals/rxjs-interop` (no extra dependency)
  and cancels a superseded load, so a late response is discarded instead of overwriting newer data.
  It was not adopted because `/documents` loads the list exactly once per page view: with no second
  load to cancel, `switchMap` never changes behaviour and the indirection buys nothing. It would also
  be the wrong tool for `addDocument`, where cancelling an in-flight write would lose the save.
  Revisit it only if the page starts re-loading concurrently (polling, repeated refresh, reactive
  filters).
- ⚠️ **Known limitation (not fixed):** `loading` and `error` are shared by loading and saving.
  `DocumentsPage` compensates with UI rules (`isLoadingEmpty`, `showPageError` at
  `documents-page.ts:48` and `:51`), but after a failed _load_ the user can open the form and see
  "Failed to load documents." inside the form's own `role="alert"`. This is finding **M1** in
  [`code-review.md`](code-review.md) — confirmed, deliberately deferred because splitting the
  fields touches the store, two components and six spec files.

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

## SSR and hydration — **Plan A**

**Where** — `app.routes.server.ts:8` sets `/documents` to `RenderMode.Server`.
`app.config.ts` has `provideClientHydration()` (`:22`) and `provideHttpClient(withFetch())` (`:21`).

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
such proxy and would need an absolute URL or its own proxy. For a document-review screen that will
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
deliberately through CSS custom properties (`var(--fb-badge-reviewed-bg, #dcfce7)`) and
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
| Unit (56)          | Logic: validators, store transitions, component state, card rendering, element registration                               | 6 spec files                    |
| Integration (9)    | Real `DocumentsStore` + real `DocumentApiService`, only HTTP faked with `HttpTestingController`, real components rendered | `documents.integration.spec.ts` |
| E2E (24 scenarios) | Real browser: main flows, responsive breakpoints, cross-browser, keyboard, axe                                            | 8 spec files × 3 engines        |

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

**Honest status** — automated axe checks pass with **0 violations** under the WCAG 2.2 AA rule set,
plus keyboard tests and a manual checklist. That is **not** a claim of full WCAG conformance:
automation catches only a subset, and the 12 manual screen-reader items in
[`accessibility-manual-check.md`](accessibility-manual-check.md) are still marked _Not performed_.

---

## Quality gates and CI

- **Local**: husky `pre-commit` → `pnpm exec lint-staged` → Prettier on staged files.
- **Remote**: `.github/workflows/ci.yml`, two jobs named `quality` and `e2e`.
  `quality` = frozen-lockfile install, ESLint, Prettier check, unit tests, production build (≈25 s).
  `e2e` = install, three Playwright engines with `--with-deps`, the full suite, HTML report artifact
  (≈1 min 40 s).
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

| #   | Limitation                                            | Detail                                                                                                                                                         |
| --- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a   | The mock API is development-only                      | No authentication, no per-request authorisation, in-memory storage, and it does not enforce the 120-character title limit the client enforces.                 |
| b   | E2E runs against the dev server                       | A production `node dist/web/server/server.mjs` has no `/api` proxy, so the SSR path was verified only under `ng serve`.                                        |
| c   | The custom element is not independently distributable | It ships with the app and depends on its Angular runtime.                                                                                                      |
| d   | SSR works only because of the dev proxy               | Same root cause as (b): a real deployment needs an absolute API URL or a server-side proxy.                                                                    |
| e   | WebKit does not Tab to buttons                        | macOS WebKit skips buttons in the Tab order unless Full Keyboard Access is enabled. One `test.fixme` documents it; Firefox and Chromium assert the full order. |
| f   | `packages/shared-ui` is only a workspace skeleton     | The package exists and is wired into the pnpm workspace, but **no components have been migrated into it**.                                                     |
| g   | Screen-reader verification was not performed          | No manual VoiceOver pass has been done; the checklist exists but its 12 items are unmarked.                                                                    |
| h   | Change-detection profiling was not measured           | Angular DevTools cannot be driven from Playwright, and no manual profiling session was recorded, so `docs/performance-report.md` marks it _Not measured_.      |
| i   | `loading` / `error` are shared between load and save  | Confirmed as finding M1 in the code review and deliberately deferred.                                                                                          |
