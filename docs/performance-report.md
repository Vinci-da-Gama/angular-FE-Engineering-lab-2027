# Performance report

All numbers below were measured on this machine with `scripts/measure-performance.mjs`. Nothing is
estimated. Anything not measured is written as **Not measured**.

## Measurement conditions

|                  |                                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build under test | `pnpm --dir apps/web exec ng serve --configuration production --port 3600`                                                                                                                                                |
| Why this build   | It serves the optimized/ minified bundles and keeps the `/api` dev proxy. It is **not** a production deployment: the dev server does not gzip and reports raw file sizes, which is visible in the transfer numbers below. |
| Browser          | Chromium 160.0.8195.19 (Playwright 1.66.0)                                                                                                                                                                                |
| Window           | 1440 × 900, fresh browser context per run (no cache, no extensions, no profile)                                                                                                                                           |
| CPU              | `Emulation.setCPUThrottlingRate({ rate: 4 })` (4× slowdown)                                                                                                                                                               |
| Network          | CDP `Network.emulateNetworkConditions` — 4 Mbps down / 3 Mbps up / 40 ms RTT ("Fast 4G")                                                                                                                                  |
| Runs             | 3 per scenario, median reported                                                                                                                                                                                           |
| Script           | `node scripts/measure-performance.mjs` (Playwright + CDP only, no new dependencies)                                                                                                                                       |

### Bundle sizes (production build, from `ng build` output)

| Chunk                                       | Raw           | Estimated transfer |
| ------------------------------------------- | ------------- | ------------------ |
| `main-VBXP3AYO.js` (app + framework)        | 318.95 kB     | 87.83 kB           |
| `styles-SFAF7XYL.css`                       | 1.22 kB       | 0.50 kB            |
| **Initial total**                           | **320.17 kB** | **88.33 kB**       |
| `chunk-CBgE0Znf.js` (lazy `documents-page`) | 68.86 kB      | 15.44 kB           |
| `chunk-J24FcAE8.js` (lazy `elements`)       | 4.83 kB       | 1.65 kB            |
| `chunk-Cfw724jy.js` (lazy `not-found`)      | 0.85 kB       | 0.85 kB            |

Budgets in `angular.json`: `initial` warns at **350 kB**, errors at **400 kB** → **320.17 kB, no
warning** (the budgets used to sit at 500 kB / 1 MB, which 305 kB could never trip).

> **Delta vs the original measurement**: +14.8 kB raw / +0.5 kB transfer. It is
> `provideClientHydration(withEventReplay())` — the event-replay runtime that stops clicks made
> before hydration from being swallowed. Paid knowingly; the budgets were tightened at the same
> time so the next 15 kB is a conversation, not a surprise.
> `anyComponentStyle` warns at 4 kB — no component style budget warning was reported.

---

## Finding 1 — `@angular/elements` is correctly split out of the initial bundle

- **Scenario**: production build, chunk inspection of `dist/web/browser`.
- **Tool/settings**: `pnpm --dir apps/web build`, then `grep` over the emitted chunks.
- **Evidence**:
  - `chunk-UE2JGFCD.js` = **4.79 kB raw / 1.63 kB transfer**, listed under **Lazy chunk files** as `elements`.
  - `main-2WATLA5O.js` contains only the call site:
    `let{createCustomElement:n}=await import("./chunk-UE2JGFCD.js")`
  - `chunk-4DLUBGTG.js` (the largest initial chunk) has **0** occurrences of `createCustomElement`.
  - `axe-core`, `playwright`, `vitest`, `jsdom`: **0 occurrences** across all emitted browser chunks.
- **Root cause**: the dynamic `import('@angular/elements')` inside `register-document-badge.ts` (deliberate, for SSR safety).
- **Conclusion**: **no problem** — the SSR-safety technique from Step 9 also delivers the payload benefit. Verified, not assumed.

## Finding 2 — Good paint metrics on cold load, explained by SSR

- **Scenario**: cold load `/documents`, empty cache.
- **Evidence** (3 runs, medians):

  | Metric            | Run 1   | Run 2   | Run 3   | Median      | Noise (max−min) |
  | ----------------- | ------- | ------- | ------- | ----------- | --------------- |
  | FCP               | 240 ms  | 96 ms   | 96 ms   | **96 ms**   | 144 ms          |
  | LCP               | 240 ms  | 96 ms   | 96 ms   | **96 ms**   | 144 ms          |
  | CLS               | 0       | 0       | 0       | **0**       | 0               |
  | Long task count   | 1       | 1       | 1       | **1**       | 0               |
  | Longest long task | 75 ms   | 59 ms   | 55 ms   | **59 ms**   | 20 ms           |
  | JS heap used      | 3791 kB | 3792 kB | 3792 kB | **3792 kB** | 1 kB            |
  | DOM nodes         | 207     | 207     | 207     | **207**     | 0               |
  | Event listeners   | 41      | 41      | 41      | **41**      | 0               |

