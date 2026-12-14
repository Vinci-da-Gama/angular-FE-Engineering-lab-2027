# Senior code review

Review range: the whole repository history —
`git diff $(git rev-list --max-parents=0 HEAD | tail -1)..HEAD -- . ':(exclude)pnpm-lock.yaml'`
(71 files, +3715/−9). Full files were read, not only the diff. Line numbers below were taken from
the real files with `grep -n`.

No file was changed as part of writing this review. The one fix listed below was applied
afterwards, deliberately and with its own test.

## Commands run and their results

| Command                                                                                                                       | Result                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git diff --stat <root>..HEAD -- . ':(exclude)pnpm-lock.yaml'`                                                                | 71 files, +3715 / −9                                                                                                                                                                                           |
| `git diff --check <root>..HEAD`                                                                                               | **no output** (no whitespace errors, no conflict markers)                                                                                                                                                      |
| `grep -rnE "bypassSecurityTrust\|innerHTML\|outerHTML\|eval\(\|new Function\(" apps/web/src`                                  | **no matches**                                                                                                                                                                                                 |
| `grep -rnE ": any\|as any\|as unknown as\|!\.\|!\)\|console\.log\|TODO\|FIXME" apps/web/src --include=*.ts` (excluding specs) | 1 match: `apps/web/src/server.ts:59` `console.log(...)` — the generated Node server startup message. No `any`, no non-null assertions, no TODOs.                                                               |
| `grep -rn 'target="_blank"' apps/web/src`                                                                                     | **no matches**                                                                                                                                                                                                 |
| `pnpm audit`                                                                                                                  | **2 moderate**, both `minimatch` via `typescript-eslint > @typescript-eslint/typescript-estree` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). Dev-only path — not shipped to the browser bundle. Not auto-fixed. |

---

## Blocker

None.

---

## Major

### M1 — A failed list load is rendered as a failed _save_ inside the form

- **File/line**: `apps/web/src/app/features/documents/document-form.html:74-75`
  (`@if (store.error()) { <p role="alert">{{ store.error() }}</p> }`), caused by the shared
  state fields in `apps/web/src/app/features/documents/documents.store.ts:9-10`
  (`loading` / `error` written by both `loadDocuments` at lines 27/32 and `addDocument` at
  lines 36/45).
- **Evidence**: `DocumentsStore` keeps a single `error: string | null`. `loadDocuments()` writes
  `'Failed to load documents.'`; `addDocument()` writes `'Failed to add document.'`. The form
  renders whatever is in `store.error()` with no distinction, so after a failed load the user can
  open "Add document" and see `Failed to load documents.` inside the form's alert. Likewise
  `DocumentsPage.showPageError` (`documents-page.ts:51-53`) has to compensate for the shared field
  by hiding the page banner whenever the form is open.
- **Impact**: misleading message in a common failure path (API down, then user tries to create).
  Also the reason the page needs the two-flag workaround at `documents-page.ts:48` and `51`.
- **Recommendation**: split the store into `loadingDocuments` / `savingDocument` and
  `loadError` / `saveError`, then let the form read only the save fields and the page only the
  load fields.
- **False-positive assessment**: **Confirmed** — the code path is unconditional; no test needed to
  prove the branch is reachable, and `documents-page.spec.ts › does not show the page error banner
