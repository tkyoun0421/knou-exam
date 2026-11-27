/* ---------- 움직임으로 보기: 개념 정리 아래의 애니메이션 ----------
   해설지의 ```viz 블록(key: value 줄)이 q.viz 배열로 들어온다. 예)
     type: sort        algo: bubble       data: 5 3 8 1
   type마다 장면(scene) 목록을 만든다. 장면은 아이템(id, 글자, 중심 좌표 x·y, 상태 cls)과
   배경 SVG로 이루어진다. 같은 id의 아이템은 같은 DOM 요소를 다시 쓰고 좌표만 바꾸므로
   CSS transition으로 미끄러지듯 움직인다. from이 있는 새 아이템은 그 자리에서 날아온다.
   build.py가 이 파일을 template.html 안에 끼워 넣는다. */
// 같은 데이터로 바꿔 볼 수 있는 방식. [바꿀 키, [[값, 버튼 글자], ...]]. 기본 선택은 해설지 viz 블록의 값(정답 쪽)
const VIZ_CHOICES = {
  sort: ["algo", [["bubble", "버블"], ["selection", "선택"], ["insertion", "삽입"], ["quick", "퀵"], ["merge", "합병"]]],
  search: ["algo", [["sequential", "순차 탐색"], ["binary", "이진 탐색"]]],
  tree: ["order", [["pre", "전위"], ["in", "중위"], ["post", "후위"]]],
  graph: ["algo", [["dfs", "깊이 우선(DFS)"], ["bfs", "너비 우선(BFS)"]]],
  disk: ["algo", [["fcfs", "FCFS"], ["sstf", "SSTF"], ["scan", "SCAN"]]],
  stack: ["kind", [["stack", "스택"], ["queue", "큐"]]],
  rr: ["algo", [["fcfs", "FCFS"], ["sjf", "SJF"], ["rr", "라운드 로빈"]]],
  twos: ["rep", [["sm", "부호화-크기"], ["ones", "1의 보수"], ["twos", "2의 보수"]]],
  ll: ["order", [["right", "다 → 나 → 가"], ["wrong", "가를 먼저 하면"]]],
};
const VIZ = {};
let vizTimer = null, vizSeq = 0, vizSpeed = 1, vizSeen = null;
const VIZ_SPEEDS = [2, 1.5, 1, 0.5];      // 속도 목록(위에서부터)
try { vizSpeed = +localStorage.getItem(KEY + "-vspeed") || 1; } catch (e) {}
if (!VIZ_SPEEDS.includes(vizSpeed)) vizSpeed = 1;
function vizMenusClose() {
  document.querySelectorAll(".vspmenu").forEach(m => { m.hidden = true; });
  document.querySelectorAll(".vspeed").forEach(b => b.setAttribute("aria-expanded", "false"));
}

// 숫자·글자 뒤 조사: 받침이 있으면 과/을/이/은/으로. 숫자는 읽는 소리(일, 칠, 팔…), 영문은 엘·엠·엔·알만 받침
function J(w, p) {
  const s = String(w), c = s.charCodeAt(s.length - 1), ch = s.slice(-1).toUpperCase();
  let has, rieul;
  if (c >= 0xac00 && c <= 0xd7a3) { const f = (c - 0xac00) % 28; has = f > 0; rieul = f === 8; }
  else { has = "013678LMNR".includes(ch); rieul = "178LR".includes(ch); }
  const pick = { "와": ["과", "와"], "를": ["을", "를"], "가": ["이", "가"], "는": ["은", "는"], "로": [rieul ? "로" : "으로", "로"] }[p];
  return s + pick[has ? 0 : 1];
}
function vEsc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
function vNums(s) {
  const a = String(s || "").split(/[\s,]+/).filter(Boolean).map(Number);
  if (!a.length || a.some(x => !isFinite(x))) throw new Error("숫자 목록이 아닙니다: " + s);
  return a;
}
function vRound(x) { return Number(x.toFixed(10)); }
const vLine = (x1, y1, x2, y2, cls) => `<line class="${cls || "edge"}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${/arrow-l/.test(cls || "") ? ' marker-end="url(#vah)"' : ""}/>`;
const vText = (x, y, s, cls) => `<text x="${x}" y="${y}"${cls ? ` class="${cls}"` : ""}>${vEsc(s)}</text>`;
const vVals = a => a.map(e => e.v).join(" ");

