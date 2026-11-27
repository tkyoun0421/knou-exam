"""시험지 그림(트리·그래프·연결 리스트·스택)을 SVG 문자열로 만든다. 색은 페이지의 CSS 변수를 따른다."""

DEFS = ('<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
        'orient="auto-start-reverse"><path class="arrow" d="M0,0 L10,5 L0,10 z"/></marker></defs>')


def _line(x1, y1, x2, y2, arrow=False):
    tail = ' marker-end="url(#ah)"' if arrow else ""
    return f'<line class="edge" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"{tail}/>'


def _text(x, y, s, style=""):
    st = f' style="{style}"' if style else ""
    return f'<text x="{x}" y="{y}"{st}>{s}</text>'


def tree() -> str:
    n = {"H": (200, 22), "E": (110, 72), "N": (290, 72), "B": (62, 124), "G": (158, 124),
         "K": (248, 124), "P": (338, 124), "J": (208, 178), "M": (288, 178)}
    e = ["HE", "HN", "EB", "EG", "NK", "NP", "KJ", "KM"]
    s = "".join(_line(*n[a], *n[b]) for a, b in e)
    s += "".join(f'<ellipse class="node" cx="{x}" cy="{y}" rx="17" ry="14"/>{_text(x, y, k)}' for k, (x, y) in n.items())
    return f'<svg viewBox="0 0 400 202" width="400">{s}</svg>'


def graph() -> str:
    n = {1: (150, 22), 2: (102, 80), 3: (198, 80), 4: (54, 138), 5: (150, 138), 6: (246, 138), 7: (198, 196)}
    e = [(1, 2), (1, 3), (2, 4), (2, 5), (3, 5), (3, 6), (5, 7), (6, 7)]
    s = "".join(_line(*n[a], *n[b]) for a, b in e)
    s += "".join(f'<circle class="node fill" cx="{x}" cy="{y}" r="17"/>{_text(x, y, k)}' for k, (x, y) in n.items())
    return f'<svg viewBox="0 0 300 220" width="300">{s}</svg>'


def _node(x, y, data, link, cls=""):
    return (f'<rect class="node {cls}" x="{x}" y="{y}" width="70" height="34" rx="3"/>'
            + _line(x + 44, y, x + 44, y + 34) + _text(x + 22, y + 17, data) + _text(x + 57, y + 17, link))


def ll_insert() -> str:
    return (f'<svg viewBox="0 0 360 170" width="360">{DEFS}'
            + _line(10, 47, 78, 47, True) + _node(80, 30, "47", "") + _line(137, 47, 208, 47, True)
            + _node(210, 30, "78", "") + _line(267, 47, 330, 47, True)
            + _text(62, 14, "X") + _line(68, 18, 86, 30, True)
            + '<ellipse class="node" cx="125" cy="128" rx="62" ry="28" style="stroke-dasharray:4 3;fill:var(--surface-2)"/>'
            + _node(90, 111, "55", "", "fill") + _text(62, 96, "Y") + _line(68, 100, 94, 111, True) + "</svg>")


def ll_head() -> str:
    return (f'<svg viewBox="0 0 400 70" width="400">{DEFS}'
            + _text(30, 35, "head") + _line(56, 35, 98, 35, True) + _node(100, 18, "30", "㉠")
            + _line(157, 35, 188, 35, True) + _node(190, 18, "㉡", "") + _line(247, 35, 288, 35, True)
            + '<rect class="node" x="290" y="18" width="70" height="34" rx="3"/>' + _line(334, 18, 334, 52)
            + _text(312, 35, "50") + _line(336, 50, 358, 20) + "</svg>")


def stack(top: int) -> str:
    """위에서부터 칸 0, 1(빈칸), 2(T), 3(S). top 화살표가 가리킬 칸 번호를 받는다."""
    x, w, h = 70, 44, 22
    s = f'<svg viewBox="0 0 130 104" width="130" style="vertical-align:middle">{DEFS}'
    s += _line(x, 4, x, 4 + 4 * h) + _line(x + w, 4, x + w, 4 + 4 * h)
    for i, c in enumerate(["", "", "T", "S"]):
        s += _line(x, 4 + (i + 1) * h, x + w, 4 + (i + 1) * h) + _text(x + w / 2, 4 + i * h + h / 2, c)
    ty = 4 + top * h + h / 2
    return s + _text(22, ty, "top", "font-size:12px") + _line(40, ty, x - 3, ty, True) + "</svg>"


FIG = {"tree": tree, "graph": graph, "ll_insert": ll_insert, "ll_head": ll_head}


def option(o: str) -> str:
    return stack(int(o.split(":")[1])) if o.startswith("stack:") else o
