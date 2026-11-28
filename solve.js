// diff-speed: a faster drop-in for makefun-diff 1.0.0.
//
// run(input) returns makefun-diff 1.0.0's patch of { old, new } as one
// string: lines cut after every "\n" only, the common prefix kept, then the
// common suffix of what is left, between them Myers's greedy search keeping
// on each diagonal the path furthest into the old text, the deletion
// preferred over the insertion on ties, never past either text's end, no
// edge-diagonal pruning, every run of equal lines followed fully, the first
// path to reach both ends being the script; then hunks of up to 3 kept
// lines around each change run, runs at most 6 kept lines apart sharing a
// hunk, deletions listed before insertions.
//
// How it is faster than the house baseline (which builds a linked list of
// path objects, one object per edit step, and re-slices its lines with
// split): each case's lines are interned once to integer ids, and the
// search runs over Int32Array V-frontiers with a full trace, so the
// backtrack reads numbers only and allocates no per-step objects; the
// patch is built from the runs with plain pushes and a single join.

// Design notes (measured on the practice set, this box): the search's cost
// is its ~7M cell iterations (99.9% of snakes are length 0), so the wins
// are the typed-array frontier and the number-free backtrack, not the
// snake. Tried and rejected: one flat trace array (slower, 701 vs 426 ms
// for 4 cases — the 67 MB zero-fill and worse locality lose); padded rows
// with a 1e9 sentinel (slower, and the single-bounds snake it enables is
// slower too, since V8 cannot prove the second access in-bounds); a
// diagonal prune from a greedy upper bound on the edit distance (both an
// earliest-match and a banded greedy collapse on this data's repeated
// lines — bounds of 20k-60k against a true distance near 3,800 — so the
// prune never bites); unique-line anchors (unsafe: a unique line inside a
// moved block is deleted and re-inserted by the reference's own script).
// The code below is the fastest of the measured variants.

/** The op codes of a run: a kept, a deleted, an inserted line. */
const KEEP = 0;
const DELETE = 1;
const INSERT = 2;

/** The patch's first word, and the kept lines a hunk shows around a run. */
const FORMAT = 'makefun-diff/1';
const CONTEXT = 3;

/**
 * One text's lines, each with its "\n" (the last one without, when the text
 * does not end in one), and the same lines interned to integer ids through
 * `map`, shared by both texts of a case so equal lines share one id.
 */
function internLines(text, map) {
  const lines = [];
  const ids = [];
  const len = text.length;
  let start = 0;
  while (start < len) {
    const nl = text.indexOf('\n', start);
    const line = nl === -1 ? text.slice(start) : text.slice(start, nl + 1);
    lines.push(line);
    let id = map.get(line);
    if (id === undefined) {
      id = map.size;
      map.set(line, id);
    }
    ids.push(id);
    start = nl === -1 ? len : nl + 1;
  }
  return { lines, ids: Int32Array.from(ids) };
}

/**
 * The runs of the edit script of A into B (Int32Arrays of interned ids, of
 * lengths N and M): [{ kind, count }], in order, by the header's rule.
 * The search keeps every V-frontier as an Int32Array row (row d holds, for
 * each diagonal k, the furthest old-lines-consumed x after its snake, or -1
 * when no path of d edits reaches that diagonal); the backtrack then reads
 * only those numbers, so no path object is ever built.
 */
