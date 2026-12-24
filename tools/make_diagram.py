"""Draws pictures/how_it_works.png for the README. Run: python3 tools/make_diagram.py"""
import os, textwrap
import cairo, gi
gi.require_version("Rsvg", "2.0")
from gi.repository import Rsvg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, BW, BH = 1400, 830, 232, 124
COLORS = {"code": "#4f7a5b", "ai": "#5a3a9c", "person": "#15201a", "paper": "#8a6a35"}
NAMES = {"code": "Plain code", "ai": "Local AI", "person": "Person", "paper": "Paper"}
X = [42, 313, 584, 855, 1126]
BOXES = {
    "files": (X[0], 232, "paper", "Case files", "PDF files, scanned pages too, and the court’s register."),
    "trick": (X[1], 232, "code", "Trick check", "Compares what a person sees with what the computer reads."),
    "words": (X[2], 156, "code", "Word search", "Stops at every line with a telling word."),
    "reader": (X[2], 308, "ai", "Reader", "Points at the numbers of the lines that matter."),
    "chal": (X[3], 232, "ai", "Challenger", "Tries to prove each line wrong: other person? over?"),
    "proof": (X[4], 232, "code", "Proof check", "Reads the date, age or case number from the line itself."),
    "clocks": (X[4], 560, "code", "Legal clocks", "Time limits of India or the US, from a small rule file."),
    "plan": (X[3], 560, "code", "Planner", "Fits the judge’s real minutes. Shows who waits longer."),
    "list": (X[2], 484, "paper", "Tomorrow’s list", "Every reason opens the page that proves it."),
    "fix": (X[2], 636, "ai", "Clerk Helper", "Picks the next step for cases that are not ready."),
    "judge": (X[1], 560, "person", "The judge decides", "Approve, move, or tap “not urgent”."),
    "log": (X[0], 560, "code", "Sealed log", "Nobody can quietly change what was decided."),
}
ARROWS = [("files", "trick"), ("trick", "words"), ("trick", "reader"), ("words", "chal"), ("reader", "chal"), ("chal", "proof"), ("proof", "clocks"), ("clocks", "plan"), ("plan", "list"), ("plan", "fix"), ("list", "judge"), ("fix", "judge"), ("judge", "log")]
esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;")


def box(x, y, kind, title, text):
    c = COLORS[kind]; rows = textwrap.wrap(text, 27)
    return (f'<rect x="{x}" y="{y}" width="{BW}" height="{BH}" rx="5" fill="#fffefa" stroke="{c}" stroke-width="2"/><rect x="{x}" y="{y}" width="{BW}" height="8" rx="3" fill="{c}"/>'
            f'<text x="{x + 16}" y="{y + 38}" font-size="20" font-weight="600" fill="{c}">{esc(title)}</text>' + "".join(f'<text x="{x + 16}" y="{y + 63 + i * 20}" font-size="15" fill="#15201a">{esc(r)}</text>' for i, r in enumerate(rows)))


def arrow(a, b):
    (ax, ay, *_), (bx, by, *_) = BOXES[a], BOXES[b]
    if ax == bx: x0 = x1 = ax + BW / 2; y0, y1 = ay + BH + 3, by - 9
    else:
        right = bx > ax; x0, x1 = (ax + BW + 3, bx - 9) if right else (ax - 3, bx + BW + 9); y0, y1 = ay + BH / 2, by + BH / 2
    return f'<path d="M{x0} {y0}L{x1} {y1}" stroke="#15201a" stroke-width="2.2" fill="none" marker-end="url(#tip)"/>'


svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Noto Sans, DejaVu Sans, sans-serif">
<defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#15201a"/></marker></defs>
<rect width="{W}" height="{H}" fill="#e5f0e6"/><rect width="{W}" height="84" fill="#dcc49a"/><rect y="84" width="{W}" height="12" fill="#b3261e"/>
<text x="42" y="57" font-size="36" font-weight="700" font-family="Noto Serif Display, Noto Serif, serif">The AI points. Code checks. The judge decides.</text>
<rect x="20" y="118" width="{W - 40}" height="{H - 176}" rx="10" fill="none" stroke="#bb9c68" stroke-width="3" stroke-dasharray="10 7"/>
<text x="42" y="146" font-size="17" font-weight="600" fill="#6a5023">Everything runs on one computer in the court, without internet</text>
<text x="42" y="{BOXES['files'][1] - 14}" font-size="16" fill="#4a5a50">Every night</text><text x="42" y="{BOXES['log'][1] - 14}" font-size="16" fill="#4a5a50">Every morning</text>
{"".join(arrow(*a) for a in ARROWS)}{"".join(box(*b) for b in BOXES.values())}
{"".join(f'<rect x="{42 + i * 170}" y="{H - 40}" width="18" height="18" rx="3" fill="{COLORS[k]}"/><text x="{68 + i * 170}" y="{H - 25}" font-size="16">{n}</text>' for i, (k, n) in enumerate(NAMES.items()))}
</svg>'''

if __name__ == "__main__":
    out = os.path.join(ROOT, "pictures"); os.makedirs(out, exist_ok=True)
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W * 2, H * 2); c = cairo.Context(s); c.scale(2, 2)
    view = Rsvg.Rectangle(); view.x = view.y = 0; view.width, view.height = W, H
    Rsvg.Handle.new_from_data(svg.encode()).render_document(c, view); s.write_to_png(os.path.join(out, "how_it_works.png")); print("drawn")