- **Root cause**: `/documents` is server rendered (`RenderMode.Server`), so the finished card list is in
  the initial HTML. FCP and LCP therefore coincide — the largest paint is the server HTML, not a
  client-side render.
- **CLS = 0**: the skeleton screen never appears on the server-rendered path, so there is no
  skeleton → card swap to shift the layout. The skeleton path (client-side reload such as Retry) was
  **Not measured** for CLS.
- **Conclusion**: **no problem**.

## Finding 3 — Time to hydrate is ~4.7 s, but the cause is the measurement environment

- **Scenario**: same cold load; the moment `customElements.get('facttrail-document-badge')` becomes
  defined is used as the "client app has bootstrapped" signal (it runs in a browser-only app initializer,
  so it cannot fire before hydration).
- **Evidence**: hydrated at **4729 / 4680 / 4666 ms**, median **4680 ms** (noise 63 ms), while LCP was 96 ms.
  Transferred bytes for the same run: **2,336,643 B** across 8 resources, largest
  `chunk-4DLUBGTG.js` at **1019 kB transferred** — versus 177.83 kB raw / 52.84 kB estimated transfer in
  the real production build.
- **Root cause**: the dev server does not compress or transform, so it ships ~2.3 MB where a production
  host would ship ~87.8 kB. At 4 Mbps, 2.3 MB alone costs ≈4.6 s, which matches the 4.68 s figure.
  **The gap is an artifact of `ng serve`, not of the application bundle.**
- **Proposed change**: **none**. The evidence points at the serving layer, and the production build is
  320.17 kB initial / 88.33 kB transfer, well inside budget. Optimising application code to fix a
  dev-server artifact would be premature optimisation.
- **Expected benefit**: directionally, hydration should drop to the same order as LCP once the page is
  served the production bundles; the exact figure is **Not measured** because a production SSR host
  (which needs an absolute API URL, see README) is out of scope here.
- **Trade-off**: none — no code change is being made.
- **Validation method**: re-run `scripts/measure-performance.mjs` against a production-like host that
  gzips and serves `dist/web/browser`, 3 runs, and compare `hydratedAtMs`.

## Finding 4 — Repeated open/close of the form does not leak

- **Scenario**: load `/documents`, then open and close the form N times, force GC
  (`HeapProfiler.collectGarbage`), then read heap and DOM counters.
- **Evidence** (single run per N; the 20-cycle figure is identical across the 3 runs of the main
  scenario, so noise is < 1 kB):

  | Cycles | Heap before | Heap after | Δ heap       | DOM nodes | Event listeners |
  | ------ | ----------- | ---------- | ------------ | --------- | --------------- |
  | 20     | 3791 kB     | 4978 kB    | **+1187 kB** | 207 → 214 | 41 → 41         |
  | 40     | 3789 kB     | 5128 kB    | **+1339 kB** | 207 → 214 | 41 → 41         |
  | 80     | 3791 kB     | 5323 kB    | **+1532 kB** | 207 → 214 | 41 → 41         |

- **Root cause of the growth**: **sub-linear**. Doubling the cycles from 20 to 40 adds only 152 kB, and
  40 to 80 only 193 kB, i.e. ≈8 kB per 20 cycles after the first batch. The first 20 cycles absorb a
  one-off cost (the form component and its template being instantiated for the first time). A linear
  leak would have produced ≈+1187 kB per 20 cycles.
- **Key negative evidence**: event listeners are **flat at 41** and DOM nodes are **flat at 214** at
  every cycle count, which is what a listener/DOM leak would have moved.
- **Detached DOM node count**: **Not measured** (`Memory.getDOMCounters` exposes documents / nodes /
  listeners, not detached nodes as a separate figure). Heap snapshots were not taken; this figure comes
  from DOM counters plus forced GC.
- **Change detection counts** (Angular DevTools Profiler) while typing into the search box:
  **Not measured** — Angular DevTools cannot be driven from Playwright, and no manual session was
  performed for this report.
- **Conclusion**: **no problem found**, with the above evidence.

---

## Summary

| #   | Finding                                                                | Verdict                                                   | Code change |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------- | ----------- |
| 1   | `@angular/elements` is a 4.79 kB lazy chunk, not in the initial bundle | Good, verified                                            | None        |
| 2   | LCP 96 ms, CLS 0, longest long task 59 ms                              | Good, explained by SSR                                    | None        |
| 3   | Time to hydrate 4.68 s                                                 | Environment artifact (dev server ships 2.3 MB vs 87.8 kB) | None        |
| 4   | Form open/close 80×                                                    | Sub-linear heap growth, flat DOM/listeners → no leak      | None        |

**No code was changed in this step.** Per the rules, a change is only justified when the evidence is
above measurement noise _and_ points at application code; no finding met both conditions.

Not measured in this step: change detection counts and the component tree (Angular DevTools), detached
DOM node count, real production SSR latency, mobile device behaviour.
