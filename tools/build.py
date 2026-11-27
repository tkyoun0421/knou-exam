"""과목별 해설지(explanations.md) + 시험지 원문(questions.py) → GitHub Pages용 문제 풀이 페이지.

사용: python3 tools/build.py            # subjects/ 아래 모든 과목을 docs/ 로 빌드
     python3 tools/build.py cs-intro   # 한 과목만

과목 폴더 subjects/<slug>/ 에는 세 파일을 둔다.
  subject.json      제목·시험 이름·학년·연도 범위
  explanations.md   해설지. "# 2015학년도" 아래 "## 16. 문제 요약 — 정답 ① 답"과
                    **문제 풀이** / **보기 해설** / **개념 정리** 세 부분, 개념 정리 뒤에 선택인
                    **ELI5** / **ASD-STE**, 끝에 "# 자주 반복된 주제" 표.
                    문항 어디에든 ```viz 블록(키: 값 줄)을 두면 개념 정리 아래 "움직임으로 보기"
                    애니메이션이 붙는다(tools/viz.js, type: list·sort·search·tree·graph·disk·frac·twos·rr·stack·ll)
  questions.py      시험지 원문 Q = {"2015-16": (문제, 지문|None, 그림키|None, [보기 4개])}
"""
import html
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "tools"
SITE = "https://tkyoun0421.github.io/knou-exam"
sys.path.insert(0, str(TOOLS))
import figures  # noqa: E402

CIRCLED = "①②③④"
SUBS = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def norm(s: str) -> str:
    return re.sub(r"[\s\-,]|<[^>]+>", "", s).translate(SUBS).lower()


def md_to_html(parts: list[str]) -> list[str]:
    out = subprocess.run(["node", str(TOOLS / "md-html.mjs")], input=json.dumps(parts),
                         text=True, capture_output=True, check=True, cwd=ROOT)
    return [re.sub(r"<tbody>.*?</tbody>", merge_first_column, h, flags=re.S) for h in json.loads(out.stdout)]


def merge_first_column(m: re.Match) -> str:
    """표 첫 열에서 위아래로 같은 칸이 이어지면 rowspan으로 합친다(Markdown 표는 칸 합치기를 못 하므로)."""
    rows = re.findall(r"<tr>\n?(.*?)</tr>", m.group(0), flags=re.S)
    cells = [re.findall(r"<td[^>]*>.*?</td>", r, flags=re.S) for r in rows]
    first = [c[0] if c else "" for c in cells]
    out, i = [], 0
    while i < len(rows):
        j = i + 1
        while j < len(rows) and first[j] == first[i] and first[i] not in ("", "<td></td>"):
            j += 1
        if j - i > 1:
            cells[i][0] = cells[i][0].replace("<td", f'<td rowspan="{j - i}"', 1)
            for k in range(i + 1, j):
                cells[k] = cells[k][1:]
        i = j
    return "<tbody>" + "".join("<tr>\n" + "\n".join(c) + "\n</tr>\n" for c in cells) + "</tbody>"


VIZ_BLOCK = re.compile(r"^```viz\n(.*?)^```[ \t]*$\n?", re.M | re.S)
VIZ_TYPES = {"list", "sort", "search", "tree", "graph", "disk", "frac", "twos", "rr", "stack", "ll"}


def viz_spec(src: str, qid: str) -> dict:
    """```viz 블록의 "키: 값" 줄을 dict로. 화면의 단계별 시각화(tools/viz.js)가 받는다."""
    spec = {}
    for line in src.splitlines():
        if line.strip():
            k, sep, v = line.partition(":")
            if not sep:
                sys.exit(f"viz 블록 형식이 다릅니다({qid}): {line}")
            spec[k.strip()] = v.strip()
    if spec.get("type") not in VIZ_TYPES:
        sys.exit(f"viz 블록 type을 확인하세요({qid}): {spec.get('type')}")
    return spec


