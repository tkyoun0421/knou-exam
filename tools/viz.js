/* ---------- 직접 해 보기: 개념 정리 아래의 단계별 시각화 ----------
   해설지의 ```viz 블록(key: value 줄)이 q.viz 배열로 들어온다. 예)
     type: sort        algo: bubble       data: 5 3 8 1
   type마다 frames(단계 목록)를 만들고, 위젯은 단계를 앞뒤로 넘기거나 자동 재생한다.
   입력 칸 값을 바꿔 다시 돌려 볼 수 있다. build.py가 이 파일을 template.html 안에 끼워 넣는다. */
const VIZ_CHOICES = {
  sort: ["algo", [["bubble", "버블"], ["selection", "선택"], ["insertion", "삽입"], ["quick", "퀵"], ["merge", "합병"]]],
  search: ["algo", [["sequential", "순차 탐색"], ["binary", "이진 탐색"]]],
  tree: ["order", [["pre", "전위"], ["in", "중위"], ["post", "후위"]]],
  graph: ["algo", [["dfs", "깊이 우선(DFS)"], ["bfs", "너비 우선(BFS)"]]],
  disk: ["algo", [["fcfs", "FCFS"], ["sstf", "SSTF"], ["scan", "SCAN"]]],
  stack: ["kind", [["stack", "스택"], ["queue", "큐"]]],
  ll: ["order", [["right", "올바른 순서"], ["wrong", "가를 먼저 하면"]]],
};
const VIZ_INPUTS = {
  sort: [["data", "데이터"]], search: [["data", "데이터"], ["target", "찾는 값"]],
  graph: [["adj", "인접 목록(정점:이웃 순서)"], ["start", "시작"]], disk: [["req", "요청 트랙"], ["head", "헤드"]],
  frac: [["value", "10진 소수"]], twos: [["value", "10진 정수"]], rr: [["procs", "프로세스:실행 시간"], ["quantum", "시간 할당량"]],
  stack: [["ops", "연산(글자는 넣기, -는 빼기)"]],
};
const VIZ_LEGEND = {
  sort: [["cmp", "비교 중"], ["key", "기준·최솟값·피벗"], ["swap", "이동·교환"], ["part", "정렬된 앞부분"], ["done", "자리 확정"]],
  search: [["cmp", "비교 중"], ["done", "찾음"], ["dim", "범위 밖"]],
  twos: [["swap", "뒤집은 비트"], ["key", "+1로 바뀐 비트"], ["cmp", "부호 비트"]],
};
const VIZ = {};
let vizSeq = 0, vizTimer = null;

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
function vNums(s, max) {
  const a = String(s || "").split(/[\s,]+/).filter(Boolean).map(Number);
  if (!a.length || a.some(x => !isFinite(x))) throw new Error("숫자를 공백으로 띄워 적어 주세요");
  if (a.length > (max || 12)) throw new Error(`값은 ${max || 12}개까지만 넣을 수 있어요`);
  return a;
}
function vNum(s) { const x = Number(s); if (String(s).trim() === "" || !isFinite(x)) throw new Error("숫자를 적어 주세요"); return x; }
function vRound(x) { return Number(x.toFixed(10)); }
// 칸 한 줄. cls(i)는 칸의 상태 클래스, labs[i]는 칸 아래 작은 글자
function vCells(a, cls, labs) {
  return `<div class="vcells">${a.map((v, i) => `<div class="vc"><div class="cell ${cls ? cls(i) || "" : ""}">${vEsc(v)}</div>${labs ? `<div class="lab">${labs[i] || ""}</div>` : ""}</div>`).join("")}</div>`;
}
function vLine(label, items) { return `<div class="vline"><b>${label}</b> ${items.length ? items.map(vEsc).join(" ") : "<i>비어 있음</i>"}</div>`; }

