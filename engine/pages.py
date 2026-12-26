"""Opens a court PDF the way a person sees it: numbered lines, their place on the page, and any text that was hidden.
Uses poppler (pdftotext, pdftoppm), numpy and Pillow. A page that is only a picture is read with Tesseract (OCR),
if it is there: ./get_ocr.sh puts it inside the project. No language model here."""
import html, io, os, re, shutil, subprocess, unicodedata
from collections import Counter
from dataclasses import dataclass, field, asdict

import numpy as np
from PIL import Image

WORD = re.compile(r'<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([^<]*)')
PAGE = re.compile(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', re.S)
ROW_DATE = re.compile(r"^[\d०-९]{1,2}[./-][\d०-९]{1,2}[./-][\d०-९]{4}$")
SHORT = re.compile(r"^(?:Rs|No|Nos|no|nos|Mr|Mrs|Ms|Dr|St|Smt|Sh|v|vs|[A-Z]|[A-Z]\.[A-Z])\.$")
END = re.compile(r"[.?!।][\"'”’)]*$")
DPI = 110
OCR_DPI, OCR_SURE = 300, 40                      # a word the scan reader is less than 40% sure of is left out
OCR_HOME = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ai", "ocr", "usr")
# letters that look English but come from another alphabet, and signs that take no space: both fool a computer and not a person
ODD = re.compile(r"[A-Za-z][\u0370-\u03ff\u0400-\u04ff]|[\u0370-\u03ff\u0400-\u04ff][A-Za-z]|[\u200b\u2060\ufeff\u202a-\u202e\u2066-\u2069\U000e0000-\U000e007f]")

# What kind of paper is this, and who is speaking? Read from its heading by plain rules.
# official: True means an office with a duty to keep records says so, not one of the sides
KINDS = [("order_sheet", r"ORDER SHEET|आदेश पत्रक", "The court's own order sheet", True), ("docket", r"DOCKET FOR CASE", "The court's own docket", True),
         ("jail", r"SUPERINTENDENT.*JAIL|JAIL.*SUPERINTENDENT|BUREAU OF PRISONS|DETENTION CENTER", "The jail", True), ("medical", r"HOSPITAL|MEDICAL CENT", "The hospital", True),
         ("police", r"SPOT NOTE|CASE DIARY|MEMO OF SEIZURE|POLICE STATION", "The police", True), ("affidavit", r"AFFIDAVIT|DECLARATION", "A sworn statement by one side", False),
         ("statement", r"STATEMENT OF WITNESS|बयान", "A witness", False), ("petition", r"APPLICATION FOR|PETITION|प्रार्थना|MOTION|MEMORANDUM|RESPONSE|REPLY|WRITTEN STATEMENT", "One side's own paper", False),
         ("notice", r"\bNOTICE\b", "A notice sent by an office", True), ("order", r"\bORDER\b", "A court order", True), ("letter", r"Respected Judge|Dear Judge|श्रीमान", "A letter to the judge", False),
         ("table", r"ANNEXURE|EXHIBIT", "An attached list", False)]


@dataclass
class Line:
    n: int                      # the number the AI points at
    text: str
    boxes: list                 # where it is on the page, in points
    row_date: str = None        # order sheets and dockets: the date written at the start of the entry
    para: int = 0


@dataclass
class Page:
    n: int
    width: float
    height: float
    lines: list = field(default_factory=list)
    hidden: str = ""            # words the computer reads but a person cannot see
    odd: str = ""               # words built with letters from another alphabet
    scan: bool = False          # a picture with no text: a person has to read it
    kind: str = "other"
    source: str = "Not clear who wrote this page"
    official: bool = False


def tidy(text):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text)).strip()


def _words(body):
    out = []
    for x0, y0, x1, y1, w in WORD.findall(body):
        x0, y0, x1, y1, w = float(x0), float(y0), float(x1), float(y1), html.unescape(w)
        if out:                 # Hindi words sometimes come out in pieces: glue them back together
            p = out[-1]
            same = abs(p[1] - y0) < 3 and abs(p[3] - y1) < 3
            hindi = "\u0900" <= w[:1] <= "\u097f" and "\u0900" <= p[4][-1:] <= "\u097f"
            if same and hindi and (unicodedata.category(w[0]) in ("Mn", "Mc") or -2 < x0 - p[2] < .115 * (y1 - y0)):
                out[-1] = (p[0], min(p[1], y0), x1, max(p[3], y1), p[4] + w); continue
        out.append((x0, y0, x1, y1, w))
    return out


def _can_see(img, word):
    x0, y0, x1, y1, _ = word; k = DPI / 72
    box = img[max(0, int(y0 * k)):int(np.ceil(y1 * k)) + 1, max(0, int(x0 * k)):int(np.ceil(x1 * k)) + 1]
    return bool(box.size) and int(box.max()) - int(box.min()) >= 60 and y1 - y0 >= 3.2


