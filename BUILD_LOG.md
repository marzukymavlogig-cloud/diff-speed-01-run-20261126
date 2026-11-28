# diff-speed-01-run-20261126 — BUILD LOG

Bounty: diff-speed-01-run-20261126 — "Diff two texts faster, 27 November 2026"
Prize: $100 total (10 places × $10). Free entry, transcript-bundle gate.
Deadline: Sun 30 Nov 2026 13:07 WIB (2026-11-29T06:07:00Z). Opens 2026-11-27T06:07:00Z.
Account: @gentle-beacon-34. Standing approval 21 Nov 12:58 WIB: "pastikan langsung entry dan submit jika ada yang baru, langsung saya approve tanpa menunggu approve saya".
Coordinator session: 09699626-304a-44e0-8310-f0efb900c5de (dispatched 28 Nov ~10:57 WIB).

## Gates (verified 28 Nov ~09:35 WIB by daily scan)
- entryFeeUsd null (FREE), transcript-bundle gate (NOT sealed recording), quota can_submit true, entries_made 0.
- Kit downloaded from https://make.fun/c/diff-speed-01-run-20261126/kit ; all 31 files verify against the official manifest hashes (kit-manifest.json).
- Docker NOT available on this machine — grade-local must use --driver process (as csv-reader did).