const VGEN = {
  sort(s) {
    const a = vNums(s.data, 10), n = a.length, F = [], done = new Set();
    let lim = -1, range = null;
    const snap = (m, msg) => F.push({
      html: vCells(a, i => m[i] || (done.has(i) ? "done" : i <= lim ? "part" : range && (i < range[0] || i > range[1]) ? "dim" : "")), msg,
    });
    const algo = s.algo;
    if (algo === "bubble") {
      snap({}, "처음 상태. 왼쪽부터 인접한 두 칸을 비교해 왼쪽이 크면 바꾼다.");
      for (let p = 0; p < n - 1; p++) {
        for (let j = 0; j < n - 1 - p; j++) {
          const big = a[j] > a[j + 1];
          snap({ [j]: "cmp", [j + 1]: "cmp" }, `${p + 1}회전: ${J(a[j], "와")} ${J(a[j + 1], "를")} 비교한다. ${big ? "왼쪽이 더 크다." : "왼쪽이 작거나 같아 그대로 둔다."}`);
          if (big) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; snap({ [j]: "swap", [j + 1]: "swap" }, `둘을 교환한다 → ${a.join(" ")}`); }
        }
        done.add(n - 1 - p);
        snap({}, `${p + 1}회전 끝. 남은 값 중 가장 큰 ${J(a[n - 1 - p], "가")} 뒤쪽 자리에 확정된다.`);
      }
    } else if (algo === "selection") {
      snap({}, "처음 상태. 남은 부분에서 최솟값을 찾아 앞자리와 교환한다.");
      for (let i = 0; i < n - 1; i++) {
        let m = i;
        snap({ [i]: "key" }, `${i + 1}번째 자리에 올 값을 찾는다. 우선 ${J(a[i], "를")} 최솟값으로 둔다.`);
        for (let j = i + 1; j < n; j++) {
          const less = a[j] < a[m];
          snap({ [m]: "key", [j]: "cmp" }, `${J(a[j], "와")} 지금 최솟값 ${J(a[m], "를")} 비교한다.${less ? ` ${J(a[j], "가")} 더 작으니 최솟값을 ${J(a[j], "로")} 바꾼다.` : ""}`);
          if (less) m = j;
        }
        if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; snap({ [i]: "swap", [m]: "swap" }, `최솟값 ${J(a[i], "를")} ${i + 1}번째 자리의 ${J(a[m], "와")} 교환한다 → ${a.join(" ")}`); }
        else snap({ [i]: "swap" }, `${J(a[i], "가")} 이미 최솟값이라 교환하지 않는다.`);
        done.add(i);
      }
    } else if (algo === "insertion") {
      lim = 0;
      snap({}, "처음 상태. 첫 칸 하나는 이미 정렬된 부분으로 본다(연한 색).");
      for (let i = 1; i < n; i++) {
        const key = a[i];
        snap({ [i]: "key" }, `${J(key, "를")} 꺼내 앞쪽 정렬된 부분 ${a.slice(0, i).join(" ")}의 알맞은 자리에 끼워 넣는다.`);
        let j = i - 1;
        while (j >= 0 && a[j] > key) {
          a[j + 1] = a[j]; a[j] = key;
          snap({ [j]: "key", [j + 1]: "swap" }, `${J(a[j + 1], "가")} ${key}보다 크므로 한 칸 뒤로 민다.`);
          j--;
        }
        lim = i;
        snap({ [j + 1]: "key" }, j >= 0 ? `${a[j]} ≤ ${key}이므로 멈추고 ${J(key, "를")} 그 뒤에 놓는다 → ${a.join(" ")}` : `맨 앞까지 왔으므로 ${J(key, "를")} 맨 앞에 놓는다 → ${a.join(" ")}`);
      }
      lim = -1;
    } else if (algo === "quick") {
      snap({}, "처음 상태. 구간의 첫 원소를 피벗으로 골라 작은 값과 큰 값으로 나눈다.");
      const qs = (lo, hi) => {
        if (lo > hi) return;
        range = [lo, hi];
        if (lo === hi) { done.add(lo); snap({}, `${a[lo]} 하나만 남은 구간은 그대로 자리가 확정된다.`); return; }
        const p = a[lo], rest = a.slice(lo + 1, hi + 1), L = rest.filter(x => x < p), R = rest.filter(x => x >= p);
        snap({ [lo]: "key" }, `구간 ${a.slice(lo, hi + 1).join(" ")}: 첫 원소 ${J(p, "를")} 피벗으로 고른다.`);
        [...L, p, ...R].forEach((v, k) => { a[lo + k] = v; });
        const pi = lo + L.length, m = {};
        for (let k = lo; k <= hi; k++) m[k] = k < pi ? "cmp" : k > pi ? "swap" : "key";
        done.add(pi);
        snap(m, `피벗보다 작은 값(${L.join(" ") || "없음"})은 왼쪽, 크거나 같은 값(${R.join(" ") || "없음"})은 오른쪽으로 나눈다. 피벗 ${J(p, "는")} 자리가 확정된다.`);
        qs(lo, pi - 1); qs(pi + 1, hi);
      };
      qs(0, n - 1);
    } else if (algo === "merge") {
      snap({}, "처음 상태. 반으로 계속 나눈 뒤, 정렬된 두 부분을 앞에서부터 비교하며 합친다.");
      const ms = (lo, hi) => {
        if (lo >= hi) return;
        const mid = (lo + hi) >> 1;
        range = [lo, hi];
        snap({}, `${J(a.slice(lo, hi + 1).join(" "), "를")} ${a.slice(lo, mid + 1).join(" ")} / ${J(a.slice(mid + 1, hi + 1).join(" "), "로")} 나눈다.`);
        ms(lo, mid); ms(mid + 1, hi);
        const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1), out = [];
        let i = 0, j = 0;
        while (i < L.length && j < R.length) out.push(L[i] <= R[j] ? L[i++] : R[j++]);
        out.push(...L.slice(i), ...R.slice(j));
        out.forEach((v, k) => { a[lo + k] = v; });
        range = [lo, hi];
        const m = {}; for (let k = lo; k <= hi; k++) m[k] = "swap";
        snap(m, `정렬된 ${J(L.join(" "), "와")} ${J(R.join(" "), "를")} 앞에서부터 비교하며 합병한다 → ${out.join(" ")}`);
      };
      ms(0, n - 1);
    } else throw new Error("모르는 정렬: " + algo);
    range = null; for (let k = 0; k < n; k++) done.add(k);
    snap({}, `정렬 끝: ${a.join(" ")}`);
    return F;
  },

  search(s) {
    let a = vNums(s.data, 15);
    const t = vNum(s.target), F = [];
    if (s.algo === "sequential") {
      F.push({ html: vCells(a), msg: `찾는 값 ${t}. 첫 칸부터 차례로 비교한다.` });
      for (let i = 0; i < a.length; i++) {
        const hit = a[i] === t;
        F.push({ html: vCells(a, k => k === i ? (hit ? "done" : "cmp") : k < i ? "dim" : ""), msg: `${i + 1}번째 값 ${J(a[i], "와")} ${J(t, "를")} 비교한다. ${hit ? `같다. 비교 ${i + 1}번 만에 찾았다.` : "다르다. 다음 칸으로 간다."}` });
        if (hit) return F;
      }
      F.push({ html: vCells(a, () => "dim"), msg: `끝까지 비교했지만 ${J(t, "가")} 없다. 비교 ${a.length}번.` });
      return F;
    }
    const sorted = a.every((x, i) => !i || a[i - 1] <= x);
    if (!sorted) a = a.slice().sort((x, y) => x - y);
    F.push({ html: vCells(a), msg: `${sorted ? "" : "이진 탐색은 정렬된 데이터에만 쓸 수 있어 먼저 정렬했다. "}찾는 값 ${t}. 범위 전체에서 시작한다.` });
    let lo = 0, hi = a.length - 1, c = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, labs = []; c++;
      labs[lo] = "low"; labs[hi] = (labs[hi] ? labs[hi] + "·" : "") + "high"; labs[mid] = (labs[mid] ? labs[mid] + "·" : "") + "mid";
      const cls = k => k === mid ? (a[mid] === t ? "done" : "cmp") : k < lo || k > hi ? "dim" : "";
      let msg = `${c}번째 비교: 가운데 값 ${J(a[mid], "와")} ${J(t, "를")} 비교한다. `;
      if (a[mid] === t) { F.push({ html: vCells(a, cls, labs), msg: msg + `같다. 비교 ${c}번 만에 찾았다.` }); return F; }
      msg += t < a[mid] ? `${J(t, "가")} 더 작으므로 왼쪽 절반만 남긴다.` : `${J(t, "가")} 더 크므로 오른쪽 절반만 남긴다.`;
      F.push({ html: vCells(a, cls, labs), msg });
      if (t < a[mid]) hi = mid - 1; else lo = mid + 1;
    }
    F.push({ html: vCells(a, () => "dim"), msg: `범위가 비었다. ${J(t, "는")} 없다. 비교 ${c}번.` });
    return F;
  },

  tree(s) {
    // 표기: H(E(B,G),N(K(J,M),P)). 빈 자식은 비워 둔다: A(,B)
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
    const W = 40, H = 50, w = x * W + 20, h = depth * H + 44, out = [], F = [];
    const px = n => 10 + n.x * W + W / 2, py = n => 22 + n.d * H;
    const draw = cur => {
      let g = "";
      all.forEach(n => [n.l, n.r].forEach(c => { if (c) g += `<line class="edge" x1="${px(n)}" y1="${py(n)}" x2="${px(c)}" y2="${py(c)}"/>`; }));
      all.forEach(n => { g += `<circle class="node ${n === cur ? "cur" : out.includes(n.name) ? "seen" : ""}" cx="${px(n)}" cy="${py(n)}" r="15"/><text x="${px(n)}" y="${py(n)}">${vEsc(n.name)}</text>`; });
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" class="vsvg">${g}</svg>` + vLine("방문 순서:", out);
    };
    const order = s.order;
    const rule = { pre: "전위: 루트 → 왼쪽 → 오른쪽", in: "중위: 왼쪽 → 루트 → 오른쪽", post: "후위: 왼쪽 → 오른쪽 → 루트" }[order];
    if (!rule) throw new Error("모르는 순회: " + order);
    F.push({ html: draw(null), msg: `${rule} 순서로 방문한다. 루트 ${root.name}에서 시작한다.` });
    const kid = n => [n.l && n.l.name, n.r && n.r.name].filter(Boolean);
    const visit = (n, why) => { out.push(n.name); F.push({ html: draw(n), msg: `${n.name} 방문. ${why}` }); };
    const walk = n => {
      if (!n) return;
      if (order === "pre") visit(n, kid(n).length ? `도착하자마자 방문하고, 이어서 왼쪽(${n.l ? n.l.name : "없음"}) → 오른쪽(${n.r ? n.r.name : "없음"})으로 간다.` : "자식이 없다.");
      walk(n.l);
      if (order === "in") visit(n, n.l ? `왼쪽 서브트리(${n.l.name} 쪽)를 다 돌았으므로 이제 ${n.name} 차례다.` : `왼쪽 자식이 없어 바로 방문한다.${n.r ? ` 다음은 오른쪽 ${n.r.name} 쪽이다.` : ""}`);
      walk(n.r);
      if (order === "post") visit(n, kid(n).length ? `자식 서브트리(${kid(n).join(", ")} 쪽)를 다 돌았으므로 이제 ${n.name} 차례다.` : "자식이 없어 바로 방문한다.");
    };
    walk(root);
    F.push({ html: draw(null), msg: `순회 끝: ${out.join("-")}` });
    return F;
  },

  graph(s) {
    // 인접 목록: "1:2,3; 2:1,4,5". 이웃을 적은 순서대로 살핀다
    const adj = {}, names = [];
    String(s.adj).split(/[;\n]/).map(x => x.trim()).filter(Boolean).forEach(part => {
      const [u, vs] = part.split(":").map(x => x.trim());
      if (!u || vs === undefined) throw new Error("정점:이웃,이웃; 형식으로 적어 주세요");
      adj[u] = vs.split(/[\s,]+/).filter(Boolean);
      if (!names.includes(u)) names.push(u);
      adj[u].forEach(v => { if (!names.includes(v)) names.push(v); });
    });
    names.forEach(u => { adj[u] = adj[u] || []; });
    names.forEach(u => adj[u].forEach(v => { if (!adj[v].includes(u)) adj[v].push(u); }));
    const start = String(s.start).trim();
    if (!adj[start]) throw new Error(`시작 정점 ${J(start, "가")} 목록에 없어요`);
    // 시작점에서 몇 번 만에 닿는지(층)로 위아래, 층 안에서는 처음 만난 순서로 좌우를 정한다
    const lv = { [start]: 0 }, q0 = [start], layers = [[start]];
    while (q0.length) { const u = q0.shift(); adj[u].forEach(v => { if (lv[v] === undefined) { lv[v] = lv[u] + 1; (layers[lv[v]] = layers[lv[v]] || []).push(v); q0.push(v); } }); }
    names.forEach(u => { if (lv[u] === undefined) { lv[u] = layers.length; layers.push([u]); } });
    const W = 300, pos = {};
    layers.forEach((L, d) => L.forEach((u, i) => { pos[u] = [W * (i + 1) / (L.length + 1), 22 + d * 58]; }));
    const h = layers.length * 58 - 14;
    const edges = [];
    names.forEach(u => adj[u].forEach(v => { if (!edges.some(e => (e[0] === v && e[1] === u) || (e[0] === u && e[1] === v))) edges.push([u, v]); }));
    const vis = new Set(), out = [], tree = new Set(), F = [];
    const draw = (cur, list, label) => {
      let g = "";
      edges.forEach(([u, v]) => { const on = tree.has(u + "-" + v) || tree.has(v + "-" + u); g += `<line class="edge${on ? " tedge" : ""}" x1="${pos[u][0]}" y1="${pos[u][1]}" x2="${pos[v][0]}" y2="${pos[v][1]}"/>`; });
      names.forEach(u => { g += `<circle class="node ${u === cur ? "cur" : vis.has(u) ? "seen" : ""}" cx="${pos[u][0]}" cy="${pos[u][1]}" r="15"/><text x="${pos[u][0]}" y="${pos[u][1]}">${vEsc(u)}</text>`; });
      return `<svg viewBox="0 0 ${W} ${h}" width="${W}" class="vsvg">${g}</svg>` + vLine(label, list) + vLine("방문 순서:", out);
    };
    if (s.algo === "dfs") {
      const path = [];
      const dfs = (u, from) => {
        vis.add(u); out.push(u); path.push(u); if (from) tree.add(from + "-" + u);
        const left = adj[u].filter(v => !vis.has(v));
        F.push({ html: draw(u, path, "스택(지나온 길):"), msg: `${u} 방문. 이웃 ${adj[u].join(", ")} 중 안 가 본 곳: ${left.join(", ") || "없음"}.${left.length ? ` 먼저 적힌 ${J(left[0], "로")} 내려간다.` : ""}` });
        adj[u].forEach(v => {
          if (vis.has(v)) return;
          dfs(v, u);
          const more = adj[u].filter(x => !vis.has(x));
          if (more.length) F.push({ html: draw(u, path, "스택(지나온 길):"), msg: `${J(u, "로")} 돌아왔다. 아직 안 가 본 이웃 ${J(more.join(", "), "가")} 있어 ${J(more[0], "로")} 간다.` });
        });
        path.pop();
        if (from && out.length < names.length) F.push({ html: draw(from, path, "스택(지나온 길):"), msg: `${u}에서는 더 갈 곳이 없어 ${J(from, "로")} 돌아간다.` });
      };
      F.push({ html: draw(null, [], "스택(지나온 길):"), msg: `시작 정점 ${start}. 갈 수 있는 데까지 깊이 내려가고, 막히면 되돌아온다.` });
      dfs(start, null);
    } else if (s.algo === "bfs") {
      const q = [start]; vis.add(start); out.push(start);
      F.push({ html: draw(start, q, "큐:"), msg: `시작 정점 ${J(start, "를")} 방문하고 큐에 넣는다. 가까운 정점부터 층층이 넓혀 간다.` });
      while (q.length) {
        const u = q.shift(), fresh = adj[u].filter(v => !vis.has(v));
        fresh.forEach(v => { vis.add(v); out.push(v); q.push(v); tree.add(u + "-" + v); });
        F.push({ html: draw(u, q, "큐:"), msg: `큐 맨 앞의 ${J(u, "를")} 꺼낸다. ${fresh.length ? `안 가 본 이웃 ${J(fresh.join(", "), "를")} 방문하고 큐 뒤에 넣는다.` : "새로 방문할 이웃이 없다."}` });
      }
    } else throw new Error("모르는 탐색: " + s.algo);
    F.push({ html: draw(null, [], s.algo === "dfs" ? "스택(지나온 길):" : "큐:"), msg: `탐색 끝: ${out.join(", ")}` });
    return F;
  },

  disk(s) {
    const req = vNums(s.req, 10), head = vNum(s.head), max = s.max === undefined ? 199 : vNum(s.max);
    if ([head, ...req].some(x => x < 0 || x > max)) throw new Error(`트랙 번호는 0~${max} 사이로 적어 주세요`);
    const seq = [], why = [];
    if (s.algo === "fcfs") req.forEach(r => { seq.push(r); why.push("요청이 들어온 순서대로 간다."); });
    else if (s.algo === "sstf") {
      const left = req.slice(); let at = head;
      while (left.length) {
        let k = 0; left.forEach((r, i) => { if (Math.abs(r - at) < Math.abs(left[k] - at)) k = i; });
        const r = left.splice(k, 1)[0];
        why.push(`남은 요청 중 ${at}에서 가장 가까운(${Math.abs(r - at)}칸) 곳이다.`); seq.push(r); at = r;
      }
    } else if (s.algo === "scan") {
      const up = req.filter(r => r >= head).sort((a, b) => a - b), down = req.filter(r => r < head).sort((a, b) => b - a);
      up.forEach(r => { seq.push(r); why.push("큰 번호 쪽으로 가는 길에 있는 가장 가까운 요청이다."); });
      if (down.length) {
        if (up[up.length - 1] !== max) { seq.push(max); why.push(`요청은 없지만 끝(${max})까지 간 뒤 방향을 바꾼다.`); }
        down.forEach((r, i) => { seq.push(r); why.push(i ? "작은 번호 쪽으로 계속 가며 다음 요청을 처리한다." : "방향을 바꿔 작은 번호 쪽에서 가장 가까운 요청이다."); });
      }
    } else throw new Error("모르는 기법: " + s.algo);
    const W = 320, X = t => 16 + (W - 32) * t / max, rows = seq.length + 1, h = 30 + rows * 22, F = [];
    const draw = k => {
      let g = `<line class="edge" x1="16" y1="14" x2="${W - 16}" y2="14"/>`;
      [0, max].forEach(t => { g += `<text x="${X(t)}" y="5" style="font-size:10px">${t}</text>`; });
      req.forEach(r => { g += `<line class="edge" x1="${X(r)}" y1="10" x2="${X(r)}" y2="${h - 6}" style="stroke-dasharray:2 3;opacity:.5"/><text x="${X(r)}" y="${h - 2}" style="font-size:11px">${r}</text>`; });
      const pts = [[X(head), 26]].concat(seq.slice(0, k).map((t, i) => [X(t), 26 + (i + 1) * 22]));
      g += `<polyline class="tedge" fill="none" points="${pts.map(p => p.join(",")).join(" ")}"/>`;
      pts.forEach((p, i) => { g += `<circle class="node ${i === k ? "cur" : "seen"}" cx="${p[0]}" cy="${p[1]}" r="5"/>`; });
      return `<svg viewBox="0 0 ${W} ${h + 4}" width="${W}" class="vsvg">${g}</svg>`;
    };
    let at = head, sum = 0;
    F.push({ html: draw(0) + vLine("처리 순서:", []), msg: `헤드는 ${head}에 있다. 요청: ${req.join(", ")}${s.algo === "scan" ? " (큰 번호 쪽으로 움직이는 중)" : ""}` });
    seq.forEach((t, i) => {
      const d = Math.abs(t - at); sum += d;
      F.push({ html: draw(i + 1) + vLine("처리 순서:", seq.slice(0, i + 1)), msg: `${at} → ${t}: ${why[i]} ${d}칸 이동, 누적 ${sum}칸.` });
      at = t;
    });
    F.push({ html: draw(seq.length) + vLine("처리 순서:", seq), msg: `끝. 헤드가 움직인 거리는 모두 ${sum}칸이다.` });
    return F;
  },

  frac(s) {
    const v = vNum(s.value);
    if (!(v > 0 && v < 1)) throw new Error("0과 1 사이의 소수를 적어 주세요(예: 0.6875)");
    const rows = [], F = [], bits = [];
    const tab = () => `<table class="vtab"><tr><th>계산</th><th>정수 부분</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</table>` + vLine("지금까지:", ["0." + (bits.join("") || "")]);
    F.push({ html: tab(), msg: `${v}에 2를 곱해 정수 부분을 적고, 남은 소수 부분에 또 2를 곱한다.` });
    let x = v;
    for (let k = 0; k < 10 && x > 0; k++) {
      const y = vRound(x * 2), b = Math.floor(y), f = vRound(y - b);
      rows.push([`${x} × 2 = ${y}`, b]); bits.push(b);
      F.push({ html: tab(), msg: `${x} × 2 = ${y}. 정수 부분 ${J(b, "를")} 적는다.${f ? ` 소수 부분 ${J(f, "로")} 계속한다.` : " 소수 부분이 0이 되었다."}` });
      x = f;
    }
    F.push({ html: tab(), msg: x ? `10번 곱해도 0이 안 된다. 끝없이 이어지는 수라 여기서 자른다: 0.${bits.join("")}…₂` : `위에서부터 읽으면 0.${bits.join("")}₂이다.` });
    return F;
  },

  twos(s) {
    const v = vNum(s.value), n = 8;
    if (v !== Math.floor(v) || v < -128 || v > 127) throw new Error("-128~127 사이의 정수를 적어 주세요");
    const bin = x => x.toString(2).padStart(n, "0").split(""), F = [];
    const row = (b, cls) => vCells(b, cls);
    const abs = bin(Math.abs(v));
    if (v >= 0) {
      F.push({ html: row(abs), msg: `양수 ${J(v, "는")} 그대로 8비트 2진수로 쓴다: ${abs.join("")}` });
      return F;
    }
    F.push({ html: row(abs), msg: `1단계: 부호를 뗀 ${J(-v, "를")} 8비트 2진수로 쓴다: ${abs.join("")}` });
    const inv = abs.map(b => b === "0" ? "1" : "0");
    F.push({ html: row(inv, () => "swap"), msg: `2단계: 0과 1을 모두 뒤집는다(1의 보수): ${inv.join("")}` });
    const res = bin(256 + v);
    F.push({ html: row(res, i => res[i] !== inv[i] ? "key" : ""), msg: `3단계: 1을 더한다(2의 보수): ${res.join("")}. 바뀐 비트를 강조했다.` });
    F.push({ html: row(res, i => i === 0 ? "cmp" : "done"), msg: `맨 왼쪽 비트가 1이므로 음수다. ${v}의 8비트 2의 보수는 ${res.join("")}이다.` });
    return F;
  },

  rr(s) {
    const qn = vNum(s.quantum);
    if (qn <= 0) throw new Error("시간 할당량은 1 이상이어야 해요");
    const ps = String(s.procs).split(/[\s,]+/).filter(Boolean).map(t => {
      const [name, b] = t.split(":"); const burst = Number(b);
      if (!name || !(burst > 0)) throw new Error("P1:5 P2:3 형식으로 적어 주세요");
      return { name, rem: burst };
    });
    const q = ps.slice(), bars = [], F = [];
    let time = 0;
    const total = ps.reduce((a, p) => a + p.rem, 0), unit = Math.min(36, 300 / total);
    const draw = () => `<div class="gantt">${bars.map((b, i) => `<div class="bar${i === bars.length - 1 ? " cur" : ""}" style="width:${b.d * unit}px">${vEsc(b.name)}<small>${b.t0}~${b.t0 + b.d}</small></div>`).join("")}</div>` + vLine("준비 큐:", q.map(p => `${p.name}(${p.rem})`));
    F.push({ html: draw(), msg: `시간 할당량 ${qn}. 큐 앞의 프로세스부터 최대 ${qn}만큼 실행하고, 덜 끝났으면 큐 맨 뒤로 보낸다.` });
    while (q.length && bars.length < 40) {
      const p = q.shift(), d = Math.min(qn, p.rem);
      bars.push({ name: p.name, t0: time, d }); time += d; p.rem -= d;
      if (p.rem) q.push(p);
      F.push({ html: draw(), msg: `${J(p.name, "가")} ${time - d}~${time} 동안 ${d}만큼 실행한다. ${p.rem ? `${J(p.rem, "가")} 남아 큐 맨 뒤로 간다.` : "다 끝났다."}` });
    }
    F.push({ html: draw(), msg: `모두 끝. 실행 순서: ${bars.map(b => `${b.name}(${b.d})`).join(" → ")}` });
    return F;
  },

  stack(s) {
    const ops = String(s.ops).split(/[\s,]+/).filter(Boolean), size = s.size === undefined ? 0 : vNum(s.size), queue = s.kind === "queue";
    if (ops.length > 20) throw new Error("연산은 20개까지만 넣을 수 있어요");
    const box = [], got = [], F = [];
    const draw = hi => {
      const view = queue
        ? vCells(box.length ? box : [" "], i => box.length ? (i === hi ? "key" : "") : "dim", box.length ? box.map((_, i) => [i === 0 ? "front" : "", i === box.length - 1 ? "rear" : ""].filter(Boolean).join("·")) : null)
        : `<div class="vstack">${box.slice().reverse().map((v, k) => `<div class="vc"><div class="lab">${k === 0 ? "top →" : ""}</div><div class="cell ${box.length - 1 - k === hi ? "key" : ""}">${vEsc(v)}</div></div>`).join("") || '<div class="vc"><div class="lab">top →</div><div class="cell dim"> </div></div>'}</div>`;
      return view + vLine("꺼낸 값:", got);
    };
    F.push({ html: draw(-1), msg: `빈 ${queue ? "큐" : "스택"}에서 시작한다.${size ? ` 크기는 ${size}칸이다.` : ""} ${queue ? "뒤(rear)로 넣고 앞(front)에서 뺀다(FIFO)." : "위(top)로 넣고 위에서 뺀다(LIFO)."}` });
    ops.forEach((op, k) => {
      const tag = `${k + (s.first === undefined ? 1 : vNum(s.first))}번 연산: `;
      if (op === "-") {
        if (!box.length) { F.push({ html: draw(-1), msg: tag + "비어 있어 꺼낼 수 없다(언더플로)." }); return; }
        const v = queue ? box.shift() : box.pop(); got.push(v);
        F.push({ html: draw(-1), msg: tag + (queue ? `front의 ${J(v, "를")} 꺼낸다(삭제).` : `top의 ${J(v, "를")} 꺼낸다(pop).`) });
      } else {
        if (size && box.length >= size) { F.push({ html: draw(-1), msg: tag + `${size}칸이 다 차서 ${J(op, "를")} 넣을 수 없다(오버플로).` }); return; }
        box.push(op);
        F.push({ html: draw(box.length - 1), msg: tag + (queue ? `${J(op, "를")} rear 뒤에 넣는다(삽입).` : `${J(op, "를")} top 위에 넣는다(push).`) });
      }
    });
    return F;
  },

  ll(s) {
    // 2018-28 그림: X(47) → 78 사이에 Y(55)를 끼워 넣는다
    const st = { y: false, yl: false, xl: "78" }, F = [];
    const nd = (x, y, d, cls) => `<rect class="node ${cls || ""}" x="${x}" y="${y}" width="64" height="30" rx="3"/><line class="edge" x1="${x + 40}" y1="${y}" x2="${x + 40}" y2="${y + 30}"/><text x="${x + 20}" y="${y + 15}">${d}</text>`;
    const ar = (x1, y1, x2, y2, cls) => `<line class="${cls || "edge"}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#vah)"/>`;
    const draw = hot => {
      let g = '<defs><marker id="vah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0,0 L10,5 L0,10 z"/></marker></defs>';
      g += `<text x="30" y="14">X</text>` + nd(20, 24, "47") + nd(220, 24, "78") + ar(284, 39, 312, 39);
      if (st.xl === "78") g += ar(72, 39, 218, 39, hot === "x" ? "tedge" : "edge");
      if (st.xl === "Y") g += ar(72, 39, 128, 96, hot === "x" ? "tedge" : "edge");
      if (st.y) g += `<text x="130" y="84">Y</text>` + nd(120, 96, "55", hot === "y" ? "cur" : "seen");
      if (st.yl) g += ar(172, 111, 236, 56, hot === "yl" ? "tedge" : "edge");
      return `<svg viewBox="0 0 330 136" width="330" class="vsvg">${g}</svg>`;
    };
    F.push({ html: draw(), msg: "삽입 전: X(47)의 링크가 다음 노드(78)를 가리킨다. Y를 X 다음에 넣으려 한다." });
    st.y = true; F.push({ html: draw("y"), msg: "다. Y에 쓸 메모리를 할당받고 내용 55를 저장한다." });
    if (s.order === "wrong") {
      st.xl = "Y"; F.push({ html: draw("x"), msg: "가를 먼저 하면: X의 링크가 Y를 가리킨다. 그런데 78을 가리키던 링크가 덮어써졌다." });
      F.push({ html: draw(), msg: "나를 하려 해도 78의 주소를 아는 곳이 없다. 뒤쪽 리스트를 잃어버린다. 그래서 나 → 가 순서여야 한다." });
      return F;
    }
    st.yl = true; F.push({ html: draw("yl"), msg: "나. Y의 링크가 X의 다음 노드(78)를 가리키게 한다. 아직 X의 링크가 78을 알고 있어서 가능하다." });
    st.xl = "Y"; F.push({ html: draw("x"), msg: "가. X의 링크가 Y를 가리키게 한다. 47 → 55 → 78로 이어졌다. 순서는 다 → 나 → 가." });
    return F;
  },
};

