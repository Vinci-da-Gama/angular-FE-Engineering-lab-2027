# Final acceptance

| Field                      | Value                                                                    |
| -------------------------- | ------------------------------------------------------------------------ |
| Date of the acceptance run | **2026-12-14**                                                           |
| Verified commit            | `b47ab4d` — the gates below were executed and re-run there               |
| Release tag                | `v1.0.1`, pointing at the final commit of this documentation-only series |
| Machine                    | macOS (arm64), Node `v26.13.1`, pnpm `10.33.0`, TypeScript `6.0.3`       |

Every commit between `e995074` (the run that produced the numbers below) and `b47ab4d` touches only
`README.md`, `docs/acceptance.md` and `docs/architecture.md` — no application code, no manifest, no
lockfile — so the measurements still apply. The gates were re-run on `b47ab4d` by CI (run
`49213708054`, green).

Status vocabulary — **Pass** = there is a command output, a test or a document as evidence.
**Partial** = partly done, the gap is named. **Not done** = not done, with the reason.
**N/A** = not applicable, with the reason.

No item is marked Pass without pointing at evidence.

---

## 1. Command results

### Group 1 — repository state

| Command                                       | Result                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `git switch master && git pull origin master` | ✅ already up to date                                                                                                     |
| `git status`                                  | ✅ clean working tree                                                                                                     |
| `git log --oneline -5`                        | ✅ as of the run: `b47ab4d` merge PR #7 → `854980d` docs → `013fb2e` merge PR #6 → `a37eba1` docs → `da63c3e` merge PR #5 |
| `git diff --check`                            | ✅ no output (no whitespace errors)                                                                                       |

### Group 2 — dependencies

| Command                          | Result                                            |
| -------------------------------- | ------------------------------------------------- |
| `pnpm install --frozen-lockfile` | ✅ `Done in 965ms` — lockfile and manifests agree |
| `pnpm -r list --depth 0`         | ✅ three workspace projects listed (see below)    |

Three workspace projects, which is the monorepo structure:

```
angular-FE-Engineering-lab-2027@1.0.0        .            (root: husky, lint-staged, prettier, playwright, axe)
@fe-lab/web@0.0.0                            apps/web     (Angular 22 app, 13 runtime deps)
@fe-lab/shared-ui@0.0.1                      packages/shared-ui  (skeleton, no components yet)
```

### Group 3 — quality gates (identical to CI, run with `CI=true`)

| Command                     | Result                                                                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`                 | ✅ `All files pass linting.`                                                                                                                                          |
| `pnpm typecheck`            | ✅ exit 0 (`tsc -p tsconfig.app.json --noEmit`, TypeScript 6.0.3)                                                                                                     |
| `pnpm typecheck:specs`      | ✅ exit 0 (`tsc -p tsconfig.spec.json --noEmit`, TypeScript 6.0.3)                                                                                                    |
| `pnpm format:check`         | ✅ `All matched files use Prettier code style!`                                                                                                                       |
| `pnpm test`                 | ✅ 8 files, **75 tests passed**                                                                                                                                       |
| `pnpm test:coverage`        | ✅ 75 tests, statements **96.04%**, branches **91.97%**, functions **95.08%**, lines **95.42%** — thresholds 90/85/90/90 met                                          |
| `pnpm build`                | ✅ `Initial total 320.84 kB / 88.46 kB`, build complete, no budget warning                                                                                            |
| `pnpm exec playwright test` | ✅ **87 passed, 2 skipped** (89 runs across 3 engines)                                                                                                                |
| production SSR smoke        | ✅ `/healthz` 200, `/readyz` 200, `/documents` 200 + route title, `/` 302 → `/documents`, unknown path 200 + "Page not found", `SIGTERM` → `/readyz` 503 → clean exit |

### Group 4 — CI and merge history

| Command                                 | Result                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| `gh run list --branch master --limit 3` | ✅ every master push run concluded `success` (verification run `49213708054`, 1 m 42 s) |
| `gh pr list --state merged`             | ✅ every change landed through a merged PR (#1, #4 to #8)                               |

### Group 5 — branch protection

```console
$ gh api repos/…/branches/master/protection --jq '.required_status_checks.contexts'
["quality","e2e"]
```

✅ Both required checks are present. Also set: PR required before merging (0 approvals, since a
solo author cannot approve their own PR), force-push and branch deletion disabled.
`enforce_admins` is **false** — the repository owner can still push directly; enabling _Do not allow
bypassing_ would change that.

### Group 6 — repository hygiene

| Check                                                                                           | Result       |
| ----------------------------------------------------------------------------------------------- | ------------ |
| `git grep` for `ghp_*` / `gho_*` / private keys / `AKIA*` across **all** commits                | ✅ no output |
| `git grep` for U+2018, U+2019, U+201C, U+201D (curly quotes) and U+2013 (en dash) in code files | ✅ no output |

### Group 7 — dependency audit

```console
$ pnpm audit
2 vulnerabilities found
Severity: 2 moderate
```

Both are `minimatch` advisories (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) reached through
`typescript-eslint → @typescript-eslint/typescript-estree`. That is a **devDependency of the lint
toolchain**: it never runs in the browser bundle and never handles untrusted input at runtime, so it
is not a production exposure. Not auto-fixed (`pnpm audit --fix` was deliberately not run).

### Group 8 — commit hook

```console
$ cat .husky/pre-commit
pnpm exec lint-staged
```

✅ Matches, and the root `package.json` maps `*.{ts,html,css,json,md}` to `prettier --write`.

### Group 9 — clean-clone verification (the strongest proof of reproducibility)

```console
$ git clone https://github.com/…/angular-FE-Engineering-lab-2027.git /tmp/lab-verify
$ cd /tmp/lab-verify && pnpm install --frozen-lockfile
  → Done in 2.4s