while the form is open` already exercises "error set + form open".
- **Not fixed in the review step.** Trade-off at the time: it touches `documents.store.ts`,
  `documents-page.ts`, `documents-page.html`, `document-form.html` and at least 6 existing specs.
  The UI-level rules from Step 8 already prevented the _visible_ contradiction in the page banner,
  and Step 13 measured no user-visible harm, so the refactor was recorded as the next structural
  change rather than smuggled into a review step.
- **Since fixed.** The store now carries `loadingList` / `listError` and `saving` / `saveError`;
  the page reads only the list half, the form only the save half, and both compensations
  (`isLoadingEmpty`'s "not saving" clause, `showPageError`'s "form closed" clause) are gone.
  `documents-page.spec.ts` asserts the two directions: a list error still shows while the form is
  open, and a save error never appears in the page banner.

---

## Minor

### m1 — The mock API does not enforce the 120-character title limit

- **File/line**: `mock-api/server.mjs` — `validate()` checks `title` is a non-empty string but has
  no maximum length, while the client enforces `Validators.maxLength(120)` at
  `apps/web/src/app/features/documents/document-form.ts` (`title` control).
- **Impact**: the mock accepts states the real contract (client-side) forbids, so a client-side
  regression in `maxLength` would not be caught by an API-level test.
- **Recommendation**: none required. `mock-api` is a development tool (see Observations); a real
  backend must validate independently. Recorded so the asymmetry is visible.
- **False-positive assessment**: **Confirmed**, low value.

### m2 — `DocumentApiService` trusts the response shape at runtime

- **File/line**: `apps/web/src/app/core/api/document-api.service.ts` — `http.get<LegalDocument[]>(API_BASE)`.
- **Impact**: the generic is compile-time only. A backend that returns `{ items: [...] }` would
  render an empty list rather than fail loudly.
- **Recommendation**: acceptable for this experiment (no untrusted third-party API, mock is typed
  by the same model file). If the API becomes external, add a runtime guard at the boundary.
- **False-positive assessment**: **Confirmed as a design choice**, not a defect today.

---

## Observations (not defects)

- `apps/web/src/server.ts:59` `console.log` — the generated Node entry point logging its port;
  correct for a server entry, not stray debug output.
- `mock-api/server.mjs` has no authentication and keeps data in memory. It is a development tool
  and must not be deployed; excluded from defect rating per the review rules.
- The card heading is `<h3>` under an `<h1>`, skipping `<h2>`. This is an explicit Step 8 decision
  and axe does not flag it.
- Template expression `{{ filteredDocuments().length }}` / `{{ totalCount() }}`
  (`documents-page.html:64`) is a **computed signal**, so it is memoised rather than re-executed on
  every change detection cycle. Verified by reading `documents-page.ts:37` and `documents.store.ts:23`.
- `@angular/elements` is imported dynamically (`register-document-badge.ts`) and lands in its own
  4.79 kB lazy chunk — measured, see `docs/performance-report.md` Finding 1.
- No `effect()` anywhere; no `patchState` outside the store; no `any`.

---

## What looked fine, and why (evidence-based)

| Area                 | Evidence                                                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angular architecture | All components standalone + `OnPush`; `Promise`-free `loadComponent` lazy route (`app.routes.ts:6`); `DocumentCard` is presentational only (`input.required`, no `inject(DocumentsStore)`).                                                    |
| Signals              | `computed` used for all derived state (`filteredDocuments`, `documentCount`, `isLoadingEmpty`, `showPageError`, `isEmpty`, `hasNoMatches`, `badgeClass`, `dateValue`); no `effect`, no mutation of a signal inside `computed`.                 |
| SignalStore          | `patchState` appears only in `documents.store.ts` (grep returned nothing outside it). No "meaningless setters" are exposed.                                                                                                                    |
| Reactive Forms       | Typed `FormGroup`; custom `trimmedMinLength` returns the same error shape as `minlength`; duplicate-submit guard at `document-form.ts:73`; `markAllAsTouched` at line 78; store untouched when invalid.                                        |
| API boundary         | URL and types live only in `document-api.service.ts`; no `catchError` in the service, so `HttpErrorResponse` propagates.                                                                                                                       |
| SSR                  | `/documents` is `RenderMode.Server` (`app.routes.server.ts:8`); one documented decision in README; no browser API outside the `isPlatformBrowser` guard at `app.config.ts:25-26`; `provideClientHydration()` at line 22; no `ngSkipHydration`. |
| Accessibility        | axe WCAG 2.2 AA = 0 violations on 5 states; labels via `for`/`id`; `aria-invalid` + `aria-describedby`; focus returns to the trigger (`documents-page.ts:72`); all contrast pairs ≥ 5.91:1 (see `docs/visual-qa.md`).                          |
| Performance          | Budgets met (305.38 kB initial vs 500 kB warning); LCP 96 ms; CLS 0; no memory leak over 80 form open/close cycles (`docs/performance-report.md`).                                                                                             |
| TypeScript           | No `any`, no non-null assertions, no `as unknown as`. Type narrowing used instead of casts (`document-form.ts:82-88`).                                                                                                                         |
| Tests                | 65 unit/integration + 61 E2E (1 documented `fixme`); behaviour-level assertions; deterministic (no `setTimeout`, no `Date.now`, no real network); reverse-verified by breaking code 4× and confirming failures.                                |
| Security             | No `innerHTML`/`bypassSecurityTrust`/`eval`; no `target="_blank"`; no secrets in the repo; XSS surface is limited to Angular's default interpolation escaping.                                                                                 |

---

## Accepted finding — fixed (red → green)

**A1 — Contradictory "Showing 0 of 0 documents" under a load error.**

- **File/line**: `apps/web/src/app/features/documents/documents-page.html` — the state chain
  (line 62: `@else if (totalCount() > 0)` after the fix; previously a bare `@else`).
- **Evidence**: with the mock API stopped, the server-rendered HTML contained both
  `role="alert"` + "Failed to load documents." and `Showing 0 of 0 documents`.
  Reproduced first as a **failing** test:
  `documents-page.spec.ts › does not claim "Showing 0 of 0 documents" underneath a load error`,
  which failed with
  `Received: "…Failed to load documents.Retry Showing 0 of 0 documents "`.
- **Root cause**: `isEmpty()` excludes the error case (`documents-page.ts:55-57`) and
  `hasNoMatches()` requires documents (`:59-61`), so error + 0 documents fell through to the list
  branch.
- **Fix**: one condition added; no copy, styling or structure changed.
- **Result**: the test passes; the full suite is 65/65; re-checked on the running app
  (`role=alert` 1, `Showing 0 of 0 documents` 0, Retry 1).
- **Trade-off**: none — strictly fewer wrong states rendered.

---

## Rejected suggestion

**R1 — "Use the `facttrail-document-badge` custom element for the status badge in the cards, since
it already exists."**

Rejected, with evidence:

1. **It would break server rendering of the status text.** `@angular/elements` builds the element
   in the browser; the server does not render its shadow-DOM content. `/documents` is
   `RenderMode.Server` (`app.routes.server.ts:8`), and `e2e/ssr.spec.ts` asserts the cards are
   present **with JavaScript disabled**. The status text would disappear from the SSR HTML and
   from no-JS/assistive-technology environments.
2. **It contradicts a recorded decision.** Step 9 already recorded, in README and in
   `docs/visual-qa.md`, that the element is intentionally _not_ used in page templates for exactly
   this reason.
3. **It costs payload for no gain**: importing it into the card pulls the 4.79 kB
   `elements` chunk into the `documents-page` route chunk (measured, `docs/performance-report.md`).
4. The card badge already conveys status by text with 8.30:1 / 8.15:1 contrast.

This is a "sounds DRY, is a regression" suggestion, so it is rejected rather than deferred.

## Second rejected suggestion

**R2 — "Switch `/documents` back to `RenderMode.Client` to reduce server load."**

Rejected: Step 10 measured that SSR works in this project (4 server-rendered cards, 0 hydration
errors, 0 repeat API requests after hydration). Reverting would fail `e2e/ssr.spec.ts`, lose the
initial-paint benefit measured at 96 ms LCP, and re-introduce the client-side skeleton path.
Server cost is a real consideration but the correct remedy is caching or a CDN, not dropping SSR.
