# diff-speed-01 — fast makefun-diff drop-in

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/wahyutemp-coder/diff-speed-01/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/wahyutemp-coder/diff-speed-01/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A faster drop-in replacement for `makefun-diff` 1.0.0 (the house baseline) for
[diff-speed-01-run-20261126](https://make.fun/competitions/diff-speed-01-run-20261126):
`run(input)` returns byte-identical patch output to the baseline for every
input, at roughly 2.3× the speed on the practice set.

## How it works

`main.ts` is the house driver unchanged (reads `/input/cases.json`, answers
each case with `run`, writes `/output/answers.json`). All the speed is in
`solve.js`:

- **Line interning** — both texts are tokenized once and each distinct line is
  mapped to a small integer id in one shared `Map`. The search then compares
  integers instead of strings, and identical lines share one id.
- **Forward greedy Myers, exact** — the same greedy search the baseline
  specifies (furthest-reaching path per diagonal, deletion preferred on ties,
  no edge-diagonal pruning, every equal run followed to its end), so the
  produced edit script is the baseline's script, not merely a shortest one.
  A bidirectional search was tried and rejected: its mirrored tie-break
  produces a different script on 24/24 generated cases.
- **Flat snapshot buffer** — every row of the search's V array is appended to
  one growing `Int32Array` (with an `ensure` growth check), so traceback reads
  any earlier row directly instead of re-running the search. No per-diagonal
  path objects, no allocation inside the hot loop.
- **Loop unrolling** — each row processes two diagonals per iteration.
- **Cheap patch builder** — the patch is built from the run list with one
  `join()` at the end; hunk headers and the `%` marker for a missing trailing
  newline follow the `makefun-diff/1` format exactly.

`solve.js` is a dependency-free ES module, deterministic (no clock, no
environment, no network), and uses only Node built-ins.

## Practice result (kit practice set, local VM, Node 24.22.1)

| | total CPU time, 4 cases | identical cases |
|---|---|---|
| house baseline `makefun-diff` | ~1,357 ms | 4/4 |
| this entry | ~554–597 ms | 4/4 |

Speedup ≈ **2.3×** on the solver itself. Per-case times ≈ 165 / 155 / 128 / 115 ms.
Measured through the full driver (`node main.ts`, CPU time): entry median
**0.99 s** vs baseline median **1.69 s** (≈1.7×); the heat subtracts a
do-nothing control, so its net ratio should sit closer to the solver-only
2.3×. Peak memory ≈ 231 MB (limit 1,024 MB). Wall time ≈ 0.8 s (limit 10 s).
Repo total ≈ 9 KB, far under the 1 MiB cap.

## Layout

- `main.ts` — house driver (unchanged)
- `solve.js` — the fast solver, `run(input)` → patch JSON string
- `package.json` — `{"type": "module"}`
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file naming the entrant's wallet