def load_glossary(path: Path) -> tuple[list[list[str]], list[tuple[str, int]]]:
    """glossary.md의 "- 용어 / 다른 이름: 설명" 줄 → ([용어, 설명] 목록, 긴 이름부터 정렬한 (이름, 번호) 목록)."""
    if not path.exists():
        return [], []
    entries, names = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"- (.+?): (.+)$", line)
        if not m:
            continue
        aliases = [a.strip() for a in m.group(1).split(" / ")]
        names += [(a, len(entries)) for a in aliases]
        entries.append([aliases[0], m.group(2).strip()])
    return entries, sorted(names, key=lambda x: -len(x[0]))


TERM_SKIP = {"code", "pre", "a", "svg", "button", "summary"}


def add_terms(h: str, names: list[tuple[str, int]]) -> str:
    """해설 HTML의 글자 부분에서 단어집 용어가 처음 나오는 곳을 <span class="term" data-g="번호">로 감싼다.
    블록마다 용어 하나당 한 번만. 앞 글자가 한글·영숫자면(더 긴 낱말의 일부) 건너뛴다."""
    if not names:
        return h
    pat = re.compile("|".join(re.escape(n) for n, _ in names))
    idx = dict(names)
    used, skip, out = set(), 0, []
    for tok in re.split(r"(<[^>]+>)", h):
        if tok.startswith("<"):
            tag = re.match(r"</?([a-zA-Z0-9]+)", tok)
            if tag and tag.group(1).lower() in TERM_SKIP and not tok.endswith("/>"):
                skip += -1 if tok.startswith("</") else 1
            out.append(tok)
            continue
        if skip:
            out.append(tok)
            continue

        def wrap(m: re.Match) -> str:
            word, g = m.group(0), idx[m.group(0)]
            before = tok[m.start() - 1] if m.start() else ""
            after = tok[m.end()] if m.end() < len(tok) else ""
            if g in used or re.match(r"[가-힣A-Za-z0-9_]", before) or (word[-1].isascii() and re.match(r"[A-Za-z0-9_]", after)):
                return word
            used.add(g)
            return f'<span class="term" tabindex="0" data-g="{g}">{word}</span>'
        out.append(pat.sub(wrap, tok))
    return "".join(out)


def parse(text: str) -> tuple[list[dict], list[str]]:
    topics, topic_names = {}, []
    body, _, tail = text.partition("# 자주 반복된 주제")
    for line in tail.splitlines():
        m = re.match(r"\| (.+?) \| (.+?) \| (.+?) \|$", line)
        if not m or m.group(1) in ("주제", "---"):
            continue
        topic_names.append(m.group(1))
        for y, nums in re.findall(r"(20\d\d)-([\d·]+)", m.group(2)):
            for n in nums.split("·"):
                topics.setdefault(f"{y}-{n}", []).append(m.group(1))

    questions = []
    for ysec in re.split(r"^# (?=20\d\d학년도)", body, flags=re.M)[1:]:
        year = ysec[:4]
        for qsec in re.split(r"^## ", ysec, flags=re.M)[1:]:
            head, rest = qsec.split("\n", 1)
            m = re.match(r"(\d+)\. (.+?) — 정답 (.+)$", head.strip())
            if not m:
                sys.exit(f"제목 형식이 다릅니다: {year} {head.strip()}")
            num, stem, ans = m.groups()
            rest = rest.strip().rstrip("-").strip()
            viz = []
            rest = VIZ_BLOCK.sub(lambda m: viz.append(viz_spec(m.group(1), f"{year}-{num}")) or "", rest)
            i_con = rest.index("**개념 정리")
            i_opt = rest.find("**보기 해설**")
            if i_opt < 0:  # 정답 풀이가 보기 해설을 겸하는 문항
                i_opt, options = i_con, ""
            else:
                options = rest[i_opt + len("**보기 해설**"):i_con].strip()
            answer = re.sub(r"^\*\*문제 풀이\*\*:?\s*", "", rest[:i_opt].strip())
            concept, _, alt = rest[i_con:].partition("**ELI5**")
            eli5, _, asd = alt.partition("**ASD-STE**")
            concept = concept.strip()
            cm = re.match(r"\*\*개념 정리(?::\s*(.+?))?\*\*:?\s*", concept)
            questions.append({
                "id": f"{year}-{num}", "year": year, "num": int(num), "stem": html.escape(stem),
                "ans": html.escape(ans), "ctitle": cm.group(1) or "", "topics": topics.get(f"{year}-{num}", []),
                "viz": viz, "md": [answer, options, concept[cm.end():], eli5.strip(), asd.strip()],
            })
    rendered = md_to_html([p for q in questions for p in q["md"]])
    for k, q in enumerate(questions):
        q["answer"], q["options"], q["concept"], q["eli5"], q["asd"] = rendered[5 * k:5 * k + 5]
        del q["md"]
    return questions, topic_names