function editRuns(A, B, N, M) {
  if (N === 0 && M === 0) return [];
  const trace = [];

  // d = 0: the snake from the first lines, diagonal 0.
  let row = new Int32Array(1);
  let x = 0;
  while (x < N && x < M && A[x] === B[x]) x++;
  row[0] = x;
  trace.push(row);
  let dEnd = 0;
  let kEnd = 0;

  if (x !== N || x !== M) {
    search: for (let d = 1; d <= N + M; d++) {
      const prev = trace[d - 1];
      const prevLen = prev.length; // 2d - 1
      const cur = new Int32Array(2 * d + 1);
      for (let k = -d; k <= d; k += 2) {
        // Row index j is k + d, so the (d-1)-paths sit at j - 2 (k - 1)
        // and j (k + 1); only even j are ever written or read.
        const j = k + d;
        // The deletion's path is the (d-1)-path on k-1, at prev index j-2;
        // the insertion's is the (d-1)-path on k+1, at prev index j.
        const xDel = j - 2 >= 0 ? prev[j - 2] : -1;
        const xIns = j < prevLen ? prev[j] : -1;
        // A move past either text's end is no candidate.
        const delValid = xDel >= 0 && xDel < N;
        const insValid = xIns >= 0 && xIns - (k + 1) < M;
        if (!delValid && !insValid) {
          cur[j] = -1;
          continue;
        }
        // The candidate further into the old text, the deletion on a tie:
        // byDeletion is the deletion path's x, byInsertion the insertion
        // path's x less one (its oldPos), so this compares the two
        // resulting x values with the deletion winning ties.
        const byDel = delValid ? xDel : -2;
        const byIns = insValid ? xIns - 1 : -2;
        let xx = byDel >= byIns ? xDel + 1 : xIns;
        let yy = xx - k;
        // Every run of equal lines followed fully.
        while (xx < N && yy < M && A[xx] === B[yy]) {
          xx++;
          yy++;
        }
        cur[j] = xx;
        if (xx === N && yy === M) {
          dEnd = d;
          kEnd = k;
          trace.push(cur);
          break search;
        }
      }
      trace.push(cur);
    }
    // The loop only leaves by the break above, with dEnd set; reaching
    // here with dEnd still 0 means no path reached both ends.
    if (dEnd === 0) throw new Error('makefun-diff: the search ended without reaching both ends');
  }

  // Backtrack from (dEnd, kEnd): at each level the level's snake length is
  // the frontier's x less the landing x of the edit the rule chose, and the
  // landing x is read from the previous row, so no line is compared here.
  const rev = [];
  const pushRev = (kind, count) => {
    if (count <= 0) return;
    const last = rev[rev.length - 1];
    if (last !== undefined && last.kind === kind) last.count += count;
    else rev.push({ kind, count });
  };
  let d = dEnd;
  let k = kEnd;
  x = N;
  while (d > 0) {
    const prev = trace[d - 1];
    const delIdx = k + d - 2;
    const insIdx = k + d;
    const xDel = delIdx >= 0 && delIdx < prev.length ? prev[delIdx] : -1;
    const xIns = insIdx >= 0 && insIdx < prev.length ? prev[insIdx] : -1;
    const delValid = xDel >= 0 && xDel < N;
    const insValid = xIns >= 0 && xIns - (k + 1) < M;
    const byDel = delValid ? xDel : -2;
    const byIns = insValid ? xIns - 1 : -2;
    let xLand;
    let kind;
    if (byDel >= byIns) {
      xLand = xDel + 1;
      kind = DELETE;
    } else {
      xLand = xIns;
      kind = INSERT;
    }
    pushRev(KEEP, x - xLand);
    pushRev(kind, 1);
    if (kind === DELETE) {
      x = xDel;
      k = k - 1;
    } else {
      x = xIns;
      k = k + 1;
    }
    d--;
  }
  pushRev(KEEP, trace[0][0]);
  rev.reverse();
  return rev;
}

/** A line as the patch writes it: its op, the line, a newline, and "%" on a line of its own when it had none. */
function written(op, line) {
  return line.endsWith('\n') ? op + line : op + line + '\n%\n';
}

/** makefun-diff 1.0.0's patch of input.old into input.new. */
export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  // One shared intern table per case, so the ids compare across the texts.
  const map = new Map();
  const oldT = internLines(input.old, map);
  const newT = internLines(input.new, map);
  const a = oldT.lines;
  const b = newT.lines;
  const aIds = oldT.ids;
  const bIds = newT.ids;
  const n = a.length;
  const m = b.length;

  // The common prefix, then the common suffix of what is left.
  let prefix = 0;
  while (prefix < n && prefix < m && aIds[prefix] === bIds[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && aIds[n - 1 - suffix] === bIds[m - 1 - suffix]) suffix++;

  const mid = editRuns(
    aIds.subarray(prefix, n - suffix),
    bIds.subarray(prefix, m - suffix),
    n - prefix - suffix,
    m - prefix - suffix,
  );
  const runs = [];
  const pushRun = (kind, count) => {
    if (count <= 0) return;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.kind === kind) last.count += count;
    else runs.push({ kind, count });
  };
  pushRun(KEEP, prefix);
  for (const r of mid) pushRun(r.kind, r.count);
  pushRun(KEEP, suffix);

  // The change runs: each a stretch of deletions and insertions between two kept lines, at old line o and new line p.
  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) {
      o += r.count;
      p += r.count;
      continue;
    }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) {
      c.dels += r.count;
      o += r.count;
      deleted += r.count;
    } else {
      c.ins += r.count;
      p += r.count;
      inserted += r.count;
    }
  }

  // The hunks: change runs at most 2 * CONTEXT kept lines apart share one.
  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`${FORMAT} old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) out.push(written('=', a[at]));
      for (let i = 0; i < c.dels; i++) out.push(written('-', a[c.o + i]));
      for (let i = 0; i < c.ins; i++) out.push(written('+', b[c.p + i]));
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) out.push(written('=', a[at]));
  }
  return out.join('');
}
