---
estimated_steps: 5
estimated_files: 34
---

# T01: Resolve all merge conflicts and restore green builds

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

33 source files contain unresolved merge conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>>`) from the M003/S01 commit that merged multiple M002 branches. `apps/web/package.json` is unparseable by turbo/pnpm, blocking all builds and tests. Every file follows the same pattern: multi-way merge markers where HEAD (the most recent version) already includes all prior work. Resolution strategy: for each file, keep the HEAD block and remove all conflict markers and older blocks. Then regenerate `pnpm-lock.yaml`.

## Steps

1. For each of the 33 conflicted files, resolve by keeping the HEAD version (the code between `<<<<<<< HEAD` and the first `=======`). Remove all conflict markers and non-HEAD blocks. Start with JSON files (`package.json`, `messages/*.json`) since they block `pnpm install`.
2. Run `pnpm install` to regenerate `pnpm-lock.yaml` from the resolved package.json files.
3. Verify no conflict markers remain: `grep -rl '<<<<<<' --include='*.ts' --include='*.json' --include='*.svelte' --include='*.js' . | grep -v node_modules` must return empty.
4. Run `pnpm turbo build` to verify builds pass across all packages.
5. Run `pnpm test --filter @repo/db` to verify all 203+ existing tests pass.

## Must-Haves

- [ ] All 33 files free of merge conflict markers
- [ ] `pnpm-lock.yaml` regenerated cleanly
- [ ] `pnpm turbo build` succeeds
- [ ] `pnpm test --filter @repo/db` passes 203+ tests with 0 failures

## Verification

- `grep -rl '<<<<<<' --include='*.ts' --include='*.json' --include='*.svelte' --include='*.js' . | grep -v node_modules | wc -l` returns 0
- `pnpm turbo build` exits 0
- `pnpm test --filter @repo/db` — all tests pass

## Inputs

- Research identified all 33 conflicted files (listed in S02-RESEARCH.md)
- Pattern: HEAD version is always correct (includes all prior work from M001 and M002 slices)
- `pnpm-lock.yaml` must be regenerated, not manually resolved

## Expected Output

- All 33 source files cleanly resolved
- `pnpm-lock.yaml` updated
- Green build and test suite as the baseline for all subsequent S02 tasks

## Observability Impact

This task is a build-restoration task, not a runtime feature. No runtime signals change. Build health is verified via `pnpm turbo build` exit code. Conflict marker absence verified via `grep -rl '<<<<<<' ... | grep -v node_modules | wc -l` returning 0.
