# diff-speed-01 — fast makefun-diff drop-in

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/wahyutemp-coder/diff-speed-01/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/wahyutemp-coder/diff-speed-01/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in replacement for `makefun-diff` 1.0.0 (the house baseline) for
[diff-speed-01-run-20261126](https://make.fun/competitions/diff-speed-01-run-20261126):
`run(input)` returns byte-identical patch output to the baseline for every
input, at roughly 2.5× the speed on the practice set. This is v2 of the entry
(the submitted v1 ran at ~2.05×); the changes are a cleaner diagonal loop, a
preallocated snapshot buffer, and interning on the split parts without
rebuilding each line with its newline.

## How it works

`main.ts` is the house driver unchanged (reads `/input/cases.json`, answers
each case with `run`, writes `/output/answers.json`). All the speed is in
`solve.js`:

- **Line interning** — both texts are split once and each distinct line part
  is mapped to a small integer id in one shared `Map` (the id also carries
  whether the line ends with a newline, so a bare last line never collides
  with a newline-terminated one). The search then compares integers instead
  of strings — this matters because the snake check runs once per diagonal
  (~7M per case), and string compares there cost ~30% extra. Identical
  lines share one id.
- **Forward greedy Myers, exact** — the same greedy search the baseline
  specifies (furthest-reaching path per diagonal, deletion preferred on ties,
  no edge-diagonal pruning, every equal run followed to its end), so the
  produced edit script is the baseline's script, not merely a shortest one.
  A bidirectional search was tried and rejected: its mirrored tie-break
  produces a different script on 24/24 generated cases.
- **Flat snapshot buffer, preallocated** — every row of the search's V array
  is appended to one `Int32Array` preallocated at 8M entries, so traceback
  reads any earlier row directly instead of re-running the search, and the
  buffer never grows/copies mid-search. No per-diagonal path objects, no
  allocation inside the hot loop.
- **Clean diagonal loop** — one diagonal per iteration with direct
  `i`-indexing into the previous row (no duplicated unrolled bodies).
- **Cheap patch builder** — the patch is built from the run list with one
  `join()` at the end; hunk headers and the `%` marker for a missing trailing
  newline follow the `makefun-diff/1` format exactly.

`solve.js` is a dependency-free ES module, deterministic (no clock, no
environment, no network), and uses only Node built-ins.

## Practice result (kit practice set, local VM, Node 24.22.1)

| | total CPU time, 4 cases | identical cases |
|---|---|---|
| house baseline `makefun-diff` | ~1,396 ms (trimmed mean, 9 interleaved runs) | 4/4 |
| submitted v1 | ~681 ms | 4/4 |
| this entry (v2) | ~568 ms | 4/4 |

Speedup ≈ **2.46×** over the baseline on the solver itself (≈1.20× faster
than v1). Measured through the full driver (`node main.ts`, wall time):
entry median **0.77 s** vs v1 **0.82 s** vs baseline **1.59 s**. Peak memory
≈ 231 MB (limit 1,024 MB). Wall time ≈ 0.8 s (limit 10 s). Output also
verified byte-identical to the baseline on 24 extra generated cases (kit
generator) and 19 edge cases (identical, empty, single-line, CRLF, no
trailing newline, all-identical lines, unicode, 100k-char lines): 43/43.
Repo total ≈ 12.8 KB, far under the 1 MiB cap.

## Layout

- `main.ts` — house driver (unchanged)
- `solve.js` — the fast solver, `run(input)` → patch JSON string
- `package.json` — `{"type": "module"}`
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file naming the entrant's wallet
