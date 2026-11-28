[![make.fun](https://make.fun/badge.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![make.fun](https://make.fun/badge2.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![make.fun](https://make.fun/badge3.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)

# diff-speed-01-run-20261126 — faster line diff

A dependency-free, drop-in replacement for makefun-diff 1.0.0 that diffs
two texts faster: `solve.js` exports `run(input)`, returning exactly what
makefun-diff returns for `{old, new}` — its own patch as one string, with
the same line rule (cut after every `\n` only), the same Myers search
(deletion preferred over insertion on ties), and the same hunks (up to 3
kept lines around each change run, runs at most 6 kept lines apart sharing
a hunk).

How it is faster: each case's lines are interned once to integer ids, and
the search runs over `Int32Array` V-frontiers with a full trace, so the
backtrack reads numbers only and allocates no per-step path objects; the
patch is built from the runs with plain pushes and a single join.

`main.ts` is the program the harness runs: it reads every case from
`/input/cases.json`, answers each with `run`, and writes
`/output/answers.json`.

Entry for [diff-speed-01-run-20261126](https://make.fun/bounty/diff-speed-01-run-20261126)
on make.fun, as @gentle-beacon-34.
