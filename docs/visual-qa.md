# Visual QA review

## How the screenshots were produced

`node scripts/capture-visual-qa.mjs` (Playwright, already a dev dependency — no new packages),
after `pnpm mock:api` + `pnpm dev`. Output goes to `visual-qa/`, which is git-ignored, so no
screenshots are committed.

The script produces **12** screenshots: widths **1440 / 1024 / 768 / 390** × states
**list / open form / form with validation errors**.

Three further probes were captured by hand during the review. They are **not** produced by the
script, so a fresh run leaves 12 files in `visual-qa/`, not 15:

| Probe                  | What it shows                                  |
| ---------------------- | ---------------------------------------------- |
| `390-long-title.png`   | a 120-character title at 390 px                |
| `768-long-title.png`   | the same title at the 768 px breakpoint        |
| `1440-error-state.png` | the error banner after the mock API is stopped |

Every step waits for a condition (`waitFor`, `waitForFunction`); there are no fixed delays.

## Measured numbers (not estimated)

### Colour contrast

Ratios computed from the design tokens in `apps/web/src/styles.scss`; WCAG AA needs 4.5:1 for
normal text.

| Text                  | Foreground | Background | Ratio     |      |
| --------------------- | ---------- | ---------- | --------- | ---- |
| Body / card title     | `#111827`  | `#ffffff`  | **17.74** | Pass |
| Muted label (panel)   | `#4b5563`  | `#ffffff`  | **7.56**  | Pass |
| Muted label (page bg) | `#4b5563`  | `#f8fafc`  | **7.22**  | Pass |
| Badge "Reviewed"      | `#14532d`  | `#dcfce7`  | **8.30**  | Pass |
| Badge "Pending"       | `#78350f`  | `#fef3c7`  | **8.15**  | Pass |
| Primary button label  | `#ffffff`  | `#1d4ed8`  | **6.70**  | Pass |
| Brand "FactTrail"     | `#1d4ed8`  | `#ffffff`  | **6.70**  | Pass |
| Error text (panel)    | `#b91c1c`  | `#ffffff`  | **6.47**  | Pass |
| Error text (error bg) | `#b91c1c`  | `#fef2f2`  | **5.91**  | Pass |

### Layout and target sizes

Measured in the browser at each width (`getBoundingClientRect`, `getComputedStyle`):

| Width | Grid columns | Horizontal overflow | Controls under 44 px tall |
| ----- | ------------ | ------------------- | ------------------------- |
| 1440  | 3            | none                | none                      |
| 1024  | 3            | none                | none                      |
| 768   | 2            | none                | none                      |
| 390   | 1            | none                | none                      |

Long title probe (120-character single-word-heavy title): `titleScrollOverflow=false`,
`cardScrollOverflow=false`, `badgeInsideCard=true`, `pageOverflow=false` at 390 / 768.

---

## 1. Objective defects

### 1.1 Contradictory status line under a load error — **accepted and fixed**

- **Where**: `apps/web/src/app/features/documents/documents-page.html`, the state chain at
  lines 45–62 (before the fix, the list branch was a bare `@else`).
- **Evidence**: with the mock API stopped, the server-rendered HTML contained **both**
  `role="alert"` with "Failed to load documents." + a Retry button **and** the text
  `Showing 0 of 0 documents`, plus an empty `<ul aria-label="Documents">`.
  Screenshot: `visual-qa/1440-error-state.png` (after the fix).
- **Root cause**: `isEmpty()` (line 55–57) deliberately excludes the error case, and
  `hasNoMatches()` (line 59–61) requires `totalCount() > 0`. With an error **and** zero
  documents both are false, so control fell through to the final `@else`, which rendered the
  results counter for a request that had failed.
- **Severity**: medium — it tells the user the fetch succeeded with zero results directly
  beneath a banner saying it failed.
- **Fix**: the four states are now mutually exclusive; the list branch became
  `@else if (totalCount() > 0)`. One line changed, no styling and no copy touched at lines 31–44.