def attach_exam(questions: list[dict], qfile: Path) -> None:
    spec = importlib.util.spec_from_file_location("questions", qfile)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    missing = [q["id"] for q in questions if q["id"] not in mod.Q]
    if missing:
        sys.exit(f"questions.py에 없는 문항: {missing}")
    for q in questions:
        text, box, fig, opts = mod.Q[q["id"]]
        assert len(opts) == 4, q["id"]
        q["text"], q["box"] = text, box
        q["fig"] = figures.FIG[fig]() if fig else ""
        q["opts"] = [figures.option(o) for o in opts]
        q["correct"] = CIRCLED.index(html.unescape(q["ans"])[0])
        # 해설지 제목의 정답 문구와 시험지 보기 원문이 맞는지 대조(그림 보기 제외)
        tail, picked = html.unescape(q["ans"])[1:].strip(), opts[q["correct"]]
        if tail and not picked.startswith("stack:") and norm(tail) not in norm(picked) and norm(picked) not in norm(tail):
            print(f"  확인 필요 {q['id']}: 해설지 '{tail}' / 시험지 '{picked}'")


def static_card(q: dict) -> str:
    """JavaScript가 돌지 않는 미리보기에서도 문제와 해설이 보이게 하는 정적 카드."""
    opts = "".join(f'<li class="opt"><span class="n">{CIRCLED[i]}</span><span>{o}</span></li>' for i, o in enumerate(q["opts"]))
    expl = f'<h4>문제 풀이</h4><div class="body">{q["answer"]}</div>'
    if q["options"]:
        expl += f'<h4>보기 해설</h4><div class="body">{q["options"]}</div>'
    expl += f'<h4>개념 정리{": " + q["ctitle"] if q["ctitle"] else ""}</h4><div class="body">{q["concept"]}</div>'
    if q["eli5"]:
        expl += f'<h4>ELI5: 쉬운 비유로</h4><div class="body">{q["eli5"]}</div>'
    if q["asd"]:
        expl += f'<h4>ASD-STE: 간결한 기술 문체로</h4><div class="body">{q["asd"]}</div>'
    return (f'<article class="card" id="q{q["id"]}"><div class="meta"><span class="yr">{q["year"]}학년도 {q["num"]}번</span>'
            + "".join(f'<span class="tag">{t}</span>' for t in q["topics"]) + "</div>"
            + f'<div class="qtext">{q["num"]}. {q["text"]}</div>'
            + (f'<div class="qbox">{q["box"]}</div>' if q["box"] else "")
            + (f'<div class="fig">{q["fig"]}</div>' if q["fig"] else "")
            + f'<ol class="opts">{opts}</ol>'
            + '<details class="expl"><summary>정답과 해설 보기</summary>'
            + f'<div class="result ok">정답 {q["ans"]}</div>{expl}</details></article>')


