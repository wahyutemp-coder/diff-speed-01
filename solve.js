// v1: forward greedy Myers (same rule as makefun-diff), Int32Array V + flat snapshots, traceback.
export function run(input) {
  const a = tokenize(input.old);
  const b = tokenize(input.new);
  const n = a.length, m = b.length;
  const bareA = n > 0 && !input.old.endsWith('\n');
  const bareB = m > 0 && !input.new.endsWith('\n');
  // intern lines to integer ids (shared map): search then compares ints, not strings
  const map = new Map();
  let nid = 0;
  const ai = new Int32Array(n), bi = new Int32Array(m);
  for (let i = 0; i < n; i++) { let id = map.get(a[i]); if (id === undefined) { id = nid++; map.set(a[i], id); } ai[i] = id * 2 + (i < n - 1 || !bareA ? 1 : 0); }
  for (let i = 0; i < m; i++) { let id = map.get(b[i]); if (id === undefined) { id = nid++; map.set(b[i], id); } bi[i] = id * 2 + (i < m - 1 || !bareB ? 1 : 0); }
  let prefix = 0;
  while (prefix < n && prefix < m && ai[prefix] === bi[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && ai[n - 1 - suffix] === bi[m - 1 - suffix]) suffix++;
  const runs = editRuns(ai.subarray(prefix, n - suffix), bi.subarray(prefix, m - suffix));
  if (prefix > 0) runs.unshift({ kind: '=', count: prefix });
  if (suffix > 0) runs.push({ kind: '=', count: suffix });
  return patch(a, b, runs, bareA, bareB);
}
function tokenize(text) {
  const parts = text.split('\n');
  if (parts[parts.length - 1] === '') parts.pop();
  return parts;
}
function editRuns(a, b) {
  const N = a.length, M = b.length;
  if (N === 0 && M === 0) return [];
  const maxD = N + M;
  // flat snapshot buffer: row d occupies starts[d] .. starts[d]+d (only k with k+d even, stored compactly)
  let buf = new Int32Array(1 << 23);
  let bufLen = 0;
  const starts = [];
  const ensure = (need) => { if (bufLen + need > buf.length) { const nb = new Int32Array(buf.length * 2); nb.set(buf); buf = nb; } };
  let x = 0;
  while (x < N && x < M && a[x] === b[x]) x++;
  ensure(1); buf[bufLen] = x; starts.push(bufLen); bufLen += 1;
  if (x >= N && x >= M) return [{ kind: '=', count: x }];
  let D = -1, kf = 0;
  outer: for (let d = 1; d <= maxD; d++) {
    const start = bufLen;
    ensure(d + 1);
    const prevStart = starts[d - 1];
    for (let i = 0; i <= d; i++) {
      const k = -d + (i << 1);
      const rm = i > 0 ? buf[prevStart + i - 1] : -1;
      const ad = i < d ? buf[prevStart + i] : -1;
      let xx;
      if (rm < 0 || rm >= N) {
        if (ad < 0 || ad - k > M) { buf[bufLen++] = -1; continue; }
        xx = ad;
      } else if (ad < 0 || ad - k > M) {
        xx = rm + 1;
      } else {
        const byD = rm + 1;
        xx = byD >= ad ? byD : ad;
      }
      let y = xx - k;
      while (xx < N && y < M && a[xx] === b[y]) { xx++; y++; }
      buf[bufLen++] = xx;
      if (xx >= N && y >= M) { D = d; kf = k; break outer; }
    }
    starts.push(start);
  }
  // traceback: runs in reverse
  const rev = [];
  let k = kf, xx = N;
  for (let d = D; d >= 1; d--) {
    const rowPrev = starts[d - 1];
    const getV = (dd, kk) => (kk < -dd || kk > dd || ((kk + dd) & 1) !== 0) ? -1 : buf[starts[dd] + (kk + dd) / 2];
    const rm = getV(d - 1, k - 1), ad = getV(d - 1, k + 1);
    const canR = rm >= 0 && rm < N;
    const canA = ad >= 0 && (ad - k) <= M;
    const byD = canR ? rm + 1 : -2;
    const byI = canA ? ad : -2;
    const del = byD >= byI;
    const xPrev = del ? rm : ad;
    const xEdit = del ? rm + 1 : ad;
    const snake = xx - xEdit;
    if (snake > 0) rev.push({ kind: '=', count: snake });
    rev.push({ kind: del ? '-' : '+', count: 1 });
    xx = xPrev;
    k = del ? k - 1 : k + 1;
  }
  if (xx > 0) rev.push({ kind: '=', count: xx });
  rev.reverse();
  const runs = [];
  for (const r of rev) {
    const last = runs[runs.length - 1];
    if (last && last.kind === r.kind) last.count += r.count;
    else runs.push({ kind: r.kind, count: r.count });
  }
  return runs;
}
const CONTEXT = 3;
function written(out, op, part, hasNL) {
  if (hasNL) out.push(op, part, '\n');
  else out.push(op, part, '\n%\n');
}
function patch(a, b, runs, bareA, bareB) {
  const n = a.length, m = b.length;
  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (const r of runs) {
    if (r.kind === '=') { o += r.count; p += r.count; continue; }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) { c = { o, p, dels: 0, ins: 0 }; changes.push(c); }
    if (r.kind === '-') { c.dels += r.count; o += r.count; deleted += r.count; }
    else { c.ins += r.count; p += r.count; inserted += r.count; }
  }
  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0], last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) written(out, '=', a[at], at < n - 1 || !bareA);
      for (let i = 0; i < c.dels; i++) written(out, '-', a[c.o + i], c.o + i < n - 1 || !bareA);
      for (let i = 0; i < c.ins; i++) written(out, '+', b[c.p + i], c.p + i < m - 1 || !bareB);
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) written(out, '=', a[at], at < n - 1 || !bareA);
  }
  return out.join('');
}
