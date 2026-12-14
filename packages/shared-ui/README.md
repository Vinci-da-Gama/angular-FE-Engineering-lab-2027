# @fe-lab/shared-ui

Workspace skeleton. The package is wired into the pnpm workspace (`pnpm-workspace.yaml`),
but **no components have been migrated into it yet** — everything currently lives in
`apps/web/src/app/`.

It has no `exports`/`types` entry points on purpose: adding them before there is source to
point at would only document a lie.

The two natural first candidates to move here are `apps/web/src/app/elements/document-badge.ts`
(self-contained, Shadow DOM, already framework-agnostic in shape) and
`apps/web/src/app/features/documents/document-card.ts`. Both are listed as a known limitation
in the root README.