$ pnpm lint              → All files pass linting.
$ pnpm format:check      → All matched files use Prettier code style!
$ pnpm test              → 8 files, 75 tests passed
$ pnpm build             → Initial total 320.84 kB / 88.46 kB, complete
$ pnpm exec playwright install chromium firefox webkit   → ok
$ pnpm exec playwright test → 87 passed, 2 skipped (37.0s)
```

✅ A fresh clone with no local state reproduces every quality gate.

---

## 2. Evidence matrix

| #   | Item                        | Status                                          | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | --------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Angular SSR + hydration     | ✅ **Pass**                                     | **Plan A**: `apps/web/src/app/app.routes.server.ts:8` = `RenderMode.Server`; `app.config.ts:21-22` = `provideHttpClient(withFetch())` + `provideClientHydration()`; `e2e/ssr.spec.ts` (2 tests: server HTML with JS disabled, hydration without `NG05`); `curl` → 4 `<article>`; 0 repeat `/api/documents` after hydration; [`architecture.md`](architecture.md)                                                                      |
| 2   | Signals                     | ✅ **Pass**                                     | `documents-page.ts:26,27,28` (`query`, `selectedType`, `isFormOpen`), `:37` `filteredDocuments` computed; asserted in `documents-page.spec.ts` (13 tests)                                                                                                                                                                                                                                                                             |
| 3   | SignalStore                 | ✅ **Pass**                                     | `documents.store.ts`; `documents.store.spec.ts` (8 tests); `documents.integration.spec.ts` (9 tests); no `patchState` outside the store                                                                                                                                                                                                                                                                                               |
| 4   | Reactive Forms              | ✅ **Pass**                                     | `document-form.ts`; `document-form.spec.ts` (**16** tests — the spec said 14, the actual count is 16); `e2e/documents.spec.ts` (create + empty-submit)                                                                                                                                                                                                                                                                                |
| 5   | API integration             | ✅ **Pass**                                     | `core/api/document-api.service.ts`; `mock-api/server.mjs` (GET/POST, validation, 201/400); `apps/web/proxy.conf.json`; `document-api.service.spec.ts` (6 tests incl. 400/500/network error); `HttpTestingController` in the integration suite                                                                                                                                                                                         |
| 6   | Web Components + Shadow DOM | ✅ **Pass**                                     | `elements/document-badge.ts` (`ViewEncapsulation.ShadowDom`, `part="badge"`), `elements/register-document-badge.ts` (dynamic import + double check); `document-badge.spec.ts` (8 tests); `e2e/web-component.spec.ts` (open shadow root, attribute changes, `Unknown`)                                                                                                                                                                 |
| 7   | Responsive layout           | ✅ **Pass**                                     | `e2e/responsive.spec.ts` — 5 scenarios × 3 engines: column count 3/3/2/1 at 1440/1024/768/390, no horizontal overflow, mobile form usable                                                                                                                                                                                                                                                                                             |
| 8   | Cross-browser               | ✅ **Pass**                                     | `playwright.config.ts` projects `chromium`, `firefox`, `webkit`; 87 passed / 2 skipped across all three                                                                                                                                                                                                                                                                                                                               |
| 9   | Unit / integration / E2E    | ✅ **Pass**                                     | 75 unit+integration tests in 8 files; 33 E2E scenarios in 10 files; coverage gate 96.04/91.97/95.08/95.42; results in Group 3                                                                                                                                                                                                                                                                                                         |
| 10  | WCAG 2.2 AA                 | ⚠️ **Partial**                                  | Automated: `e2e/accessibility.spec.ts` (5 states under tags `wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa`) → **0 violations**; contrast measured ≥ 5.91:1 and targets ≥ 44 px ([`visual-qa.md`](visual-qa.md)). **Missing:** the 12 manual screen-reader items in [`accessibility-manual-check.md`](accessibility-manual-check.md) are **Not performed**. This is therefore _automated pass + manual checklist_, not "fully conformant". |
| 11  | Performance                 | ✅ **Pass** (analysis) / **N/A** (optimisation) | [`performance-report.md`](performance-report.md): bundle 305.38 kB / 87.78 kB, LCP 96 ms, CLS 0, longest long task 59 ms, heap 3.8 MB, form churn 20/40/80 → +1187/+1339/+1532 kB (sub-linear, flat DOM and listeners). **No code was optimised** — the one signal above noise pointed at the dev server (2.3 MB vs 87.8 kB transfer), not at application code, so "no optimisation required, with measurement evidence".             |
| 12  | AI code review              | ✅ **Pass**                                     | [`code-review.md`](code-review.md): severity-rated findings, 1 fix, 2 rejected suggestions (R1 custom element in cards, R2 revert to Client rendering). The fix is commit `dc729db`; the guarding test is `documents-page.spec.ts:152` `does not claim "Showing 0 of 0 documents" underneath a load error`, which failed before the change.                                                                                           |
| 13  | AI visual QA                | ✅ **Pass**                                     | [`visual-qa.md`](visual-qa.md): 12 screenshots + 2 probes reviewed, 9 contrast pairs measured, 1 objective defect accepted and fixed, 4 subjective suggestions recorded but not implemented, 6 possible false positives dismissed with evidence.                                                                                                                                                                                      |
| 14  | GitHub Actions              | ✅ **Pass**                                     | `.github/workflows/ci.yml`; master run `49213708054` = success (quality 24 s, e2e 1 min 38 s); artifact `playwright-report` (225 KB); branch protection requires `quality` + `e2e`; the negative check proved the gate works (deliberate failing test → `quality` failed, PR `UNSTABLE`)                                                                                                                                              |

---

## 3. Technology coverage (honest version)

### Directly evidenced

| Area                                      | Status  | Evidence                                                                                                                                                                                  |
| ----------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript (strict, no `any`)             | ✅ Pass | `tsconfig.json` sets `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `strictTemplates`; grep for `: any` / `as any` / non-null assertions in non-spec files → none |
| Angular 22 (standalone, zoneless, OnPush) | ✅ Pass | every component is standalone + `OnPush`; no `NgModule` anywhere                                                                                                                          |
| Angular CLI                               | ✅ Pass | `@angular/build:application` / `dev-server` / `unit-test`, `@angular-eslint/builder:lint`                                                                                                 |
| Signals                                   | ✅ Pass | matrix #2                                                                                                                                                                                 |
| NgRx SignalStore                          | ✅ Pass | matrix #3                                                                                                                                                                                 |
| Reactive Forms                            | ✅ Pass | matrix #4                                                                                                                                                                                 |
| Custom Elements                           | ✅ Pass | matrix #6                                                                                                                                                                                 |
| Shadow DOM                                | ✅ Pass | matrix #6                                                                                                                                                                                 |
| HTML semantics                            | ✅ Pass | `header`/`main`/`ul`/`li`/`article`/`dl`/`dt`/`dd`; axe `region`/`landmark` rules pass                                                                                                    |
| CSS                                       | ✅ Pass | `styles.scss` design tokens + 4 component stylesheets                                                                                                                                     |
| Flexbox                                   | ✅ Pass | header, toolbar (`flex-wrap`), card header, form actions                                                                                                                                  |
| CSS Grid                                  | ✅ Pass | card grid and form layout; measured column counts in `e2e/responsive.spec.ts`                                                                                                             |
| Responsive design                         | ✅ Pass | matrix #7                                                                                                                                                                                 |
| Cross-browser testing                     | ✅ Pass | matrix #8                                                                                                                                                                                 |
| API integration                           | ✅ Pass | matrix #5                                                                                                                                                                                 |
| Unit testing                              | ✅ Pass | 56 unit tests in 6 files                                                                                                                                                                  |
| Integration testing                       | ✅ Pass | 9 tests in `documents.integration.spec.ts`                                                                                                                                                |
| Playwright E2E                            | ✅ Pass | 24 scenarios, 3 engines                                                                                                                                                                   |
| GitHub Actions                            | ✅ Pass | matrix #14                                                                                                                                                                                |
| Monorepo (pnpm workspace)                 | ✅ Pass | 3 workspace projects; root `pnpm-workspace.yaml`; nested workspace removed and unified                                                                                                    |
| pnpm                                      | ✅ Pass | `packageManager: pnpm@10.33.0`; `--frozen-lockfile` used locally and in CI                                                                                                                |
| Husky                                     | ✅ Pass | `.husky/pre-commit` → `pnpm exec lint-staged`                                                                                                                                             |
| lint-staged                               | ✅ Pass | root `package.json` `lint-staged` block                                                                                                                                                   |
| axe-core                                  | ✅ Pass | `@axe-core/playwright` 4.14.1; 5 states, 0 violations                                                                                                                                     |
| ARIA                                      | ✅ Pass | `aria-invalid`, `aria-describedby`, `role="alert"`, `role="status"`, `aria-busy`, `aria-labelledby`; asserted in `document-form.spec.ts`                                                  |
| Keyboard verification                     | ✅ Pass | `e2e/keyboard.spec.ts` — Enter to open, Tab order, focus to first invalid control, focus returned to trigger                                                                              |
| Claude Code (AI assistance)               | ✅ Pass | reviewed in [`code-review.md`](code-review.md) with the human gate described in [`architecture.md`](architecture.md)                                                                      |