def static_page(questions: list[dict], url: str) -> str:
    years = sorted({q["year"] for q in questions})
    hp = url.split("://", 1)[1]
    links = (f'<a class="open-btn" href="googlechromes://{hp}">Chrome으로 열기 (iPad·iPhone)</a>'
             f'<a class="open-btn" href="intent://{hp}#Intent;scheme=https;package=com.android.chrome;end">Chrome으로 열기 (Android)</a>'
             f'<a class="open-btn ghost" href="{url}">브라우저로 열기</a>')
    return ('<div class="nojs-note"><p>이 화면은 미리보기라 문제를 눌러 푸는 기능이 꺼져 있습니다. '
            f'브라우저에서 <b>{html.escape(url)}</b> 를 열면 풀이 모드가 켜집니다. '
            '지금은 각 문제의 <b>정답과 해설 보기</b>를 눌러 확인하세요.</p>'
            f'<div class="open-row">{links}</div></div>'
            + '<nav class="toc">' + "".join(f'<a href="#y{y}">{y}학년도</a>' for y in years) + "</nav>"
            + "".join(f'<h2 class="yhead" id="y{y}">{y}학년도</h2>'
                      + "".join(static_card(q) for q in questions if q["year"] == y) for y in years))


def build_subject(slug: str) -> dict:
    src = ROOT / "subjects" / slug
    meta = json.loads((src / "subject.json").read_text(encoding="utf-8"))
    questions, topic_names = parse((src / "explanations.md").read_text(encoding="utf-8"))
    attach_exam(questions, src / "questions.py")
    url = f"{SITE}/{slug}/"
    glossary, names = load_glossary(src / "glossary.md")
    for q in questions:   # 해설에만 붙인다. 문제·보기에 붙이면 답을 알려 주게 된다
        for k in ("answer", "options", "concept", "eli5", "asd"):
            q[k] = add_terms(q[k], names)
    data = json.dumps({"questions": questions, "topics": topic_names, "glossary": glossary},
                      ensure_ascii=False).replace("</", "<\\/")
    title = f'{meta["title"]} {meta["exam"]} 기출'
    page = ((TOOLS / "template.html").read_text(encoding="utf-8")
            .replace("/*__DATA__*/null", data)
            .replace("/*__VIZ__*/", (TOOLS / "viz.js").read_text(encoding="utf-8"))
            .replace("<!--__STATIC__-->", static_page(questions, url))
            .replace("__TITLE__", html.escape(title))
            .replace("__KEY__", f"knou-exam-{slug}-v1"))
    out = ROOT / "docs" / slug / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf-8", newline="\n")
    years = sorted({q["year"] for q in questions})
    print(f"{slug}: {len(questions)}문항 → {out.relative_to(ROOT)}")
    return {"slug": slug, **meta, "count": len(questions), "first": years[0], "last": years[-1]}


def build_home(subjects: list[dict]) -> None:
    cards = "".join(
        f'<a class="subj" href="{s["slug"]}/"><span class="name">{html.escape(s["title"])}</span>'
        f'<span class="sub">{html.escape(s["exam"])} · {html.escape(s["grade"])}</span>'
        f'<span class="cnt">{s["first"]}~{s["last"]}학년도 · {s["count"]}문항</span></a>'
        for s in sorted(subjects, key=lambda s: s["title"]))
    page = (TOOLS / "home.html").read_text(encoding="utf-8").replace("<!--__SUBJECTS__-->", cards)
    (ROOT / "docs" / "index.html").write_text(page, encoding="utf-8", newline="\n")


def main() -> None:
    slugs = sys.argv[1:] or sorted(p.name for p in (ROOT / "subjects").iterdir() if (p / "subject.json").exists())
    for slug in slugs:
        build_subject(slug)
    # 첫 화면은 항상 모든 과목으로 다시 만든다
    every = sorted(p.name for p in (ROOT / "subjects").iterdir() if (p / "subject.json").exists())
    metas = []
    for slug in every:
        meta = json.loads((ROOT / "subjects" / slug / "subject.json").read_text(encoding="utf-8"))
        text = (ROOT / "subjects" / slug / "explanations.md").read_text(encoding="utf-8")
        years = sorted(set(re.findall(r"^# (20\d\d)학년도", text, flags=re.M)))
        count = len(re.findall(r"^## \d+\. ", text.partition("# 자주 반복된 주제")[0], flags=re.M))
        metas.append({"slug": slug, **meta, "count": count, "first": years[0], "last": years[-1]})
    build_home(metas)
    print(f"docs/index.html: 과목 {len(metas)}개")


if __name__ == "__main__":
    main()