const VGEN = {
  // 배열 정렬. 원소 id는 처음 위치로 고정해 두고 자리(x)만 바꾼다
  sort(s) {
    const a = vNums(s.data).map((v, i) => ({ id: "e" + i, v })), n = a.length, P = 50, F = [];
    const done = new Set(), bounds = new Set();
    let range = null, lim = -1;
    const merge = s.algo === "merge", base = 70, W = 20 + n * P + (merge ? (n - 1) * 14 : 0), H = merge ? 150 : 140;
    const X = i => 10 + P / 2 + i * P + [...bounds].filter(b => b <= i).length * 14;
    const snap = (msg, o) => {
      o = o || {};
      const items = a.map((e, i) => ({
        id: e.id, text: e.v, x: X(i), y: base + ((o.lift && o.lift[i]) || 0),
        cls: "box " + ((o.cls && o.cls[i]) || (done.has(e.id) ? "done" : i <= lim ? "part" : range && (i < range[0] || i > range[1]) ? "dim" : "")),
      }));
      (o.ptrs || []).forEach(p => items.push({ id: p.id, text: p.text, x: X(p.i), y: p.y, cls: "ptr" }));
      F.push({ sc: { w: W, h: H, items }, msg, t: o.t });
    };
    const swap = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
    if (s.algo === "bubble") {
      snap("처음 상태. 왼쪽부터 인접한 두 칸을 비교해 왼쪽이 크면 자리를 바꾼다.");
      for (let p = 0; p < n - 1; p++) {
        for (let j = 0; j < n - 1 - p; j++) {
          const big = a[j].v > a[j + 1].v;
          snap(`${p + 1}회전: ${J(a[j].v, "와")} ${J(a[j + 1].v, "를")} 비교한다. ${big ? "왼쪽이 더 크다." : "그대로 둔다."}`, { cls: { [j]: "cmp", [j + 1]: "cmp" }, t: 900 });
          if (big) { swap(j, j + 1); snap(`둘의 자리를 바꾼다 → ${vVals(a)}`, { cls: { [j]: "swap", [j + 1]: "swap" }, lift: { [j]: 34, [j + 1]: -34 } }); }
        }
        done.add(a[n - 1 - p].id);
        snap(`${p + 1}회전 끝. 남은 값 중 가장 큰 ${J(a[n - 1 - p].v, "가")} 맨 뒤 자리에 확정된다.`);
      }
    } else if (s.algo === "selection") {
      snap("처음 상태. 남은 부분에서 최솟값을 찾아 맨 앞자리와 바꾼다.");
      for (let i = 0; i < n - 1; i++) {
        let m = i;
        snap(`${i + 1}번째 자리에 올 값을 찾는다. 우선 ${J(a[i].v, "를")} 최솟값으로 둔다.`, { cls: { [i]: "key" }, ptrs: [{ id: "min", text: "최솟값", i, y: base - 40 }] });
        for (let j = i + 1; j < n; j++) {
          const less = a[j].v < a[m].v;
          snap(`${J(a[j].v, "와")} 지금 최솟값 ${J(a[m].v, "를")} 비교한다.${less ? ` ${J(a[j].v, "가")} 더 작다.` : ""}`,
            { cls: { [m]: "key", [j]: "cmp" }, ptrs: [{ id: "min", text: "최솟값", i: m, y: base - 40 }, { id: "j", text: "▲", i: j, y: base + 36 }], t: 900 });
          if (less) { m = j; snap(`최솟값 표시를 ${J(a[m].v, "로")} 옮긴다.`, { cls: { [m]: "key" }, ptrs: [{ id: "min", text: "최솟값", i: m, y: base - 40 }, { id: "j", text: "▲", i: j, y: base + 36 }], t: 700 }); }
        }
        if (m !== i) { swap(i, m); snap(`최솟값 ${J(a[i].v, "를")} ${i + 1}번째 자리의 ${J(a[m].v, "와")} 바꾼다 → ${vVals(a)}`, { cls: { [i]: "swap", [m]: "swap" }, lift: { [i]: -34, [m]: 34 } }); }
        else snap(`${J(a[i].v, "가")} 이미 최솟값이라 그대로 둔다.`, { cls: { [i]: "swap" } });
        done.add(a[i].id);
      }
    } else if (s.algo === "insertion") {
      lim = 0;
      snap("처음 상태. 맨 앞 한 칸은 이미 정렬된 부분(점선)으로 본다.");
      for (let i = 1; i < n; i++) {
        const key = a[i].v;
        snap(`${J(key, "를")} 꺼내 앞쪽 정렬된 부분에 끼워 넣는다.`, { cls: { [i]: "key" }, lift: { [i]: -44 } });
        let j = i - 1;
        while (j >= 0 && a[j].v > key) {
          swap(j, j + 1);
          snap(`${J(a[j + 1].v, "가")} ${key}보다 크므로 한 칸 뒤로 민다.`, { cls: { [j]: "key", [j + 1]: "swap" }, lift: { [j]: -44 } });
          j--;
        }
        lim = i;
        snap(j >= 0 ? `${a[j].v} ≤ ${key}이므로 그 뒤에 내려놓는다.` : `맨 앞까지 왔으므로 ${J(key, "를")} 맨 앞에 내려놓는다.`, { cls: { [j + 1]: "key" } });
      }
      lim = -1;
    } else if (s.algo === "quick") {
      snap("처음 상태. 구간의 첫 원소를 피벗으로 골라 작은 값은 왼쪽, 큰 값은 오른쪽으로 보낸다.");
      const qs = (lo, hi) => {
        if (lo > hi) return;
        range = [lo, hi];
        if (lo === hi) { done.add(a[lo].id); snap(`${a[lo].v} 하나만 남은 구간은 그대로 자리가 확정된다.`, { t: 800 }); return; }
        const p = a[lo], seg = a.slice(lo + 1, hi + 1), L = seg.filter(e => e.v < p.v), R = seg.filter(e => e.v >= p.v);
        snap(`구간 ${vVals(a.slice(lo, hi + 1))}에서 첫 원소 ${J(p.v, "를")} 피벗으로 든다.`, { cls: { [lo]: "key" }, lift: { [lo]: -44 } });
        [...L, p, ...R].forEach((e, k) => { a[lo + k] = e; });
        const pi = lo + L.length, cls = {};
        for (let k = lo; k <= hi; k++) cls[k] = k < pi ? "cmp" : k > pi ? "swap" : "key";
        snap(`피벗보다 작은 값(${vVals(L) || "없음"})은 왼쪽, 크거나 같은 값(${vVals(R) || "없음"})은 오른쪽으로 보낸다.`, { cls, lift: { [pi]: -44 } });
        done.add(p.id);
        snap(`피벗 ${J(p.v, "가")} 가운데 빈자리에 내려앉아 자리가 확정된다.`, { cls: Object.assign({}, cls, { [pi]: "done" }) });
        qs(lo, pi - 1); qs(pi + 1, hi);
      };
      qs(0, n - 1);
    } else if (s.algo === "merge") {
      snap("처음 상태. 반으로 계속 나눈 뒤, 정렬된 두 부분을 앞에서부터 비교하며 합친다.");
      const ms = (lo, hi) => {
        if (lo >= hi) return;
        const mid = (lo + hi) >> 1;
        bounds.add(mid + 1); range = [lo, hi];
        snap(`${vVals(a.slice(lo, hi + 1))}을(를) 반으로 나눈다.`);
        ms(lo, mid); ms(mid + 1, hi);
        const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1), out = [];
        let i = 0, j = 0;
        while (i < L.length && j < R.length) out.push(L[i].v <= R[j].v ? L[i++] : R[j++]);
        out.push(...L.slice(i), ...R.slice(j));
        out.forEach((e, k) => { a[lo + k] = e; });
        bounds.delete(mid + 1); range = [lo, hi];
        const cls = {}, lift = {};
        for (let k = lo; k <= hi; k++) { cls[k] = "swap"; lift[k] = 46; }
        snap(`두 부분(${vVals(L)} / ${vVals(R)})의 맨 앞끼리 비교해 작은 것부터 아래로 내려 담는다.`, { cls, lift });
        snap(`합친 결과 ${vVals(out)}`, { cls, t: 800 });
      };
      ms(0, n - 1);
    } else throw new Error("모르는 정렬: " + s.algo);
    range = null; a.forEach(e => done.add(e.id));
    snap(`정렬 끝: ${vVals(a)}`, { t: 2000 });
    return F;
  },

  // 배열에서 찾기. 원소는 고정, low·mid·high 표시가 움직인다
  search(s) {
    const a = vNums(s.data), t = Number(s.target), n = a.length, P = 40, F = [], base = 64;
    const W = 20 + n * P, H = 140, X = i => 10 + P / 2 + i * P;
    const snap = (msg, cls, ptrs, tm) => F.push({
      sc: { w: W, h: H, items: a.map((v, i) => ({ id: "e" + i, text: v, x: X(i), y: base, cls: "box sm " + (cls(i) || "") }))
        .concat(ptrs.map(p => ({ id: p.id, text: p.text, x: X(p.i), y: p.y, cls: "ptr" }))) }, msg, t: tm,
    });
    if (s.algo === "sequential") {
      snap(`찾는 값 ${t}. 첫 칸부터 차례로 비교한다.`, () => "", []);
      for (let i = 0; i < n; i++) {
        const hit = a[i] === t;
        snap(`${i + 1}번째 값 ${J(a[i], "와")} ${J(t, "를")} 비교한다. ${hit ? `같다. 비교 ${i + 1}번 만에 찾았다.` : "다르다."}`,
          k => k === i ? (hit ? "done" : "cmp") : k < i ? "dim" : "", [{ id: "p", text: "▲", i, y: base + 36 }], hit ? 2000 : 800);
        if (hit) return F;
      }
      snap(`끝까지 비교했지만 ${J(t, "가")} 없다.`, () => "dim", []);
      return F;
    }
    let lo = 0, hi = n - 1, c = 0;
    const marks = mid => {
      const p = [{ id: "lo", text: "▲low", i: lo, y: base + 36 }, { id: "hi", text: "▲high", i: hi, y: base + (hi === lo ? 54 : 36) }];
      if (mid !== undefined) p.push({ id: "mid", text: "mid▼", i: mid, y: base - 36 });
      return p;
    };
    snap(`찾는 값 ${t}. low는 맨 앞, high는 맨 뒤에서 시작한다.`, () => "", marks());
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, out = k => k < lo || k > hi ? "dim" : "";
      c++;
      if (a[mid] === t) { snap(`${c}번째 비교: 가운데 값 ${J(a[mid], "가")} ${J(t, "와")} 같다. 비교 ${c}번 만에 찾았다.`, k => k === mid ? "done" : out(k), marks(mid), 2000); return F; }
      snap(`${c}번째 비교: 가운데(mid) 값 ${J(a[mid], "와")} ${J(t, "를")} 비교한다. ${J(t, "가")} 더 ${t < a[mid] ? "작다" : "크다"}.`, k => k === mid ? "cmp" : out(k), marks(mid));
      if (t < a[mid]) hi = mid - 1; else lo = mid + 1;
      if (lo <= hi) snap(t < a[mid] ? "오른쪽 절반을 버린다. high가 mid 왼쪽으로 온다." : "왼쪽 절반을 버린다. low가 mid 오른쪽으로 온다.", k => k < lo || k > hi ? "dim" : "", marks(), 800);
    }
    snap(`범위가 비었다. ${J(t, "는")} 없다.`, () => "dim", []);
    return F;
  },

  // 배열로 만든 선형 리스트에 넣고 빼기: 뒤쪽 원소가 한 칸씩 밀리고 당겨진다. ops: "+3:25 -2"(번째:값)
  list(s) {
    const a = vNums(s.data).map((v, i) => ({ id: "e" + i, v })), ops = String(s.ops).split(/[\s;]+/).filter(Boolean), P = 50, F = [], base = 80;
    let maxLen = a.length, len = a.length, nid = 0;
    ops.forEach(o => { len += o[0] === "+" ? 1 : -1; maxLen = Math.max(maxLen, len); });
    const W = 20 + maxLen * P, H = 140, X = i => 10 + P / 2 + i * P;
    const snap = (msg, o) => {
      o = o || {};
      const items = a.map((e, i) => ({
        id: e.id, text: e.v, x: X(i + (o.shift && i >= o.shift ? 1 : 0)), y: base + ((o.lift && o.lift[i]) || 0),
        cls: "box " + ((o.cls && o.cls[i]) || ""), from: o.from && o.from[0] === i ? o.from[1] : undefined,
      }));
      F.push({ sc: { w: W, h: H, items }, msg, t: o.t });
    };
    snap(`배열 리스트 ${vVals(a)}. 원소가 빈틈없이 붙어 있다.`);
    ops.forEach(o => {
      if (o[0] === "+") {
        const [k, v] = o.slice(1).split(":"), i = +k - 1, cls = {};
        for (let q = i; q < a.length; q++) cls[q] = "swap";
        snap(`${k}번째 자리에 ${J(v, "를")} 넣으려면 그 뒤 원소 ${a.length - i}개를 한 칸씩 뒤로 민다.`, { cls, shift: i, t: 1500 });
        a.splice(i, 0, { id: "n" + nid++, v });
        snap(`빈자리에 ${J(v, "를")} 넣는다.`, { cls: { [i]: "key" }, from: [i, [X(i), 10]], t: 1500 });
      } else {
        const i = +o.slice(1) - 1, v = a[i].v, cls = {};
        snap(`${i + 1}번째 원소 ${J(v, "를")} 꺼낸다.`, { cls: { [i]: "key" }, lift: { [i]: -50 }, t: 1300 });
        a.splice(i, 1);
        for (let q = i; q < a.length; q++) cls[q] = "swap";
        snap(`빈틈을 메우려고 뒤 원소 ${a.length - i}개를 한 칸씩 앞으로 당긴다.`, { cls, t: 1500 });
      }
    });
    snap(`결과: ${vVals(a)}. 배열은 넣고 뺄 때마다 뒤 원소를 옮겨야 한다.`, { t: 2000 });
    return F;
  },

  // 트리 순회. 표기: H(E(B,G),N(K(J,M),P)), 빈 자식은 비워 둔다: A(,B)
  tree(s) {
    const src = String(s.nodes).replace(/\s/g, "");
    let p = 0;
    const node = () => {
      let name = ""; while (p < src.length && !"(),".includes(src[p])) name += src[p++];
      if (!name) return null;
      const n = { name, l: null, r: null };
      if (src[p] === "(") { p++; n.l = node(); if (src[p] === ",") { p++; n.r = node(); } p++; }
      return n;
    };
    const root = node(), all = [];
    let x = 0, depth = 0;
    const lay = (n, d) => { if (!n) return; lay(n.l, d + 1); n.x = x++; n.d = d; depth = Math.max(depth, d); all.push(n); lay(n.r, d + 1); };
    lay(root, 0);
    const PW = 38, W = Math.max(x * PW + 20, x * 34 + 30), H = depth * 54 + 120, outY = H - 26;
    const px = n => 10 + n.x * PW + PW / 2, py = n => 24 + n.d * 54, at = {};
    all.forEach(n => { at[n.name] = [px(n), py(n)]; });
    let bg = "";
    all.forEach(n => [n.l, n.r].forEach(c => { if (c) bg += vLine(px(n), py(n), px(c), py(c)); }));
    bg += vText(30, outY - 26, "방문 순서", "cap");
    const out = [], F = [];
    const snap = (cur, msg, t) => F.push({
      sc: { w: W, h: H, bg, items: all.map(n => ({ id: "n" + n.name, text: n.name, x: px(n), y: py(n), cls: "circ " + (out.includes(n.name) ? "seen" : "") }))
        .concat(cur ? [{ id: "walk", text: "", x: px(cur), y: py(cur), cls: "ring" }] : [])
        .concat(out.map((nm, k) => ({ id: "o" + nm, text: nm, x: 20 + k * 34, y: outY, cls: "box sm done", from: at[nm] }))) },
      msg, t,
    });
    const order = s.order, rule = { pre: "전위: 루트 → 왼쪽 → 오른쪽", in: "중위: 왼쪽 → 루트 → 오른쪽", post: "후위: 왼쪽 → 오른쪽 → 루트" }[order];
    if (!rule) throw new Error("모르는 순회: " + order);
    snap(root, `${rule}. 루트 ${root.name}에서 시작한다.`, 1500);
    const visit = (n, why) => { out.push(n.name); snap(n, `${n.name} 방문. ${why}`, 1300); };
    const walk = n => {
      if (!n) return;
      if (!n.l && !n.r) { visit(n, "자식이 없는 노드라 도착하자마자 방문한다."); return; }
      if (order === "pre") visit(n, "도착하자마자 방문하고, 왼쪽 → 오른쪽으로 내려간다.");
      else snap(n, `${n.name}에 도착. ${order === "in" ? "왼쪽 서브트리를 먼저 돈다." : "자식 서브트리를 먼저 다 돈다."}`, 900);
      if (n.l) { walk(n.l); if (order !== "pre" || n.r) snap(n, `${J(n.name, "로")} 돌아온다.`, 650); }
      if (order === "in") visit(n, `왼쪽을 다 돌았으므로 이제 ${n.name} 차례다.${n.r ? " 다음은 오른쪽이다." : ""}`);
      if (n.r) { walk(n.r); if (order === "post") snap(n, `${J(n.name, "로")} 돌아온다.`, 650); }
      if (order === "post") visit(n, `자식 서브트리를 다 돌았으므로 이제 ${n.name} 차례다.`);
    };
    walk(root);
    snap(null, `순회 끝: ${out.join("-")}`, 2000);
    return F;
  },

  // 그래프 탐색. 인접 목록 "1:2,3; 2:1,4,5"의 이웃을 적은 순서대로 살핀다
  graph(s) {
    const adj = {}, names = [];
    String(s.adj).split(/[;\n]/).map(x => x.trim()).filter(Boolean).forEach(part => {
      const [u, vs] = part.split(":").map(x => x.trim());
      adj[u] = vs.split(/[\s,]+/).filter(Boolean);
      if (!names.includes(u)) names.push(u);
      adj[u].forEach(v => { if (!names.includes(v)) names.push(v); });
    });
    names.forEach(u => { adj[u] = adj[u] || []; });
    names.forEach(u => adj[u].forEach(v => { if (!adj[v].includes(u)) adj[v].push(u); }));
    const start = String(s.start).trim();
    const lv = { [start]: 0 }, q0 = [start], layers = [[start]];
    while (q0.length) { const u = q0.shift(); adj[u].forEach(v => { if (lv[v] === undefined) { lv[v] = lv[u] + 1; (layers[lv[v]] = layers[lv[v]] || []).push(v); q0.push(v); } }); }
    const W = 320, pos = {}, gh = layers.length * 56, H = gh + 110, rowY = gh + 26, outY = gh + 84;
    layers.forEach((L, d) => L.forEach((u, i) => { pos[u] = [40 + (W - 80) * (i + 1) / (L.length + 1), 22 + d * 56]; }));
    const edges = [];
    names.forEach(u => adj[u].forEach(v => { if (!edges.some(e => (e[0] === v && e[1] === u) || (e[0] === u && e[1] === v))) edges.push([u, v]); }));
    const dfs = s.algo === "dfs", vis = new Set(), out = [], tree = new Set(), box = [], F = [];
    const snap = (cur, msg, t) => {
      let bg = vText(30, rowY - 26, dfs ? "스택" : "큐(앞←)", "cap") + vText(30, outY - 26, "방문 순서", "cap");
      edges.forEach(([u, v]) => { bg += vLine(pos[u][0], pos[u][1], pos[v][0], pos[v][1], tree.has(u + "-" + v) || tree.has(v + "-" + u) ? "tedge" : "edge"); });
      const items = names.map(u => ({ id: "n" + u, text: u, x: pos[u][0], y: pos[u][1], cls: "circ " + (vis.has(u) ? "seen" : "") }));
      if (cur) items.push({ id: "walk", text: "", x: pos[cur][0], y: pos[cur][1], cls: "ring" });
      box.forEach((u, k) => items.push({ id: "c" + u, text: u, x: 24 + k * 34, y: rowY, cls: "box sm swap", from: pos[u] }));
      out.forEach((u, k) => items.push({ id: "o" + u, text: u, x: 24 + k * 34, y: outY, cls: "box sm done", from: pos[u] }));
      F.push({ sc: { w: W, h: H, bg, items }, msg, t });
    };
    if (dfs) {
      const go = (u, from) => {
        vis.add(u); out.push(u); box.push(u); if (from) tree.add(from + "-" + u);
        const left = adj[u].filter(v => !vis.has(v));
        snap(u, `${u} 방문, 스택에 쌓는다. 안 가 본 이웃: ${left.join(", ") || "없음"}.${left.length ? ` 먼저 적힌 ${J(left[0], "로")} 내려간다.` : ""}`, 1400);
        adj[u].forEach(v => {
          if (vis.has(v)) return;
          go(v, u);
          const more = adj[u].filter(x => !vis.has(x));
          if (more.length) snap(u, `${J(u, "로")} 돌아왔다. 아직 안 가 본 ${J(more[0], "로")} 간다.`, 900);
        });
        box.pop();
        if (from && out.length < names.length) snap(from, `${u}에서 더 갈 곳이 없다. 스택에서 빼고 ${J(from, "로")} 되돌아간다.`, 1000);
      };
      snap(null, `시작 정점 ${start}. 갈 수 있는 데까지 깊이 내려가고, 막히면 되돌아온다.`, 1500);
      go(start, null);
    } else {
      vis.add(start); out.push(start); box.push(start);
      snap(start, `시작 정점 ${J(start, "를")} 방문하고 큐에 넣는다.`, 1500);
      while (box.length) {
        const u = box.shift(), fresh = adj[u].filter(v => !vis.has(v));
        snap(u, `큐 맨 앞의 ${J(u, "를")} 꺼낸다.`, 900);
        if (!fresh.length) { snap(u, `${J(u, "는")} 새로 방문할 이웃이 없다.`, 700); continue; }
        fresh.forEach(v => { vis.add(v); out.push(v); box.push(v); tree.add(u + "-" + v); });
        snap(u, `${u}의 안 가 본 이웃 ${fresh.join(", ")}을(를) 방문하고 큐 뒤에 넣는다.`, 1500);
      }
    }
    snap(null, `탐색 끝: ${out.join(", ")}`, 2000);
    return F;
  },

  // 디스크 헤드가 트랙 위를 오가는 경로
  disk(s) {
    const req = vNums(s.req), head = Number(s.head), max = s.max === undefined ? 199 : Number(s.max);
    const seq = [], why = [];
    if (s.algo === "fcfs") req.forEach(r => { seq.push(r); why.push("요청이 들어온 순서대로 간다."); });
    else if (s.algo === "sstf") {
      const left = req.slice(); let at = head;
      while (left.length) {
        let k = 0; left.forEach((r, i) => { if (Math.abs(r - at) < Math.abs(left[k] - at)) k = i; });
        const r = left.splice(k, 1)[0];
        why.push("남은 요청 중 지금 위치에서 가장 가깝다."); seq.push(r); at = r;
      }
    } else if (s.algo === "scan") {
      const up = req.filter(r => r >= head).sort((a, b) => a - b), down = req.filter(r => r < head).sort((a, b) => b - a);
      up.forEach(r => { seq.push(r); why.push("큰 번호 쪽으로 가는 길에 있다."); });
      if (down.length) {
        if (up[up.length - 1] !== max) { seq.push(max); why.push(`요청은 없지만 끝(${max})까지 간 뒤 방향을 바꾼다.`); }
        down.forEach((r, i) => { seq.push(r); why.push(i ? "작은 번호 쪽으로 계속 간다." : "방향을 바꿔 작은 번호 쪽으로 간다."); });
      }
    } else throw new Error("모르는 기법: " + s.algo);
    const W = 340, X = t => 20 + (W - 40) * t / max, H = 106 + seq.length * 24, F = [];
    const axis = vLine(20, 56, W - 20, 56) + vText(X(0), 76, 0, "cap") + vText(X(max), 76, max, "cap");
    let at = head, sum = 0;
    const snap = (k, msg, t) => {
      const pts = [[X(head), 98]].concat(seq.slice(0, k).map((r, i) => [X(r), 98 + (i + 1) * 24]));
      let bg = axis + `<polyline class="tedge" points="${pts.map(p => p.join(",")).join(" ")}"/>`;
      pts.forEach(p => { bg += `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="3.5"/>`; });
      const items = req.map((r, i) => ({ id: "r" + i, text: r, x: X(r), y: 56, cls: "tick " + (seq.slice(0, k).includes(r) ? "done" : "") }));
      items.push({ id: "head", text: "헤드▼", x: X(k ? seq[k - 1] : head), y: 32, cls: "ptr hot" });
      items.push({ id: "sum", text: `이동 ${sum}칸`, x: W - 50, y: 10, cls: "ptr" });
      F.push({ sc: { w: W, h: H, bg, items }, msg, t });
    };
    snap(0, `헤드는 ${head}에 있다. 요청: ${req.join(", ")}${s.algo === "scan" ? " (큰 번호 쪽으로 움직이는 중)" : ""}`, 1800);
    seq.forEach((t, i) => { sum += Math.abs(t - at); snap(i + 1, `${at} → ${t}: ${why[i]} ${Math.abs(t - at)}칸 이동.`, 1500); at = t; });
    snap(seq.length, `끝. 헤드가 움직인 거리는 모두 ${sum}칸이다.`, 2000);
    return F;
  },

  // 10진 소수 → 2진 소수: 2를 곱해 나온 정수 부분이 하나씩 결과 자리로 날아간다
  frac(s) {
    const v = Number(s.value), W = 330, H = 150, F = [], bits = [];
    let calc = String(v), x = v;
    const snap = (msg, t, hot) => F.push({
      sc: { w: W, h: H, bg: vText(24, 20, "결과", "cap") + vText(24, 96, "계산", "cap"),
        items: [{ id: "z", text: "0.", x: 40, y: 50, cls: "big" }]
          .concat(bits.map((b, k) => ({ id: "b" + k, text: b, x: 64 + k * 22, y: 50, cls: "big " + (k === bits.length - 1 && hot ? "hot" : ""), from: [150, 120] })))
          .concat([{ id: "calc", text: calc, x: 170, y: 120, cls: "calc" }]) }, msg, t,
    });
    snap(`${v}에 2를 곱해 정수 부분을 결과에 적고, 남은 소수 부분에 또 2를 곱한다.`, 1800);
    for (let k = 0; k < 10 && x > 0; k++) {
      const y = vRound(x * 2), b = Math.floor(y), f = vRound(y - b);
      calc = `${x} × 2 = ${y}`;
      snap(`${x} × 2 = ${y}. 정수 부분은 ${b}이다.`, 1400);
      bits.push(b); calc = String(f);
      snap(`정수 부분 ${J(b, "를")} 결과 자리에 적는다.${f ? ` 소수 부분 ${J(f, "로")} 계속한다.` : " 소수 부분이 0이 되어 끝난다."}`, 1400, true);
      x = f;
    }
    snap(x ? `10번 곱해도 0이 안 된다. 끝없이 이어지므로 여기서 자른다: 0.${bits.join("")}…₂` : `적은 순서대로 읽으면 0.${bits.join("")}₂이다.`, 2000);
    return F;
  },

  // 음수의 2의 보수: 절댓값 2진수 → 모든 비트 뒤집기 → 1 더하기
  twos(s) {
    const v = Number(s.value), n = 8, W = 380, H = 140, F = [];
    const X = i => 29 + i * 46;
    const snap = (bits, msg, cls, extra, t) => F.push({
      sc: { w: W, h: H, items: bits.map((b, i) => ({ id: "b" + i, text: b, x: X(i), y: 70, cls: "box flip " + (cls(i) || "") })).concat(extra || []) }, msg, t,
    });
    const bin = x => x.toString(2).padStart(n, "0").split("");
    const abs = bin(Math.abs(v)), inv = abs.map(b => b === "0" ? "1" : "0"), res = bin(256 + v), rep = s.rep || "twos";
    if (rep === "sm") {
      const sm = ["1"].concat(abs.slice(1));
      snap(abs, `1단계: 부호를 뗀 ${J(-v, "를")} 8비트 2진수로 쓴다: ${abs.join("")}`, () => "", [{ id: "lab", text: String(-v), x: 190, y: 22, cls: "calc" }], 2000);
      snap(sm, `2단계: 맨 왼쪽 비트만 부호 1(음수)로 바꾼다. 나머지 7비트는 절댓값 그대로다: ${sm.join("")}`, i => i === 0 ? "key" : "", [{ id: "lab", text: "부호화-크기", x: 190, y: 22, cls: "calc" }, { id: "sign", text: "부호", x: X(0), y: 112, cls: "ptr hot" }], 2400);
      snap(sm, `${v}의 부호화-크기 표현은 ${sm.join("")}이다. 이 방식은 +0과 -0이 둘 다 생긴다.`, i => i === 0 ? "cmp" : "done", [{ id: "lab", text: String(v), x: 190, y: 22, cls: "calc" }, { id: "sign", text: "부호", x: X(0), y: 112, cls: "ptr hot" }], 2400);
      return F;
    }
    if (rep === "ones") {
      snap(abs, `1단계: 부호를 뗀 ${J(-v, "를")} 8비트 2진수로 쓴다: ${abs.join("")}`, () => "", [{ id: "lab", text: String(-v), x: 190, y: 22, cls: "calc" }], 2000);
      snap(inv, `2단계: 0과 1을 모두 뒤집으면 1의 보수다: ${inv.join("")}`, () => "swap", [{ id: "lab", text: "뒤집기", x: 190, y: 22, cls: "calc" }], 2000);
      snap(inv, `${v}의 1의 보수 표현은 ${inv.join("")}이다. 2의 보수보다 1이 작고, +0과 -0이 둘 다 생긴다.`, i => i === 0 ? "cmp" : "done", [{ id: "lab", text: String(v), x: 190, y: 22, cls: "calc" }, { id: "sign", text: "부호", x: X(0), y: 112, cls: "ptr hot" }], 2400);
      return F;
    }
    snap(abs, `1단계: 부호를 뗀 ${J(-v, "를")} 8비트 2진수로 쓴다: ${abs.join("")}`, () => "", [{ id: "lab", text: String(-v), x: 190, y: 22, cls: "calc" }], 2000);
    snap(inv, `2단계: 0과 1을 모두 뒤집는다(1의 보수): ${inv.join("")}`, () => "swap", [{ id: "lab", text: "뒤집기", x: 190, y: 22, cls: "calc" }], 2000);
    snap(inv, "3단계: 맨 오른쪽 비트에 1을 더한다.", () => "swap", [{ id: "lab", text: "+1", x: 190, y: 22, cls: "calc" }, { id: "one", text: "+1", x: X(7), y: 112, cls: "ptr hot", from: [190, 22] }], 1400);
    snap(res, `받아올림까지 처리하면 ${res.join("")}이다. 바뀐 비트를 빨간색으로 표시했다.`, i => res[i] !== inv[i] ? "key" : "swap", [{ id: "lab", text: "2의 보수", x: 190, y: 22, cls: "calc" }], 2000);
    snap(res, `맨 왼쪽 비트가 1이므로 음수다. ${v}의 8비트 2의 보수는 ${res.join("")}이다.`, i => i === 0 ? "cmp" : "done", [{ id: "lab", text: String(v), x: 190, y: 22, cls: "calc" }, { id: "sign", text: "부호", x: X(0), y: 112, cls: "ptr hot" }], 2400);
    return F;
  },

  // 라운드 로빈: 큐 앞 프로세스가 CPU로 올라가 할당량만큼 돌고, 남으면 큐 맨 뒤로 간다
  rr(s) {
    const qn = Number(s.quantum), ps = String(s.procs).split(/[\s,]+/).filter(Boolean).map(t => { const [name, b] = t.split(":"); return { name, rem: Number(b) }; });
    const total = ps.reduce((a, p) => a + p.rem, 0), W = 340, H = 210, unit = Math.min(36, (W - 40) / total), F = [];
    const algo = s.algo || "rr", q = algo === "sjf" ? ps.slice().sort((a, b) => a.rem - b.rem) : ps.slice(), bars = [];
    let cpu = null, time = 0;
    const bg = `<rect class="slot" x="125" y="12" width="90" height="46" rx="8"/>` + vText(170, 72, "CPU", "cap") + vText(36, 96, "준비 큐", "cap") + vText(36, 150, "실행 기록", "cap");
    const snap = (msg, t) => {
      const items = q.map((p, k) => ({ id: p.name, text: `${p.name}(${p.rem})`, x: 44 + k * 70, y: 122, cls: "box wide" }));
      if (cpu) items.push({ id: cpu.name, text: `${cpu.name}(${cpu.rem})`, x: 170, y: 35, cls: "box wide key" });
      bars.forEach((b, k) => items.push({ id: "g" + k, text: b.name, sub: `${b.t0}~${b.t0 + b.d}`, x: 20 + (b.t0 + b.d / 2) * unit, y: 182, cls: "bar", w: b.d * unit }));
      F.push({ sc: { w: W, h: H, bg, items }, msg, t });
    };
    snap(algo === "rr" ? `시간 할당량 ${qn}. 큐 앞 프로세스부터 CPU에서 최대 ${qn}만큼 실행한다.`
      : algo === "sjf" ? "실행 시간이 짧은 순서로 줄을 세운다. 한 번 CPU를 받으면 끝날 때까지 쓴다(비선점)."
      : "도착한 순서대로 CPU를 준다. 한 번 받으면 끝날 때까지 쓴다(비선점).", 1800);
    while (q.length && bars.length < 30) {
      cpu = q.shift();
      snap(`${J(cpu.name, "가")} 큐에서 나와 CPU를 받는다.`, 1100);
      const d = algo === "rr" ? Math.min(qn, cpu.rem) : cpu.rem;
      bars.push({ name: cpu.name, t0: time, d }); time += d; cpu.rem -= d;
      snap(`${time - d}~${time} 동안 ${d}만큼 실행한다. 남은 시간 ${cpu.rem}.`, 1400);
      const p = cpu; cpu = null;
      if (p.rem) { q.push(p); snap("할당량을 다 써서 CPU를 내놓고 큐 맨 뒤로 간다(선점).", 1100); }
      else snap(`${J(p.name, "는")} 다 끝나서 빠진다.`, 1000);
    }
    const fin = {}; bars.forEach(b => { fin[b.name] = b.t0 + b.d; });
    const burst = {}; s.procs.split(/[\s,]+/).filter(Boolean).forEach(x => { const [nm, b] = x.split(":"); burst[nm] = +b; });
    const wait = Object.keys(fin).map(nm => fin[nm] - burst[nm]), avg = Math.round(wait.reduce((a, b) => a + b, 0) / wait.length * 100) / 100;
    snap(`모두 끝. 실행 순서: ${bars.map(b => `${b.name}(${b.d})`).join(" → ")}. 평균 대기 시간 ${avg}.`, 2400);
    return F;
  },

  // 스택(세로, 위로 넣고 위에서 뺌)과 큐(가로, 뒤로 넣고 앞에서 뺌)
  stack(s) {
    const ops = String(s.ops).split(/[\s,]+/).filter(Boolean), queue = s.kind === "queue", size = s.size === undefined ? 0 : Number(s.size);
    const first = s.first === undefined ? 1 : Number(s.first), F = [], box = [], got = [];
    let depth = 0, d = 0;
    ops.forEach(o => { d = o === "-" ? Math.max(0, d - 1) : d + 1; depth = Math.max(depth, d); });
    const cap = Math.max(size, depth, 3), W = 330, H = queue ? 180 : 74 + cap * 44;
    const slotX = k => 44 + k * 48, sy = k => H - 32 - k * 44;
    const bg = queue
      ? vLine(16, 46, 30 + cap * 48, 46) + vLine(16, 94, 30 + cap * 48, 94) + vText(40, 132, "꺼낸 값", "cap")
      : vLine(100, sy(cap - 1) - 26, 100, H - 8) + vLine(160, sy(cap - 1) - 26, 160, H - 8) + vLine(100, H - 8, 160, H - 8) + vText(250, 22, "꺼낸 값", "cap");
    const snap = (msg, hot, t) => {
      const items = box.map((v, k) => queue
        ? { id: v.id, text: v.v, x: slotX(k), y: 70, cls: "box " + (v.id === hot ? "key" : ""), from: [W + 20, 70] }
        : { id: v.id, text: v.v, x: 130, y: sy(k), cls: "box " + (v.id === hot ? "key" : ""), from: [130, -20] });
      got.forEach((v, k) => items.push(queue ? { id: v.id, text: v.v, x: 44 + k * 44, y: 158, cls: "box sm done" } : { id: v.id, text: v.v, x: 250, y: 54 + k * 44, cls: "box done" }));
      if (queue && box.length) {
        items.push({ id: "front", text: "front", x: slotX(0), y: 30, cls: "ptr" });
        items.push({ id: "rear", text: "rear", x: slotX(box.length - 1), y: box.length === 1 ? 110 : 30, cls: "ptr" });
      }
      if (!queue) items.push({ id: "top", text: "top →", x: 64, y: box.length ? sy(box.length - 1) : sy(0) + 30, cls: "ptr" });
      F.push({ sc: { w: W, h: H, bg, items }, msg, t });
    };
    snap(`빈 ${queue ? "큐" : "스택"}.${size ? ` 크기는 ${size}칸이다.` : ""} ${queue ? "뒤(rear)로 넣고 앞(front)에서 뺀다." : "위(top)로 넣고 위에서 뺀다."}`, null, 1800);
    ops.forEach((op, k) => {
      const tag = `${k + first}번 연산: `;
      if (op === "-") {
        if (!box.length) return snap(tag + "비어 있어 꺼낼 수 없다(언더플로).");
        const v = queue ? box.shift() : box.pop(); got.push(v);
        snap(tag + (queue ? `front의 ${J(v.v, "를")} 꺼낸다(삭제). 나머지가 앞으로 당겨진다.` : `top의 ${J(v.v, "를")} 꺼낸다(pop).`), null, 1500);
      } else {
        if (size && box.length >= size) return snap(tag + `${size}칸이 다 차서 ${J(op, "를")} 넣을 수 없다(오버플로).`);
        const v = { id: "v" + k, v: op }; box.push(v);
        snap(tag + (queue ? `${J(op, "를")} rear 뒤에 넣는다(삽입).` : `${J(op, "를")} top 위에 넣는다(push).`), v.id, 1400);
      }
    });
    snap(`끝. 꺼낸 순서: ${got.map(v => v.v).join(" ") || "없음"}. ${queue ? "먼저 넣은 것이 먼저 나온다(FIFO)." : "나중에 넣은 것이 먼저 나온다(LIFO)."}`, null, 2200);
    return F;
  },

  // 2018-28 그림: X(47) → 78 사이에 Y(55)를 끼워 넣는다
  ll(s) {
    const W = 340, H = 150, F = [], st = { y: false, yl: false, xl: "78", lost: false };
    const snap = (msg, hot, t) => {
      let bg = '<defs><marker id="vah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0,0 L10,5 L0,10 z"/></marker></defs>';
      bg += vText(30, 16, "X", "cap") + vLine(292, 46, 322, 46, "arrow-l");
      if (st.xl === "78") bg += vLine(96, 46, 222, 46, hot === "x" ? "arrow-l hot" : "arrow-l");
      if (st.xl === "Y") bg += vLine(96, 56, 140, 98, hot === "x" ? "arrow-l hot" : "arrow-l");
      if (st.yl) bg += vLine(194, 104, 236, 64, hot === "yl" ? "arrow-l hot" : "arrow-l");
      if (st.y) bg += vText(112, 136, "Y", "cap");
      const items = [{ id: "x", text: "47 │ •", x: 62, y: 46, cls: "lnode" }, { id: "n78", text: "78 │ •", x: 258, y: 46, cls: "lnode " + (st.lost ? "dim" : "") }];
      if (st.y) items.push({ id: "y", text: "55 │ " + (st.yl ? "•" : " "), x: 160, y: 112, cls: "lnode " + (hot === "y" ? "key" : "seen"), from: [160, -30] });
      F.push({ sc: { w: W, h: H, bg, items }, msg, t });
    };
    snap("삽입 전: X(47)의 링크가 다음 노드(78)를 가리킨다. Y를 X 다음에 넣는다.", null, 2000);
    st.y = true; snap("다. Y에 쓸 메모리를 할당받고 내용 55를 저장한다.", "y", 2000);
    if (s.order === "wrong") {
      st.xl = "Y"; snap("가를 먼저 하면: X의 링크가 Y를 가리키고, 78을 가리키던 값은 덮어써진다.", "x", 2000);
      st.lost = true; snap("이제 78의 주소를 아는 곳이 없다. 뒤쪽 리스트를 잃어버린다.", null, 2400);
      return F;
    }
    st.yl = true; snap("나. Y의 링크가 X의 다음 노드(78)를 가리키게 한다. 아직 X가 78의 주소를 갖고 있어 가능하다.", "yl", 2200);
    st.xl = "Y"; snap("가. X의 링크가 Y를 가리키게 한다. 47 → 55 → 78로 이어졌다.", "x", 2200);
    snap("순서는 다 → 나 → 가. 뒤 노드를 먼저 붙잡아야 리스트를 잃지 않는다.", null, 2400);
    return F;
  },
};

