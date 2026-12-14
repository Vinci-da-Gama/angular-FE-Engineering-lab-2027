# Manual accessibility check — Document Review

Automated coverage cannot prove accessibility. axe-core only detects a subset of issues and
cannot judge reading order, whether a screen reader announcement makes sense, or keyboard
usability in practice. This file records the manual pass.

## What automation already covers

| Area                                                            | Automated coverage                                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| axe-core, WCAG 2.0/2.1/2.2 A+AA tags                            | `e2e/accessibility.spec.ts` — list, open form, validation errors, no-match state, 390px mobile list and form |
| Keyboard tab order through the form                             | `e2e/keyboard.spec.ts`                                                                                       |
| Enter opens the form / submits it                               | `e2e/keyboard.spec.ts`                                                                                       |
| Focus moves to the first invalid control                        | `e2e/keyboard.spec.ts`                                                                                       |
| Focus returns to the trigger after a successful submit          | `e2e/keyboard.spec.ts`                                                                                       |
| Label ↔ control association, `aria-invalid`, `aria-describedby` | `document-form.spec.ts`, `document-card.spec.ts`                                                             |
| Status conveyed by text, not colour alone                       | `document-card.spec.ts`                                                                                      |
| Server-rendered content without JavaScript                      | `e2e/ssr.spec.ts`                                                                                            |

Not covered by automation, and therefore covered below: landmark navigation, heading
structure as announced, list semantics as announced, live-region announcements, and the
shadow DOM of the custom element.

## Environment

|           |                                    |
| --------- | ---------------------------------- |
| macOS     | (record `sw_vers -productVersion`) |
| VoiceOver | (record version)                   |
| Safari    | (record version)                   |
| Chrome    | (record version)                   |

## Checklist

Status values: **Pass** / **Fail** / **Not performed**.

| #   | Check                                                                                                                   | Safari + VoiceOver | Chrome + VoiceOver |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------ |
| 1   | Rotor (`VO+U`) lists a **banner** landmark (the `header` with "FactTrail")                                              | Not performed      | Not performed      |
| 2   | Rotor lists a **main** landmark                                                                                         | Not performed      | Not performed      |
| 3   | Heading navigation finds a single `h1` "Document Review"                                                                | Not performed      | Not performed      |
| 4   | The document list announces "Documents, list, N items"                                                                  | Not performed      | Not performed      |
| 5   | Each card announces title, type, date (e.g. "Dec 14, 2026") and status                                                  | Not performed      | Not performed      |
| 6   | Opening the form: each field announces its correct label ("Document title", "Document type", "Document date", "Status") | Not performed      | Not performed      |
| 7   | The type and status selects announce their options and current value                                                    | Not performed      | Not performed      |
| 8   | Submitting the empty form announces the error text, and focus lands on the first invalid control                        | Not performed      | Not performed      |
| 9   | The results counter ("Showing n of m documents") is announced as a live status after searching                          | Not performed      | Not performed      |
| 10  | A failed create announces the `role="alert"` message and the form stays open with its values                            | Not performed      | Not performed      |
| 11  | After a successful submit focus returns to the "Add document" button                                                    | Not performed      | Not performed      |
| 12  | A `facttrail-document-badge` element's status text is readable through its shadow DOM                                   | Not performed      | Not performed      |

## How to run each check

1. Start the app: `pnpm mock:api` in one terminal, `pnpm dev` in another.
2. Open http://localhost:3600/documents.
3. Enable VoiceOver with `Command+F5`.
4. Use `VO+U` for the rotor, `VO+Left/Right` to move between elements, `VO+Space` to activate.
5. For check 12, run this in the DevTools console first:

   ```js
   const e = document.createElement('facttrail-document-badge');
   e.setAttribute('status', 'Reviewed');
   document.body.append(e);
   ```

6. To force the failure path (check 10), stop the mock API and copy the request to a route
   that returns 500, or use the DevTools **Network → Block request URL** feature for
   `/api/documents` on the POST only.

## Findings

No manual pass has been recorded yet. Automated results at the time of writing:

- axe-core (WCAG 2.2 AA tags) reports **zero violations** on all covered states.
- Keyboard tab order, Enter-to-open, Enter-to-submit and focus restoration pass in Chromium,
  Firefox and WebKit.

Known limitations to keep in mind while checking:

- `/documents` is server rendered, so the initial list is present before JavaScript loads.
  Screen reader behaviour during hydration has not been checked manually.
- The custom element is not used in the page templates; it is only reachable through the
  console, so check 12 is a one-off verification, not a flow a user goes through.