- **Verification**: new unit test
  `documents-page.spec.ts › does not claim "Showing 0 of 0 documents" underneath a load error`
  failed before the change (assertion diff showed
  `"…Failed to load documents.Retry Showing 0 of 0 documents"`) and passes after it.
  Re-checked on the running app: `role=alert` 1, `Showing 0 of 0 documents` **0**, Retry 1.
  Full suite 65/65 unit tests green.

### 1.2 Card heights in a row — checked, no defect

Cards in the same grid row measure equal height because grid items stretch by default; no fix
needed.

## 2. Accessibility issues

None found beyond what `e2e/accessibility.spec.ts` already covers with axe:

- All nine text/background pairs clear 4.5:1 (see table) — lowest is 5.91.
- No interactive control is under 44 px tall at any of the four widths.
- Status is conveyed by text (`Reviewed` / `Pending`), never colour alone — confirmed in
  `document-card.spec.ts` and visible in every screenshot.
- Error text sits directly beneath its control and is linked with `aria-describedby`; the red
  border is not the only signal.

One structural observation that is **not** a defect at this stage: card titles are `<h3>` and the
page's only `<h1>` is "Document Review", so the outline jumps from h1 to h3. This was an explicit
Step 8 decision (the card contract says `<h3>`), and axe with the WCAG 2.2 AA tags does not flag
it. Recorded here so the decision is visible rather than silently changed.

## 3. Subjective suggestions — recorded, not implemented

| Suggestion                                            | Why not implemented                                                                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use a warmer/softer primary colour for "Add document" | Preference only. The current colour measures 6.70:1 and the primary action is already the only strongly coloured element. Changing colours was explicitly out of scope.   |
| Increase card title size from 1.125rem to 1.25rem     | Preference. No evidence of a problem at any width, and the fixed budget for `anyComponentStyle` is comfortably met.                                                       |
| Add a subtle hover lift/shadow to cards               | Cards are not interactive (no click action), so a hover affordance would suggest affordance that does not exist — a usability argument against it, not just a preference. |
| Auto-focus the search box on load                     | Would move the caret on page load and can scroll the page on mobile; no measured benefit. Not a defect.                                                                   |

## 4. Possible false positives — checked and dismissed

| Claim that would be wrong                                  | Refutation                                                                                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "The status badge relies on colour alone"                  | The badge contains the text `Reviewed` / `Pending`; `document-card.spec.ts` asserts `textContent` **and** the class. Contrast 8.30 / 8.15.                                                  |
| "There is no visible focus style"                          | `styles.scss` defines `:focus-visible { outline: 2px solid var(--ft-color-primary); outline-offset: 2px }`, and the 1440/390 form screenshots show the focus ring on the title input.       |
| "Long titles break the card or cause horizontal scrolling" | Measured at 390/768/1440: no scroll overflow on `h3`, card or page; the badge stays inside the card.                                                                                        |
| "The mobile toolbar overflows"                             | Measured `scrollWidth === clientWidth` at 390 px; the toolbar wraps and the button goes full-width.                                                                                         |
| "The form pushes the list, causing layout shift"           | CLS measured at **0** across 3 cold loads (see `docs/performance-report.md`); the form is inserted above the list and is a user-initiated change, which is excluded from CLS by definition. |
| "Card type/date labels are unlabelled text"                | They are `dt`/`dd` pairs inside a `dl`, so they carry term/definition semantics rather than being loose spans.                                                                              |

## Outcome

- **1 objective defect fixed** (contradictory `Showing 0 of 0 documents` under a load error),
  with a red→green unit test.
- **0 accessibility regressions**; axe still reports zero WCAG 2.2 AA violations on all covered
  states and no control lost its 44 px target.
- **0 subjective changes made** — no redesign, no colour/font/layout structure changes, and all
  fixed UI strings used by the tests (`Search documents`, `Filter by type`, `Add document`,
  `Create document`, `Document title`, `Document type`, `Document date`, `Status`) are untouched.
- No new dependencies; `visual-qa/` is git-ignored.