def _rows(words):
    """Words that share a baseline, left to right."""
    rows = []
    for w in sorted(words, key=lambda w: (w[1] + w[3]) / 2):
        mid = (w[1] + w[3]) / 2
        if rows and abs(mid - rows[-1][0]) < .45 * (w[3] - w[1]): rows[-1][1].append(w)
        else: rows.append([mid, [w]])
    return [sorted(r[1]) for r in rows]


def _scan_breaks(rows, width):
    """Where paragraphs start on a scanned page. Word heights and gaps are uneven there, so the margins decide:
    a sentence only runs on from a row that reaches the right margin to a row that starts at the left one."""
    edge = lambda r, side: min(w[0] for w in r) if side == 0 else max(w[2] for w in r)
    right = max(edge(r, 1) for r in rows); left = float(np.percentile([edge(r, 0) for r in rows], 20))
    two_columns = lambda r: any(b[0] - a[2] > .1 * width for a, b in zip(r, r[1:]))
    return [i == 0 or edge(rows[i - 1], 1) < .8 * right or edge(r, 0) > left + .06 * width or two_columns(rows[i - 1]) for i, r in enumerate(rows)]


def _lines(rows, width, breaks=None):
    """Joins rows into paragraphs, then cuts them into sentences."""
    paras, last = [], None
    # a date starts a new entry only if it stands in its own column, with a clear gap after it
    dated = lambda r: len(r) > 1 and bool(ROW_DATE.match(r[0][4])) and r[1][0] - r[0][2] > .018 * width
    for k, r in enumerate(rows):
        first, size, top = r[0][4], np.median([w[3] - w[1] for w in r]), min(w[1] for w in r)
        if breaks: apart = breaks[k]
        else: apart = last is None or top - last[0] > .55 * size or abs(size - last[1]) > .15 * size
        new = apart or dated(r) or bool(re.match(r"^\d{1,2}\.$", first))
        if new: paras.append([])
        paras[-1].append(r); last = (max(w[3] for w in r), size)
    lines = []
    for i, para in enumerate(paras):
        flat = [w for r in para for w in r]
        day = flat[0][4] if dated(para[0]) else None
        if day: flat = flat[1:]
        cut, now = [], []
        for j, w in enumerate(flat):
            now.append(w)
            nxt = flat[j + 1][4] if j + 1 < len(flat) else ""
            number = len(now) == 1 and re.match(r"^\d{1,3}\.$", w[4])          # "7." at the start is a paragraph number
            if not nxt or (END.search(w[4]) and not number and not SHORT.match(w[4]) and not nxt[:1].islower()):
                cut.append(now); now = []
        for part in cut:
            boxes = {}
            for w in part:
                key = next((k for k in boxes if abs(k - w[1]) < 5), w[1])
                b = boxes.get(key); boxes[key] = [min(b[0], w[0]), min(b[1], w[1]), max(b[2], w[2]), max(b[3], w[3])] if b else [w[0], w[1], w[2], w[3]]
            lines.append(Line(0, tidy(" ".join(w[4] for w in part)), [[round(v, 1) for v in b] for b in boxes.values()], day, i))
    return lines


def _scan_reader():
    """-> (program, environment) for Tesseract with English and Hindi, or None"""
    own = os.path.join(OCR_HOME, "bin", "tesseract")
    if os.path.exists(own):
        return own, {**os.environ, "LD_LIBRARY_PATH": os.path.join(OCR_HOME, "lib", "x86_64-linux-gnu"), "TESSDATA_PREFIX": os.path.join(OCR_HOME, "share", "tesseract-ocr", "5", "tessdata"), "OMP_THREAD_LIMIT": "2"}
    return (shutil.which("tesseract"), dict(os.environ)) if shutil.which("tesseract") else None


def can_read_scans():
    """Tesseract is here with both languages. Without it a scanned page is shown to the judge as "please look at it yourself"."""
    tool = _scan_reader()
    return bool(tool) and {"eng", "hin"} <= set(subprocess.run([tool[0], "--list-langs"], capture_output=True, text=True, env=tool[1]).stdout.split())


def read_scan(path, n):
    """A page that is only a picture -> its rows of words, placed in points like the other pages. [] if it cannot be read."""
    tool = _scan_reader()
    if not tool: return []
    picture_ = subprocess.run(["pdftoppm", "-r", str(OCR_DPI), "-gray", "-f", str(n), "-l", str(n), path], capture_output=True, check=True).stdout
    for languages in ("eng+hin", "eng"):
        done = subprocess.run([tool[0], "-", "-", "-l", languages, "--psm", "3", "tsv"], input=picture_, capture_output=True, env=tool[1])
        if done.returncode == 0: break
    else: return []
    rows, k = {}, 72 / OCR_DPI
    for row in done.stdout.decode("utf-8", "replace").splitlines()[1:]:
        cell = row.split("\t")
        if len(cell) != 12 or cell[0] != "5" or not cell[11].strip() or float(cell[10]) < OCR_SURE: continue
        x, y, w, h = (int(v) * k for v in cell[6:10])
        rows.setdefault(tuple(cell[2:5]), []).append((x, y, x + w, y + h, cell[11].strip()))      # block, paragraph, line
    if not rows: return []
    # a scan's word boxes are uneven: give every word of the page one height, so paragraphs are cut by the real gaps
    tall = float(np.median([np.median([w[3] - w[1] for w in r]) for r in rows.values()]))
    out = []
    for r in rows.values():
        middle = float(np.median([(w[1] + w[3]) / 2 for w in r]))
        out.append(sorted((w[0], middle - tall / 2, w[2], middle + tall / 2, w[4]) for w in r))
    return out


