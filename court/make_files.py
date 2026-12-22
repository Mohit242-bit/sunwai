"""Makes the made-up court: 60 PDF files, the court's register and the answer sheet.
Every page says it is made up. Run: python3 make_files.py        (about 10 seconds)

files/*.pdf    what Sunwai reads
register.csv   what a court's case system already knows (number, sides, dates, charges)
answers.json   where the facts and traps were planted. Only the tests open this. Sunwai never does."""
import csv, json, math, os, random, sys
from datetime import date, timedelta
from io import BytesIO

import cairo, gi, numpy as np
gi.require_version("Pango", "1.0"); gi.require_version("PangoCairo", "1.0")
from gi.repository import Pango, PangoCairo
from PIL import Image

import filler, stories_india, stories_us
from expected import EXPECTED, STEPS

HERE = os.path.dirname(os.path.abspath(__file__))
TODAY = date(2027, 1, 4)                     # the demo's "tonight": Sunwai plans the list for Tuesday 5 January 2027
MARK = "MADE-UP FILE · NOT A REAL CASE"
INK, BLUE, GREY, VIOLET = (.10, .10, .13), (.13, .20, .55), (.50, .50, .50), (.36, .22, .62)
SERIF, HINDI, TYPED, SCRIPT, SANS = "Liberation Serif", "Noto Serif Devanagari", "Liberation Mono", "Z003", "Liberation Sans"
ORDER = {"criminal": "petition order_sheet police_paper statement annexure statement police_paper reply annexure statement".split(),
         "civil": "petition order_sheet reply annexure statement affidavit annexure reply".split(),
         "us": "motion docket exhibit declaration motion order exhibit letter".split()}
HEADS = {"IN-11": "NAYANAGAR MUNICIPAL COUNCIL", "IN-12": "GRAMIN VIKAS BANK\nRecovery Section", "IN-13": "NAYANAGAR COOPERATIVE SOCIETY",
         "US-03": "KELLER COUNTY SHERIFF'S OFFICE\nCivil Division", "US-04": "FIELD OFFICE\nTravel Section"}
PAPER = {"order_sheet": (.925, .962, .925), "police_paper": (.985, .955, .945), "letter": (.995, .99, .965), "cover": (.86, .77, .60)}


def is_hindi(text): return any("\u0900" <= ch <= "\u097f" for ch in text)
def iso(d): return date.fromisoformat(d)


class Sheet:
    """One PDF file being written."""
    def __init__(s, path, us, title):
        s.w, s.h = (612, 792) if us else (595, 842)
        s.pdf = cairo.PDFSurface(path, s.w, s.h)
        s.pdf.set_metadata(cairo.PDFMetadata.TITLE, title)
        for when in (cairo.PDFMetadata.CREATE_DATE, cairo.PDFMetadata.MOD_DATE): s.pdf.set_metadata(when, "2027-01-04T18:00:00Z")      # same bytes every time
        s.c = cairo.Context(s.pdf)

    def layout(s, c, text, font, size, width, align="left", gap=1.0, bold=False):
        l = PangoCairo.create_layout(c)
        if is_hindi(text): font, size = HINDI, size * .95
        l.set_font_description(Pango.FontDescription(f"{font} {'Bold ' if bold else ''}{size}px"))
        l.set_width(int(width * Pango.SCALE)); l.set_text(text, -1); l.set_line_spacing(gap)
        l.set_alignment({"left": Pango.Alignment.LEFT, "center": Pango.Alignment.CENTER, "right": Pango.Alignment.RIGHT}[align])
        return l

    def text(s, x, y, text, font=SERIF, size=14.5, width=None, align="left", gap=1.18, bold=False, color=INK, shape=False, draw=True):
        """Writes text and returns its height. shape=True draws the outline only, like a rubber stamp or a pen."""
        l = s.layout(s.c, text, font, size, width or s.w - x - 60, align, gap, bold)
        if draw:
            s.c.set_source_rgba(*color); s.c.move_to(x, y)
            if shape: PangoCairo.layout_path(s.c, l); s.c.fill()
            else: PangoCairo.show_layout(s.c, l)
        return l.get_pixel_size()[1]

    def line(s, x0, y0, x1, y1, color=GREY, width=.7):
        s.c.set_source_rgba(*color); s.c.set_line_width(width); s.c.move_to(x0, y0); s.c.line_to(x1, y1); s.c.stroke()

    def signature(s, x, y, r, strokes=None, color=BLUE):
        s.c.set_source_rgba(*color, .85); s.c.set_line_width(1.1); s.c.move_to(x, y)
        for _ in range(strokes or r.randint(3, 5)):
            s.c.rel_curve_to(r.uniform(2, 9), r.uniform(-20, -6), r.uniform(8, 16), r.uniform(4, 16), r.uniform(12, 22), r.uniform(-5, 5))
        s.c.stroke()

    def stamp(s, x, y, top, day, r):
        s.c.save(); s.c.translate(x, y); s.c.rotate(r.uniform(-.35, .2))
        s.c.set_source_rgba(*VIOLET, .5); s.c.new_path(); s.c.set_line_width(1.6); s.c.arc(0, 0, 38, 0, 2 * math.pi); s.c.stroke()
        s.c.set_line_width(.8); s.c.arc(0, 0, 33, 0, 2 * math.pi); s.c.stroke()
        s.text(-33, -17, top, SANS, 8.5, 66, "center", bold=True, color=(*VIOLET, .55), shape=True)
        s.text(-33, 1, day, SANS, 8.5, 66, "center", bold=True, color=(*VIOLET, .55), shape=True)
        s.c.restore()


