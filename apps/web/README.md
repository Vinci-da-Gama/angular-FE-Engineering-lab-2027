# apps/web

The Angular 22 application for this monorepo — SSR, SignalStore state, typed API boundary.

> This package is not driven by `ng` directly. Run everything from the repository root so the
> pinned pnpm version and the workspace scripts apply:

```bash
pnpm mock:api   # terminal 1 → mock API on :3700
pnpm dev        # terminal 2 → dev server on :3600/documents
pnpm test       # unit + integration tests (Vitest)
pnpm build      # production build with SSR
```

See the [root README](../../README.md) for architecture, the API contract, the accessibility work
and the measured numbers, and [`docs/architecture.md`](../../docs/architecture.md) for the reasoning
behind each decision.