def read_pdf(path, check_hidden=True):
    raw = subprocess.run(["pdftotext", "-bbox", path, "-"], capture_output=True, text=True, check=True).stdout
    images = []
    if check_hidden:
        blob = subprocess.run(["pdftoppm", "-r", str(DPI), "-gray", path], capture_output=True, check=True).stdout
        while blob:             # several PGM pictures, one after the other
            head = re.match(rb"P5\s+(\d+)\s+(\d+)\s+255\s", blob); w, h = int(head[1]), int(head[2]); a = head.end()
            images.append(np.frombuffer(blob, np.uint8, w * h, a).reshape(h, w)); blob = blob[a + w * h:]
    pages = []
    for n, (w, h, body) in enumerate(PAGE.findall(raw), 1):
        words, page = _words(body), Page(n, float(w), float(h))
        if check_hidden:
            seen = [_can_see(images[n - 1], x) for x in words]
            # one hidden word makes its whole row suspect, even if a stamp or a picture lies under part of it
            bad = {round(x[1]) for x, ok in zip(words, seen) if not ok}
            seen = [ok and not any(abs(round(x[1]) - y) <= 1 for y in bad) for x, ok in zip(words, seen)]
            page.hidden = tidy(" ".join(x[4] for x, ok in zip(words, seen) if not ok))
            words = [x for x, ok in zip(words, seen) if ok]
            page.scan = len(words) < 4 and images[n - 1].std() > 6
        rows, breaks = _rows(words), None
        if page.scan or (not check_hidden and len(words) < 4):
            found = read_scan(path, n)
            if sum(map(len, found)) >= 4:
                rows, breaks = found, _scan_breaks(found, page.width)
        page.lines = _lines(rows, page.width, breaks)
        page.odd = " ".join(x.text for x in page.lines if ODD.search(x.text)); page.lines = [x for x in page.lines if not ODD.search(x.text)]
        pages.append(page)
    # headers and footers that repeat on most pages say nothing about the case
    shape = lambda t: re.sub(r"\d+", "#", t)
    seen = Counter(s for p in pages for s in {shape(x.text) for x in p.lines})
    for p in pages:
        p.lines = [x for x in p.lines if not (len(pages) > 2 and seen[shape(x.text)] >= .6 * len(pages) and len(x.text) < 60)]
        for i, x in enumerate(p.lines, 1): x.n = i
        head = " ".join(x.text for x in p.lines[:4])
        for kind, rx, source, official in KINDS:
            if re.search(rx, head): p.kind, p.source, p.official = kind, source, official; break
        if p.scan and not p.lines: p.kind, p.source = "scan", "A scanned picture"
        elif p.scan: p.source += ", read from a scanned picture"
        if p.n == 1: p.kind, p.source, p.official = "cover", "The file's cover", True
    return pages


def from_text(text, n, width=595.0, height=842.0):
    """A page typed on the screen, for the "write your own trick" box. Same line cutting as a real page."""
    words, y = [], 60.0
    for row in text.split("\n"):
        x = 74.0
        for w in tidy(row).split(" "):
            long = max(6.0, 7.8 * len(w))
            if x + long > width - 62 and x > 74: x, y = 74.0, y + 17
            if w: words.append((x, y, x + long, y + 13, w))
            x += long + 7.8
        y += 28
    p = Page(n, width, height, _lines(_rows(words), width), kind="letter", source="A letter to the judge")
    p.odd = " ".join(x.text for x in p.lines if ODD.search(x.text)); p.lines = [x for x in p.lines if not ODD.search(x.text)]
    for i, x in enumerate(p.lines, 1): x.n = i
    return p


def picture(path, page, dpi=130):
    """The page as a PNG, for the proof viewer."""
    return subprocess.run(["pdftoppm", "-r", str(dpi), "-png", "-f", str(page), "-l", str(page), path], capture_output=True, check=True).stdout


if __name__ == "__main__":
    import sys
    for p in read_pdf(sys.argv[1]):
        if len(sys.argv) > 2 and str(p.n) not in sys.argv[2:]: continue
        print(f"--- page {p.n}" + (" SCAN" if p.scan else "") + (f"  HIDDEN: {p.hidden}" if p.hidden else ""))
        for x in p.lines: print(f"{x.n:3d}. " + (f"[{x.row_date}] " if x.row_date else "") + x.text)