/* ----- 장면 그리기: 같은 id 아이템은 좌표만 바꿔 미끄러지게 한다 ----- */
function vizPlace(e, x, y) { e.style.transform = `translate(${x}px, ${y}px)`; }
function vizScene(stage, sc, instant) {
  const fit = stage.parentNode, k = Math.min(1, (fit.clientWidth || sc.w) / sc.w);
  stage.style.width = sc.w + "px"; stage.style.height = sc.h + "px";
  stage.style.transform = k < 1 ? `scale(${k})` : "";
  fit.style.height = sc.h * k + "px";
  if (instant) stage.classList.add("instant");
  const svg = stage.firstElementChild;
  svg.setAttribute("viewBox", `0 0 ${sc.w} ${sc.h}`); svg.setAttribute("width", sc.w); svg.setAttribute("height", sc.h);
  svg.innerHTML = sc.bg || "";
  const old = {};
  stage.querySelectorAll(".vit").forEach(e => { old[e.dataset.id] = e; });
  sc.items.forEach(it => {
    let e = old[it.id];
    if (e) { delete old[it.id]; clearTimeout(e._gone); e.classList.remove("gone"); }
    else {
      e = document.createElement("div");
      e.dataset.id = it.id;
      e.className = "vit";
      e.innerHTML = "<span></span>";
      const f = it.from && !instant ? it.from : [it.x, it.y];
      vizPlace(e, f[0], f[1]);
      if (!it.from && !instant) e.firstChild.classList.add("pop");
      stage.appendChild(e);
      e.getBoundingClientRect();              // 시작 위치를 먼저 그려 둬야 transition이 걸린다
    }
    const span = e.firstChild, txt = String(it.text) + "|" + (it.sub || "");
    if (span.dataset.t !== txt) {
      if (span.dataset.t !== undefined && /\bflip\b/.test(it.cls || "") && !instant) { span.classList.remove("flipping"); span.getBoundingClientRect(); span.classList.add("flipping"); }
      span.dataset.t = txt;
      span.innerHTML = vEsc(it.text) + (it.sub ? `<small>${vEsc(it.sub)}</small>` : "");
    }
    span.className = span.className.split(" ").filter(c => c === "pop" || c === "flipping").concat((it.cls || "").split(" ")).join(" ");
    span.style.width = it.w ? it.w + "px" : "";
    vizPlace(e, it.x, it.y);
  });
  Object.keys(old).forEach(id => { const e = old[id]; if (instant) return e.remove(); e.classList.add("gone"); e._gone = setTimeout(() => e.remove(), 500); });
  if (instant) { stage.getBoundingClientRect(); stage.classList.remove("instant"); }
}