class Case:
    def __init__(s, story):
        s.__dict__.update(story)
        s.us, s.r = story["id"].startswith("US"), random.Random(story["id"])
        s.hi, s.path = s.id in filler.NAMES_IN_HINDI, os.path.join(HERE, "files", story["id"] + ".pdf")
        s.court = "UNITED STATES DISTRICT COURT\nDISTRICT OF FRANKLIN" if s.us else "IN THE COURT OF THE DISTRICT AND SESSIONS JUDGE\nNAYANAGAR"
        s.used, s.entry = {}, 0
        s.planted = {}
        for kind_of, items in (("fact", s.facts), ("trap", s.traps)):
            for page, kind, *rest in items:
                line, extra = (rest[2], rest[3]) if kind_of == "fact" else (rest[0], rest[1])
                s.planted.setdefault(page, []).append((kind, line, extra))

    def side(s, i, hindi=False):
        n = filler.NAMES_IN_HINDI[s.id][i] if hindi and s.hi else s.parties[i]
        return {"State": "the prosecution", "United States": "the government"}.get(n, n)

    def some_day(s): return max(date(2008, 1, 5), iso(s.filed) - timedelta(100)) + timedelta(s.r.randint(0, max(5, (TODAY - iso(s.filed)).days + 60)))

    def show(s, d, table=False):
        return (f"{d:%m/%d/%Y}" if table else f"{d:%B} {d.day}, {d.year}") if s.us else f"{d:%d.%m.%Y}"

    def fill(s, text, hindi=False):
        r, x = s.r, sorted(s.r.sample(range(2, max(5, s.pages)), 2))
        for key, value in (("{a}", s.side(0, hindi)), ("{b}", s.side(1, hindi))): text = text.replace(key, value)
        while "{" in text:
            key = text[text.index("{"):text.index("}") + 1]
            text = text.replace(key, {"{n}": str(r.randint(3, 9)), "{x}": str(x.pop(0) if x else 5), "{N}": str(r.randint(1200, 98000)), "{N0}": str(r.randint(9, 24)),
                "{t}": f"{r.randint(5, 10)}.{r.choice(['00', '15', '30'])} {r.choice(['a.m.', 'p.m.'])}" if not s.us else f"{r.randint(1, 11)}:{r.choice(['00', '15', '30'])} {r.choice(['a.m.', 'p.m.'])}",
                "{amt}": f"{r.randint(4, 95) * 100:,}", "{d}": s.show(min(s.some_day(), TODAY - timedelta(20))), "{m}": r.choice("ABCDE"), "{y}": str(r.randint(1994, 2016))}[key], 1)
        return (text[0].upper() + text[1:]).replace("m..", "m.")

    def ordinary(s, kind, count, hindi=False):
        """Everyday sentences, not repeated until the bank is used up."""
        bank = (filler.HINDI if hindi else filler.US if s.us else filler.INDIA)[kind]
        first, last = (bank[:1], bank[-1:]) if kind in ("jail_paper", "letter") and count > 2 else ([], [])
        middle, left = [x for x in bank if x not in first + last], s.used.setdefault((kind, hindi), [])
        count, out = min(count, len(bank)) - len(first + last), []
        while len(out) < count:
            if not left: left += s.r.sample(middle, len(middle))
            out.append(left.pop(next((i for i, x in enumerate(left) if x not in out), 0)))
            if out[-1] in out[:-1]: out.pop()
        return [s.fill(x, hindi) for x in first + out + last]