### Partly evidenced, or explicitly not done

| Area                       | Status             | Reason                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSR / hydration            | ✅ Pass            | Plan A works and is measured — matrix #1                                                                                                                                                                                                                                                                                                                                                                                     |
| Performance analysis       | ✅ Pass            | [`performance-report.md`](performance-report.md)                                                                                                                                                                                                                                                                                                                                                                             |
| Performance optimisation   | **N/A**            | No code change was justified: the only signal above noise (4.7 s to hydrate) was traced to the dev server shipping 2.3 MB instead of the production 87.8 kB. Writing "optimised" would be false.                                                                                                                                                                                                                             |
| WCAG 2.2 AA conformance    | ⚠️ **Partial**     | Automated pass only; manual screen-reader pass not performed                                                                                                                                                                                                                                                                                                                                                                 |
| Screen-reader verification | ❌ **Not done**    | No VoiceOver session was run. The checklist exists at [`accessibility-manual-check.md`](accessibility-manual-check.md) with all 12 items marked _Not performed_, including the environment fields.                                                                                                                                                                                                                           |
| Browser DevTools           | ⚠️ **Partial**     | Measurements came from the **Chrome DevTools Protocol** driven by Playwright (`Performance.getMetrics`, `Memory.getDOMCounters`, `HeapProfiler.collectGarbage`, `Emulation.setCPUThrottlingRate`, `Network.emulateNetworkConditions`) plus in-page `PerformanceObserver`. The interactive DevTools Performance/Memory panels and Angular DevTools Profiler were **not** used, so change-detection counts are _Not measured_. |
| Shared components          | ⚠️ **Partial**     | `packages/shared-ui` exists and is a workspace member, but **no components were migrated into it**. The workspace skeleton is in place only.                                                                                                                                                                                                                                                                                 |
| Inspecta                   | ❌ **Not used**    | Evaluated and rejected: it is a Chrome extension for live CSS tinkering, not a visual QA tool, and nothing in this project needed it. No extension was installed, so there is no store page, version or permission record.                                                                                                                                                                                                   |
| Vibe Check                 | ❌ **Not adopted** | Evaluated and rejected — it is an MCP tool for agent reasoning, **not a visual QA tool**. Visual QA used Playwright screenshots + review instead.                                                                                                                                                                                                                                                                            |
| Code review                | ✅ Pass            | [`code-review.md`](code-review.md) — 1 Major (confirmed, deferred), 2 Minor, 1 accepted fix, 2 rejected suggestions                                                                                                                                                                                                                                                                                                          |
| Trade-off analysis         | ✅ Pass            | [`architecture.md`](architecture.md) — every entry has a "Trade-off" paragraph                                                                                                                                                                                                                                                                                                                                               |
| False-positive rejection   | ✅ Pass            | [`visual-qa.md`](visual-qa.md) §4 (6 dismissed with evidence) and [`code-review.md`](code-review.md) rejection R1                                                                                                                                                                                                                                                                                                            |
| Merge gate                 | ✅ Pass            | branch protection requiring `quality` + `e2e`, proven by the deliberate-failure run                                                                                                                                                                                                                                                                                                                                          |

---

## 4. What would still need doing for a real deployment

1. Replace the mock API with a real backend: authentication, per-request authorisation, and
   server-side validation (the mock enforces neither, and does not enforce the 120-character limit).
2. Give the SSR server a way to reach the API in production (absolute URL or a proxy) — today it
   only works because the dev server proxies `/api`.
3. Run the manual screen-reader pass and record it.
4. Decide on finding **M1** (split `loading` / `error` into load and save variants).
5. Enforce admin bypass protection if the owner should not be able to push to `master` directly.