## Kit facts (RULES.txt)
- Entry: solve.js (ES module, run(input) returns makefun-diff 1.0.0's exact patch as one JSON string) + main.ts (reads /input/cases.json, answers each with run, writes /output/answers.json). Node 22, no installs, repo ≤ 1 MiB.
- Exact spec: lines split on \n only (\r part of line); common prefix kept, common suffix kept; Myers greedy between them, deletion preferred over insertion on ties, no edge-diagonal pruning, runs of equal lines followed fully; hunk context 3, runs ≤6 kept lines apart share a hunk; % lines for missing trailing newline; identical texts = header line alone.
- Practice set: 4 cases in kit/practice. Scored set drawn from drand round 34376552 at final phase.
- Reward needs CPU time faster than house baseline makefun-diff 1.0.0 at 95% confidence (one-sided, repeated timed runs). Only entries passing every case are timed; top 42 fastest are contenders.
- Wall budget 10 s per run, 1 CPU, 1024 MB. Baseline main.ts sets --no-incremental-marking; an entry may tune V8 flags the same way.
- Scores seen in the public listing are CPU times in ns (lower is better); best submitted entries so far ~640k–1,000,000 ns per set.

## Build status
- Builder spawned 28 Nov ~11:00 WIB (see below).

## Build (builder subagent 7e5a05e0-f55a-4f49-8540-3795ed6a7842, 28 Nov ~11:00–11:40 WIB)
- Read RULES.txt in full, kit/baselines/makefun-diff/{main.ts, solve.js, vendor/makefun-diff/index.js} (the reference header states the exact rule), the generator (kit/program/generator/subject/diff-pairs.mjs) for case shape, and the csv-reader BUILD_LOG.md (design only).
- Case shape: 20k–40k lines per text, 1,200–2,000 changed lines, edit distance d ≈ 3,500–4,000 per case. House baseline ≈ 390–500 ms/case (~1.9 s per 4-case set).
- `solve.js` (10,656 bytes) — dependency-free ES module, written in this session across several messages with a second-pass revision (labeled-break loop control + design notes). Own Myers, no jsdiff/diff-fast/public diff library:
  - Lines interned once per case to integer ids (one Map shared by both texts, so equal lines share an id; per-case only, nothing cached across cases). Line splitting by indexOf loops (no split()).
  - Common prefix/suffix trim on the id arrays, then Myers on the middle slices.
  - Forward search over Int32Array V-frontiers, one row per d (row d holds, for each diagonal k, the furthest old-lines-consumed x after its snake, or -1 when no path of d edits reaches it). Deletion preferred over insertion on ties (compares the two resulting x values, deletion winning ties — jsdiff's insertion tie-break is NOT used). No edge-diagonal pruning, no move past either text's end, every equal run followed fully. First k (ascending) to reach both ends at minimal d is the script.
  - Backtrack reads only V numbers (no path objects, no line compares while unwinding): at each level the snake length is the frontier's x less the landing x of the edit the rule chose. Runs built in reverse, then the reference's change-run/hunk/header formatting (context 3, runs ≤6 kept lines apart share a hunk, deletions before insertions, `%` lines, identical texts = header alone).
  - Measured rejections (kept in solve.js design notes): one flat trace array (slower, 701 vs 426 ms/4 cases); padded rows with a 1e9 sentinel (slower); diagonal pruning from a greedy upper bound (earliest-match and banded greedies both collapse on this data's repeated lines — bounds of 20k–60k vs true d ≈ 3,800 — so the prune never bites); unique-line anchors (unsafe: a unique line inside a moved block is deleted and re-inserted by the reference's own script). An early indexing bug (row index `j` incremented by 1 while `k` stepped by 2) was caught by the edge-case suite and fixed; the practice cases were initially compared against the wrong expected.json shape (`.cases[i].output`, not a bare array) — fixed in the test, not the code.
- `main.ts` (1,393 bytes) — follows the kit baseline's driver shape exactly (reads /input/cases.json, answers each with run, writes /output/answers.json, --no-incremental-marking set before importing solve.js).
- `README.md` (1,349 bytes) — 3 live make.fun badges (badge.svg/badge2.svg/badge3.svg format from the csv-reader template) + bounty link https://make.fun/bounty/diff-speed-01-run-20261126.
- No git init / repo / push — that is the coordinator's job (`makefun init` + bundle + submit). Workdir totals 13,398 bytes for the three deliverables, far under the 1 MiB cap.

## Correctness (local, vs makefun-diff 1.0.0)
- Practice set: 4/4 exact match vs kit/practice/reference/expected.json (and 4/4 via the main.ts driver end-to-end).
- 35 hand-written edge cases, all exact: empty old, empty new, both empty, identical texts, single line no trailing newline both sides, one side missing trailing newline (both ways), lines differing only by trailing newline, CRLF lines, CRLF losing its \r, \r alone in lines, one empty line vs many, all lines changed, repeated lines, repeated runs grown/shrunk, large identical prefix/suffix with small middle change, swap, double, insert/delete at start/end, blank lines, single \n vs empty, long equal prefix (500 lines) with last-line change, moved block, three tie-break cases.
- Fuzz vs the reference: 3,000/3,000 small random cases (repeated lines, \r, missing newlines) and 60/60 generator-like cases (~1,500–3,000 lines, 5% point edits, moved blocks, CRLF, bare endings) — all exact.
- Determinism: main.ts run twice on the practice input gives byte-identical answers.json.

## Speed (local, this shared box — CPU is noisy, so trimmed/median figures are the honest ones)
- Interleaved benchmark, 9 rounds, practice set (4 cases, ~4.0 MB total): mine median 512.0 ms / trimmed 514.4 ms per set; house baseline median 1,683.8 ms / trimmed 1,678.2 ms → speedup 3.29x median, 3.26x trimmed.
- Per-case medians (5 rounds): g-0001 125.1 vs 429.5 ms (3.43x), g-0002 124.6 vs 444.5 ms (3.57x), g-0003 101.0 vs 384.0 ms (3.80x), g-0004 105.0 vs 415.7 ms (3.96x).
- Profile: interning ~20–40 ms/case; the Myers search dominates (~7M cell iterations/case, 99.9% of snakes length 0). Baseline reference measured ~390–500 ms/case alone.
- Verdict: convincingly beats the baseline (≥2x target met at ~3.3x) — proceed to repo/bundle/submit.

## Official grade (kit grade-local, --driver process, 28 Nov ~11:35 WIB)
- Command: `node cli/makefun.mjs grade-local --kit . --bot <workdir> --driver process` (from inside kit/).
- Kit verified 31 files. Practice instance 60e948434f4d3bb385b22e4dacf6be5a3cb4d0741d004fb13da9dba1d779a174 (drand round 34285379).
- scores: {"cases_passed":4,"cases_total":4,"passed":1} — all 4 practice cases pass; checks 4 of 4.
- eligible: ranked yes, prize yes, efficiency no (cost_unpriced — expected locally, no usage rows yet).
- L1 regrade reproduced byte for byte. result_sha256 d15daa569e4d4793eae2636e2bad98620a521fe3f54f11dbb6905a4903f58800 (cannot equal the server's: local Node v24.22.1 vs server harness Node v26.13.1 — expected, not a failure).
- Note: grade-local prints no cpu_us on the process driver here; the timing evidence is the interleaved benchmark above.

## Status: BUILT, graded, ready for coordinator
- solve.js + main.ts + README.md are final in ~/workspace/makefun/diff-speed-01-run-20261126/ (no LICENSE / .makefun yet — coordinator creates the repo with `makefun init`).
- No fresh prompt-injection notice hit any step in this build. No API key or keypair material anywhere in the entry.
- Remaining (coordinator, NOT builder): `makefun init` in a fresh repo, commit, kit check with transcripts bundle, submit before Sun 30 Nov 2026 13:07 WIB.

## Coordinator — repo (28 Nov ~11:35 WIB)
- Repo created public via gh CLI: https://github.com/marzukymavlogig-cloud/diff-speed-01-run-20261126 (created after opening).
- `makefun init --license MIT --keypair ~/workspace/makefun/makefun-keypair.json` in the workdir (entry files moved aside first, then restored): anchor `makefun anchor 7096c7239b8ed34c374753b6c19fc60c906b61ce round 34345681`, wallet BM3T3KY7xJfnZ387fAWP4S7fFxAqdg8nB1xuZR2oy5hR. History: 7096c72 anchor root (.makefun/freshness.json alone) → 75dace9 LICENSE MIT. .makefun/owner.json added with the anchor wallet (same value as freshness.json).
- One execution-risk notice attached to the init exec result — covered by the standing approval, continued past it. No prompt-injection notice at any step so far.