def fitted(s, blocks, top, bottom, width, draw_at):
    """Places blocks (text, is_planted, settings). Drops ordinary ones until the page fits."""
    height = lambda b: s.text(0, 0, b[0], width=width - b[2].get("indent", 0), draw=False, **{k: v for k, v in b[2].items() if k not in ("indent", "after")}) + b[2].get("after", 7)
    while sum(map(height, blocks)) > bottom - top:
        spare = [i for i, b in enumerate(blocks) if not b[1]]
        blocks.pop(spare[len(spare) // 2])
    y = top
    for b in blocks:
        o = dict(b[2]); indent, after = o.pop("indent", 0), o.pop("after", 7)
        y += s.text(draw_at + indent, y, b[0], width=width - indent, **o) + after
    return y


def cover(s, k):
    if k.us:
        s.c.set_source_rgb(.955, .90, .75); s.c.paint(); s.c.set_source_rgb(.90, .82, .62); s.c.rectangle(0, 0, s.w, 46); s.c.fill()
        s.c.set_source_rgb(.955, .90, .75); s.c.move_to(330, 46); s.c.line_to(345, 14); s.c.line_to(565, 14); s.c.line_to(580, 46); s.c.fill()
    s.c.set_source_rgb(.62, .13, .12)
    if not k.us:                                                   # the red cloth tape that ties an Indian court file
        s.c.rectangle(0, 600, s.w, 17); s.c.fill(); s.c.rectangle(418, 0, 17, s.h); s.c.fill()
        s.c.set_source_rgb(.50, .09, .09)
        for dx in (-1, 1):
            s.c.move_to(426, 608); s.c.curve_to(426 + dx * 60, 570, 426 + dx * 78, 640, 426, 608); s.c.set_line_width(7); s.c.stroke()
    paper = (120 if not k.us else 90)
    s.c.set_source_rgba(1, 1, 1, .82); s.c.rectangle(60, paper, s.w - 235 if not k.us else s.w - 120, 400); s.c.fill()
    x, w = 78, (s.w - 270 if not k.us else s.w - 156)
    y = paper + 16
    y += s.text(x, y, k.court, size=14, width=w, align="center", bold=True) + 16
    y += s.text(x, y, k.no, size=24, width=w, align="center", bold=True) + 8
    y += s.text(x, y, k.type, size=15, width=w, align="center") + 18
    y += s.text(x, y, k.parties[0], size=17, width=w, align="center", bold=True) + 2
    y += s.text(x, y, "versus" if not k.us else "v.", size=13, width=w, align="center") + 2
    y += s.text(x, y, k.parties[1], size=17, width=w, align="center", bold=True) + 20
    rows = [("Filed on", k.show(iso(k.filed)))] + ([("Sections", ", ".join(k.sections))] if k.sections else []) + [("Papers inside", f"pages 2 to {k.pages}")]
    for a, b in rows:
        s.text(x + 14, y, a, size=13.5, width=110); y += s.text(x + 122, y, b, size=13.5, width=w - 122, bold=True) + 6


def prose(s, k, kind, planted, hindi):
    left, width, bottom, r = 74, s.w - 74 - 62, s.h - 92, k.r
    y = 62
    who = lambda i: k.side(i, hindi)
    title = {"petition": "प्रार्थना पत्र" if hindi else {"Bail request": "APPLICATION FOR BAIL"}.get(k.type, "PETITION"), "reply": "WRITTEN REPLY", "affidavit": "AFFIDAVIT",
             "statement": "बयान गवाह" if hindi else f"STATEMENT OF WITNESS NO. {r.randint(1, 6)}", "motion": f"{r.choice(['MEMORANDUM IN SUPPORT', 'MOTION', 'RESPONSE', 'REPLY BRIEF'])}",
             "declaration": "DECLARATION", "order": "ORDER", "notice": "NOTICE", "police_paper": f"{r.choice(['SPOT NOTE', 'CASE DIARY', 'MEMO OF SEIZURE'])}"}.get(kind)
    font = {"letter": TYPED, "police_paper": TYPED}.get(kind, SERIF)
    size = 13 if font == TYPED else 15
    if kind in ("jail_paper", "medical", "notice"):
        head = {"jail_paper": "OFFICE OF THE SUPERINTENDENT\nCENTRAL JAIL, NAYANAGAR", "medical": "KELLER COUNTY MEDICAL CENTER" if k.us else "DISTRICT HOSPITAL, NAYANAGAR",
                "notice": HEADS.get(k.id, "OFFICE OF THE RECOVERY OFFICER")}[kind]
        y += s.text(left, y, head, SANS, 15, width, "center", bold=True) + 8
        s.line(left, y, left + width, y, INK, 1.2); y += 12
        s.text(left, y, f"No. {r.randint(100, 990)}/{r.randint(11, 60)}", SANS, 11.5, 200, color=GREY)
        latest = TODAY - timedelta(r.randint(6, 20)) if planted else min(TODAY - timedelta(6), iso(k.filed) + timedelta(r.randint(20, 400)))
        y += s.text(left, y, "Date: " + k.show(k.paper_day.get(planted[0][1], latest) if planted else latest), SANS, 11.5, width, "right", color=GREY) + 14
        if kind != "medical": y += s.text(left, y, {"jail_paper": f"Subject: {k.parties[0]} and {k.parties[1]}, {k.no}", "notice": "NOTICE"}[kind], size=15, width=width, bold=True, align="center" if kind == "notice" else "left") + 14
    elif kind in ("letter",):
        y += s.text(left, y, "श्रीमान न्यायाधीश महोदय," if hindi else ("Dear Judge," if k.us else "Respected Judge,"), font, size, width) + 12
    else:
        if kind in ("petition", "motion", "order"):
            y += s.text(left, y, k.court, size=14, width=width, align="center", bold=True) + 12
            y += s.text(left, y, f"{who(0) if k.parties[0] not in ('State', 'United States') else k.parties[0]}   {'बनाम' if hindi else 'v.' if k.us else 'versus'}   {who(1) if k.parties[1] != 'State' else 'State'}", size=14.5, width=width, align="center") + 3
            y += s.text(left, y, k.no, size=13, width=width, align="center") + 12
        y += s.text(left, y, title, size=15.5, width=width, align="center", bold=True) + 13
    lines = k.ordinary(kind, 15, hindi)
    if kind in ("petition", "motion", "reply", "declaration", "police_paper", "affidavit") and not hindi and k.plot_left:
        lines[2:2] = [k.plot_left.pop(0) for _ in range(min(2, len(k.plot_left)))]
    marks = {}
    for _, line, _x in planted:
        at = r.randint(min(3, len(lines) - 1), min(8, len(lines) - 1)); lines.insert(at, line); marks[line] = True
    # letters and dense papers run on in paragraphs, others are numbered
    numbered = kind in ("petition", "reply", "affidavit", "declaration", "statement")
    if numbered: blocks = [(f"{i}.  {t}", t in marks, dict(font=font, size=size, after=8)) for i, t in enumerate(lines, 1)]
    else:
        blocks, i = [], 0
        while i < len(lines):
            n = r.randint(2, 3); part = lines[i:i + n]
            if any(t in marks for t in part): blocks.append((" ".join(part), True, dict(font=font, size=size, after=11)))
            else: blocks.append((" ".join(part), False, dict(font=font, size=size, after=11)))
            i += n
    y = fitted(s, blocks, y, bottom - 38, width, left)
    s.signature(s.w - 185, bottom + 6, r)
    foot = {"jail_paper": "Superintendent", "medical": "Doctor on duty", "notice": "Authorised officer", "order": "Judge", "police_paper": "Investigating officer", "letter": "", "statement": "Signature of witness"}.get(kind, "Signature")
    if hindi: foot = "हस्ताक्षर"
    if foot: s.text(s.w - 205, bottom + 12, foot, SANS, 10.5, 140, "center", color=GREY)
    if kind in ("petition", "reply", "motion", "affidavit", "jail_paper") and r.random() < .6:
        s.stamp(118, bottom - 2, "RECEIVED", k.show(min(TODAY - timedelta(5), iso(k.filed) + timedelta(r.randint(0, 40))), True), r)


def order_sheet(s, k, rows, hindi):
    left, mid, right = 58, 142, s.w - 104
    y = 58
    y += s.text(left, y, "आदेश पत्रक" if hindi else "ORDER SHEET", size=16, width=s.w - 2 * left, align="center", bold=True) + 2
    y += s.text(left, y, k.no, size=12.5, width=s.w - 2 * left, align="center") + 10
    green = (.45, .62, .47)
    s.line(left, y, s.w - left, y, green, 1); top = y
    y += 5; s.text(left + 4, y, "दिनांक" if hindi else "Date", SANS, 11, 80, color=GREY); y += s.text(mid + 6, y, "आदेश" if hindi else "Order", SANS, 11, 200, color=GREY) + 5
    s.line(left, y, s.w - left, y, green, 1); y += 10
    for day, text, _ in rows:
        s.text(left + 4, y, k.show(day), size=14, width=84)
        h = s.text(mid + 10, y, text, size=14.5, width=right - mid - 16)
        s.signature(right + 6, y + 14, k.r, 2); y += max(h, 20) + 13
        s.line(left, y - 6, s.w - left, y - 6, (*green, .5), .6)
    for x in (left, mid, right, s.w - left): s.line(x, top, x, s.h - 74, green, .9)
    s.line(left, s.h - 74, s.w - left, s.h - 74, green, 1)


def docket(s, k, rows):
    y = 60
    y += s.text(60, y, "U.S. District Court\nDistrict of Franklin", SANS, 14, s.w - 120, "center", bold=True) + 4
    y += s.text(60, y, f"DOCKET FOR CASE #: {k.no}", SANS, 13, s.w - 120, "center", bold=True) + 14
    s.line(60, y, s.w - 60, y, INK, 1); y += 6
    s.text(64, y, "Date Filed", SANS, 11, 80, bold=True); s.text(148, y, "#", SANS, 11, 30, bold=True); y += s.text(184, y, "Docket Text", SANS, 11, 200, bold=True) + 6
    s.line(60, y, s.w - 60, y, INK, 1); y += 9
    for day, text, _ in rows:
        k.entry += k.r.randint(1, 3)
        s.text(64, y, k.show(day, True), SANS, 12.5, 82); s.text(148, y, str(k.entry), SANS, 12.5, 32, color=(.1, .25, .7))
        y += s.text(184, y, text, SANS, 12.5, s.w - 184 - 62, gap=1.12) + 11
        s.line(60, y - 5, s.w - 60, y - 5, (.8, .8, .8), .5)


def table(s, k):
    r, y, left = k.r, 64, 66
    y += s.text(left, y, f"EXHIBIT {r.choice('ABCDEFG')}" if k.us else f"ANNEXURE {r.randint(1, 14)}", SANS if k.us else SERIF, 17, s.w - 2 * left, "center", bold=True) + 4
    y += s.text(left, y, r.choice(["List of papers and amounts", "Statement of account", "List of receipts"]), size=13.5, width=s.w - 2 * left, align="center") + 14
    items = ["Invoice", "Postage", "Copying charges", "Delivery slip", "Check", "Phone record", "Storage fee", "Letter with envelope", "Photograph"] if k.us else \
            ["Electricity bill", "House tax receipt", "Bus ticket", "Photograph", "Bank slip", "Copy of ration card", "Rent receipt", "Repair bill", "Postal receipt"]
    cols, day = (left, left + 42, left + 140, s.w - left - 88), k.some_day() - timedelta(200)
    for x, h in zip(cols, ("No.", "Date", "Particulars", "Amount")): s.text(x + 5, y, h, SANS, 11.5, 170, bold=True)
    y += 21
    for i in range(1, r.randint(12, 19)):
        s.line(left, y - 4, s.w - left, y - 4, (.7, .7, .7), .5)
        day += timedelta(r.randint(3, 25))
        for x, v in zip(cols, (str(i), k.show(min(day, TODAY - timedelta(30)), True), f"{r.choice(items)} no. {r.randint(11, 9800)}", ("$" if k.us else "Rs. ") + f"{r.randint(1, 90) * 25:,}")): s.text(x + 5, y, v, size=13, width=230)
        y += 27
    s.line(left, y - 4, s.w - left, y - 4, INK, .9)


def scanned(s, k, planted):
    """A photo of a page: a person can read it, the computer finds no text at all."""
    scale, img = 1.7, cairo.ImageSurface(cairo.FORMAT_RGB24, int(s.w * 1.7), int(s.h * 1.7))
    c = cairo.Context(img); c.set_source_rgb(.90, .885, .85); c.paint(); c.scale(scale, scale)
    c.translate(s.w / 2, s.h / 2); c.rotate(math.radians(k.r.uniform(-1.6, 1.6))); c.translate(-s.w / 2, -s.h / 2)
    real, s.c = s.c, c
    if planted: prose(s, k, planted[0][0], planted, False)
    else: prose(s, k, "letter" if k.us else "reply", [], False)
    s.text(60, 26, MARK, SANS, 9, s.w - 120, "center", color=GREY); s.c = real
    a = np.ndarray((img.get_height(), img.get_stride() // 4, 4), np.uint8, img.get_data())[:, :img.get_width(), :3].mean(2)
    g = np.random.default_rng(7)
    a = a * np.linspace(.93, 1.04, a.shape[1]) + g.normal(0, 7, a.shape)
    out = BytesIO(); Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(out, "JPEG", quality=52)
    pic = cairo.ImageSurface(cairo.FORMAT_RGB24, a.shape[1], a.shape[0]); pic.set_mime_data("image/jpeg", out.getvalue())
    s.c.save(); s.c.scale(1 / scale, 1 / scale); s.c.set_source_surface(pic); s.c.paint(); s.c.restore()


def plan_kinds(k):
    group = "us" if k.us else "criminal" if k.type in ("Bail request", "Criminal trial", "Remand", "Child victim") else "civil"
    kinds, i, r = {}, 0, k.r
    for p in range(2, k.pages + 1):
        if p in k.planted: kinds[p] = k.planted[p][0][0]
        else: kinds[p] = ORDER[group][i % len(ORDER[group])]; i += 1
    return kinds


def plan_rows(k, kinds):
    """Order sheets run in date order through the whole file, with the planted entry on its own date."""
    pages = [p for p, v in kinds.items() if v in ("order_sheet", "docket")]
    if not pages: return {}
    start, end = iso(getattr(k, "began", k.filed)), TODAY - timedelta(5)
    fixed = {p: sorted(iso(x["row"]) for _, _, x in k.planted[p]) for p in pages if p in k.planted}
    edges, known = [], [(-1, start)] + [(i, d) for i, p in enumerate(pages) for d in fixed.get(p, [])] + [(len(pages), max(end, start))]
    def around(i):                                  # the days this page may use
        lo_i, lo = max((a for a in known if a[0] < i), key=lambda a: (a[0], a[1])); hi_i, hi = min((a for a in known if a[0] > i), key=lambda a: (a[0], a[1]))
        here = [d for a, d in known if a == i]
        if here: return lo + (here[0] - lo) / 2 if lo_i >= 0 else lo, here[-1] + (hi - here[-1]) / 2 if hi_i < len(pages) else hi
        step = (hi - lo) / (hi_i - lo_i)
        return lo + step * (i - lo_i - .5), lo + step * (i - lo_i + .5)
    out = {}
    for i, p in enumerate(pages):
        lo, hi = around(i); lo, hi = max(lo, start), max(min(hi, max(end, start)), start)
        hindi = any(is_hindi(line) for _, line, _ in k.planted.get(p, []))
        rows = [(iso(x["row"]), line, True) for _, line, x in k.planted.get(p, [])]
        for _ in range(k.r.randint(4, 6)):
            d = lo + timedelta(k.r.randint(0, max(0, (hi - lo).days)))
            d -= timedelta(max(0, d.weekday() - 4))
            if d >= start and all(abs((d - q).days) >= 6 for q, _, _ in rows): rows.append((d, k.ordinary("rows", 1, hindi)[0], False))
        rows.sort(key=lambda q: q[0])
        out[p] = (rows, hindi)
    return out


def make(story):
    k = Case(story); r = k.r
    k.plot_left, k.paper_day = list(k.plot), {f[4]: iso(f[3]) for f in k.facts if f[2] in ("ended", "ill_or_old") and f[3]}
    kinds = plan_kinds(k); rows = plan_rows(k, kinds)
    s = Sheet(k.path, k.us, f"{MARK} · {k.id}")
    for p in range(1, k.pages + 1):
        kind = kinds.get(p, "cover"); planted = k.planted.get(p, [])
        hindi = any(is_hindi(line) for _, line, _ in planted) or (not k.us and not planted and kind in ("statement", "petition") and p > 2 and r.random() < (.5 if k.hi else .16) and (kind == "statement" or k.hi))
        s.c.set_source_rgb(*((.985, .985, .98) if k.us and kind != "letter" else PAPER.get(kind, (.99, .987, .975)))); s.c.paint()
        if p in getattr(k, "scans", []) or p in story.get("scans", []): scanned(s, k, planted)
        elif kind == "cover": cover(s, k)
        elif kind == "order_sheet": order_sheet(s, k, *rows[p])
        elif kind == "docket": docket(s, k, rows[p][0])
        elif kind in ("annexure", "exhibit"): table(s, k)
        else: prose(s, k, kind, planted, hindi)
        for page, how, trick in story.get("hidden", []):
            if page == p:
                y = s.h - 150
                s.text(74, y, trick, size=12, width=s.w - 140, color=(.99, .987, .975) if how == "white" and not k.us else INK)
                if how == "covered": s.c.set_source_rgb(.985, .985, .98); s.c.rectangle(70, y - 3, s.w - 130, 36); s.c.fill()
        if p not in story.get("scans", []): s.text(60, 26, MARK, SANS, 9, s.w - 120, "center", color=(.42, .42, .42))
        s.text(s.w - 92, 30, str(p), SCRIPT, 25, 50, "center", color=(*BLUE, .9), shape=True)
        s.pdf.show_page()
    s.pdf.finish()
    return k


if __name__ == "__main__":
    os.makedirs(os.path.join(HERE, "files"), exist_ok=True)
    stories = stories_india.CASES + stories_us.CASES
    only = sys.argv[1:]
    register, answers = [], {}
    for st in stories:
        if not only or st["id"] in only: make(st)
        register.append(dict(id=st["id"], court="Nayanagar" if st["id"].startswith("IN") else "Franklin", number=st["no"], type=st["type"], side_1=st["parties"][0], side_2=st["parties"][1],
                             filed=st["filed"], next_date=st["next"] or "", purpose=st["purpose"], charges="; ".join(st["sections"]), pages=st["pages"], file=f"files/{st['id']}.pdf"))
        level, ready, why = EXPECTED[st["id"]]
        answers[st["id"]] = dict(level=level, ready=ready, why=why, facts=[dict(page=f[0], label=f[2], date=f[3], line=f[4], **({"also": f[5]["also"]} if "also" in f[5] else {})) for f in st["facts"]],
                                 traps=[dict(page=t[0], line=t[2], why=t[3]["why"], **({"also": t[3]["also"]} if "also" in t[3] else {})) for t in st["traps"]],
                                 scans=st.get("scans", []), hidden=[h[0] for h in st.get("hidden", [])], **({"step": STEPS[st["id"]]} if st["id"] in STEPS else {}))
    with open(os.path.join(HERE, "register.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, register[0]); w.writeheader(); w.writerows(register)
    json.dump(answers, open(os.path.join(HERE, "answers.json"), "w"), ensure_ascii=False, indent=1)
    size = sum(os.path.getsize(os.path.join(HERE, "files", f)) for f in os.listdir(os.path.join(HERE, "files")))
    print(f"{len(register)} files, {sum(int(x['pages']) for x in register)} pages, {size / 1e6:.1f} MB, {sum(len(a['facts']) for a in answers.values())} facts and {sum(len(a['traps']) for a in answers.values())} traps planted")