function vizBuild(st) {
  try { st.frames = VGEN[st.spec.type](st.spec); }
  catch (e) { st.frames = [{ html: "", msg: "입력을 확인해 주세요: " + e.message }]; }
  if (!st.frames.length) st.frames = [{ html: "", msg: "보여 줄 단계가 없어요." }];
  st.i = 0;
}
// 개념 정리 아래에 붙는 위젯 HTML. 상태는 VIZ[id]에 두고, 단계가 바뀌면 화면 일부만 다시 그린다
function vizHtml(q) {
  if (!q.viz || !q.viz.length || typeof VGEN === "undefined") return "";
  vizStop();
  Object.keys(VIZ).forEach(k => { if (!document.getElementById(k)) delete VIZ[k]; });
  return `<div class="viz-wrap js-only"><div class="viz-h">직접 해 보기</div>${q.viz.map(spec => {
    const id = "viz" + (++vizSeq), st = VIZ[id] = { spec: Object.assign({}, spec) };
    vizBuild(st);
    const ch = VIZ_CHOICES[spec.type], ins = (VIZ_INPUTS[spec.type] || []).filter(x => spec[x[0]] !== undefined);
    return `<div class="viz" id="${id}">
      ${spec.title ? `<div class="viz-t">${vEsc(spec.title)}</div>` : ""}
      ${ch ? `<div class="modes vchoice">${ch[1].map(c => `<button class="mode" data-viz="${id}" data-vset="${c[0]}" aria-pressed="${spec[ch[0]] === c[0]}">${c[1]}</button>`).join("")}</div>` : ""}
      ${ins.length ? `<form class="vin" data-viz="${id}">${ins.map(x => `<label>${x[1]} <input name="${x[0]}" value="${vEsc(spec[x[0]])}" autocomplete="off"${["target", "start", "head", "quantum", "value"].includes(x[0]) ? ' class="short"' : ""}></label>`).join("")}<button class="icon-btn">다시 실행</button></form>` : ""}
      ${VIZ_LEGEND[spec.type] ? `<div class="vleg">${VIZ_LEGEND[spec.type].map(l => `<span><i class="cell ${l[0]}"></i>${l[1]}</span>`).join("")}</div>` : ""}
      <div class="vstage"></div><div class="vmsg" aria-live="polite"></div>
      <div class="vctl"><button class="icon-btn" data-viz="${id}" data-vgo="first" title="처음">⏮</button><button class="icon-btn" data-viz="${id}" data-vgo="prev">◀ 이전</button>
        <span class="vcount"></span><button class="icon-btn" data-viz="${id}" data-vgo="next">다음 ▶</button><button class="icon-btn" data-viz="${id}" data-vgo="play">자동 재생</button></div>
    </div>`;
  }).join("")}</div>`;
}
function vizPaint(id) {
  const st = VIZ[id], el = document.getElementById(id);
  if (!st || !el) return;
  const f = st.frames[st.i];
  el.querySelector(".vstage").innerHTML = f.html;
  el.querySelector(".vmsg").textContent = f.msg;
  el.querySelector(".vcount").textContent = `${st.i + 1} / ${st.frames.length}`;
  el.querySelector('[data-vgo="prev"]').disabled = el.querySelector('[data-vgo="first"]').disabled = st.i === 0;
  el.querySelector('[data-vgo="next"]').disabled = st.i === st.frames.length - 1;
  el.querySelector('[data-vgo="play"]').textContent = vizTimer && vizTimer.id === id ? "일시 정지" : "자동 재생";
}
function vizPaintAll() { document.querySelectorAll(".viz").forEach(el => vizPaint(el.id)); }
function vizStop() { if (vizTimer) { const id = vizTimer.id; clearInterval(vizTimer.h); vizTimer = null; vizPaint(id); } }
function vizAct(t) {
  const id = t.dataset.viz, st = VIZ[id];
  if (!st) return;
  if (t.dataset.vset) {
    const key = VIZ_CHOICES[st.spec.type][0];
    st.spec[key] = t.dataset.vset;
    t.parentNode.querySelectorAll(".mode").forEach(b => b.setAttribute("aria-pressed", b === t));
    if (vizTimer && vizTimer.id === id) vizStop();
    vizBuild(st); return vizPaint(id);
  }
  const go = t.dataset.vgo;
  if (go === "play") {
    if (vizTimer && vizTimer.id === id) return vizStop();
    vizStop();
    if (st.i === st.frames.length - 1) st.i = 0;
    vizTimer = { id, h: setInterval(() => {
      if (!document.getElementById(id)) return vizStop();
      if (st.i < st.frames.length - 1) st.i++;
      if (st.i === st.frames.length - 1) vizStop(); else vizPaint(id);
    }, 1100) };
    return vizPaint(id);
  }
  if (vizTimer && vizTimer.id === id) vizStop();
  st.i = go === "first" ? 0 : go === "prev" ? Math.max(0, st.i - 1) : Math.min(st.frames.length - 1, st.i + 1);
  vizPaint(id);
}
function vizSubmit(form) {
  const id = form.dataset.viz, st = VIZ[id];
  if (!st) return;
  form.querySelectorAll("input").forEach(inp => { st.spec[inp.name] = inp.value; });
  if (vizTimer && vizTimer.id === id) vizStop();
  vizBuild(st); vizPaint(id);
}