function vizBuild(st) {
  try { st.frames = VGEN[st.spec.type](st.spec); }
  catch (e) { st.frames = [{ sc: { w: 300, h: 40, items: [] }, msg: "그림을 만들지 못했습니다: " + e.message }]; }
  st.i = 0;
}
// 개념 정리 아래에 붙는 위젯 HTML. 상태는 VIZ[id]에, 화면은 vizPaint가 그린다
function vizHtml(q) {
  if (!q.viz || !q.viz.length) return "";
  vizStop();
  Object.keys(VIZ).forEach(k => { if (!document.getElementById(k)) delete VIZ[k]; });
  return `<div class="viz-wrap js-only"><div class="viz-h">움직임으로 보기</div>${q.viz.map(spec => {
    const id = "viz" + (++vizSeq), st = VIZ[id] = { spec: Object.assign({}, spec) };
    vizBuild(st);
    return `<div class="viz" id="${id}">
      ${spec.title ? `<div class="viz-t">${vEsc(spec.title)}</div>` : ""}
      ${VIZ_CHOICES[spec.type] ? `<div class="modes vchoice" role="group" aria-label="비교해 볼 방식">${VIZ_CHOICES[spec.type][1].map(c =>
        `<button class="mode" data-viz="${id}" data-vset="${c[0]}" aria-pressed="${(spec[VIZ_CHOICES[spec.type][0]] || "") === c[0]}">${c[1]}</button>`).join("")}</div>` : ""}
      <div class="vfit"><div class="vstage"><svg class="vbg"></svg></div></div>
      <div class="vmsg" aria-live="polite"></div>
      <div class="vctl">
        <button class="icon-btn" data-viz="${id}" data-vgo="first" title="처음으로" aria-label="처음으로">⏮</button>
        <button class="icon-btn" data-viz="${id}" data-vgo="prev" title="이전 단계 (←)" aria-label="이전 단계">◀</button>
        <button class="icon-btn vplay" data-viz="${id}" data-vgo="play">재생</button>
        <button class="icon-btn" data-viz="${id}" data-vgo="next" title="다음 단계 (→)" aria-label="다음 단계">▶</button>
        <div class="vbar" data-viz="${id}" title="눌러서 원하는 단계로 이동"><i></i></div>
        <span class="vcount"></span>
        <span class="vsp"><button class="icon-btn vspeed" data-viz="${id}" data-vgo="speed" title="재생 속도" aria-haspopup="menu" aria-expanded="false">${vizSpeed}×</button>
          <span class="vspmenu" role="menu" hidden>${VIZ_SPEEDS.map(sp => `<button role="menuitemradio" data-viz="${id}" data-vgo="setspeed" data-sp="${sp}" aria-checked="${sp === vizSpeed}">${sp}×</button>`).join("")}</span></span>
      </div>
    </div>`;
  }).join("")}</div>`;
}
function vizPaint(id, instant) {
  const st = VIZ[id], el = document.getElementById(id);
  if (!st || !el) return;
  const f = st.frames[st.i], last = st.frames.length - 1;
  vizScene(el.querySelector(".vstage"), f.sc, instant);
  el.querySelector(".vmsg").textContent = f.msg;
  el.querySelector(".vcount").textContent = `${st.i + 1} / ${last + 1}`;
  el.querySelector(".vbar i").style.width = (last ? st.i / last * 100 : 100) + "%";
  el.querySelector('[data-vgo="prev"]').disabled = el.querySelector('[data-vgo="first"]').disabled = st.i === 0;
  el.querySelector('[data-vgo="next"]').disabled = st.i === last;
  el.querySelector(".vplay").textContent = vizTimer && vizTimer.id === id ? "일시 정지" : st.i === last ? "다시 재생" : "재생";
}
function vizStop() { if (vizTimer) { const id = vizTimer.id; clearTimeout(vizTimer.h); vizTimer = null; vizPaint(id); } }
function vizTick(id) {
  const st = VIZ[id];
  vizTimer = { id, h: setTimeout(() => {
    if (!document.getElementById(id)) { vizTimer = null; return; }
    st.i++;
    if (st.i >= st.frames.length - 1) { st.i = st.frames.length - 1; vizTimer = null; return vizPaint(id); }
    vizTick(id); vizPaint(id);
  }, (st.frames[st.i].t || 1200) / vizSpeed) };
}
function vizPlay(id) {
  const st = VIZ[id];
  vizStop();
  if (st.i >= st.frames.length - 1) { st.i = 0; vizPaint(id, true); }
  vizTick(id); vizPaint(id);
}
function vizAct(t) {
  const id = t.dataset.viz, st = VIZ[id], go = t.dataset.vgo;
  if (!st) return;
  if (go === "speed") {                    // 속도 버튼: 위쪽으로 속도 목록을 펼치거나 접는다
    const menu = t.parentNode.querySelector(".vspmenu"), open = menu.hidden;
    vizMenusClose();
    menu.hidden = !open; t.setAttribute("aria-expanded", open);
    return;
  }
  if (go === "setspeed") {                 // 고른 속도는 모든 그림에 같이 쓰고 기억한다. 재생 중이면 다음 단계부터 바로 적용
    vizSpeed = +t.dataset.sp;
    try { localStorage.setItem(KEY + "-vspeed", vizSpeed); } catch (e) {}
    document.querySelectorAll(".vspeed").forEach(b => { b.textContent = vizSpeed + "×"; });
    document.querySelectorAll(".vspmenu button").forEach(b => b.setAttribute("aria-checked", +b.dataset.sp === vizSpeed));
    vizMenusClose();
    return;
  }
  if (t.dataset.vset) {
    st.spec[VIZ_CHOICES[st.spec.type][0]] = t.dataset.vset;
    t.parentNode.querySelectorAll(".mode").forEach(b => b.setAttribute("aria-pressed", b === t));
    vizStop(); vizBuild(st); vizPaint(id, true);
    return vizPlay(id);
  }
  if (go === "play") return vizTimer && vizTimer.id === id ? vizStop() : vizPlay(id);
  vizStop();
  const from = st.i;
  st.i = go === "first" ? 0 : go === "prev" ? Math.max(0, st.i - 1) : Math.min(st.frames.length - 1, st.i + 1);
  vizPaint(id, Math.abs(st.i - from) > 1);
}
function vizSeek(bar, clientX) {
  const id = bar.dataset.viz, st = VIZ[id];
  if (!st) return;
  const r = bar.getBoundingClientRect(), last = st.frames.length - 1;
  vizStop();
  st.i = Math.max(0, Math.min(last, Math.round((clientX - r.left) / r.width * last)));
  vizPaint(id, true);
}
// 정답 화면이 열리면 첫 장면을 그리고, 그림이 화면에 충분히 들어오면 한 번 자동 재생한다
function vizPaintAll() {
  const els = document.querySelectorAll(".viz");
  els.forEach(el => vizPaint(el.id, true));
  if (vizSeen) { vizSeen.disconnect(); vizSeen = null; }
  if (!els.length || !window.IntersectionObserver) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  vizSeen = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    vizSeen.unobserve(en.target);
    const st = VIZ[en.target.id];
    if (st && st.i === 0 && !vizTimer) vizPlay(en.target.id);
  }), { threshold: 0.6 });
  els.forEach(el => vizSeen.observe(el));
}
