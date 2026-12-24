"""Reads dates, ages, durations and case numbers out of a line. Plain code, no AI, so nothing can be made up.
Understands 12.03.2024, 12/03/2024, August 14, 2026, 14 August 2026, १२ मार्च २०२४, and American month-first dates."""
import re
from datetime import date, timedelta

DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
MONTH = {m: i for i, names in enumerate((("january", "jan", "जनवरी"), ("february", "feb", "फरवरी", "फ़रवरी"), ("march", "mar", "मार्च"), ("april", "apr", "अप्रैल"), ("may", "मई"),
         ("june", "jun", "जून"), ("july", "jul", "जुलाई"), ("august", "aug", "अगस्त"), ("september", "sept", "sep", "सितंबर", "सितम्बर"), ("october", "oct", "अक्टूबर", "अक्तूबर"),
         ("november", "nov", "नवंबर", "नवम्बर"), ("december", "dec", "दिसंबर", "दिसम्बर")), 1) for m in names}
NAMES = "|".join(sorted(MONTH, key=len, reverse=True))
NUMERIC = re.compile(r"(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)")
DAY_FIRST = re.compile(rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)?\s+({NAMES})\.?,?\s+(\d{{4}})(?!\d)", re.I)
MONTH_FIRST = re.compile(rf"({NAMES})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(\d{{4}})(?!\d)", re.I)
WORDS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split())} | {"thirty": 30, "sixty": 60, "ninety": 90}
SPAN = re.compile(rf"\b(\d{{1,3}}|{'|'.join(WORDS)})\s+(day|week|month)s?\b", re.I)
AGE = re.compile(r"(?<![\d./:-])(7\d|8\d|9\d|10\d)(?![\d./:-]*\d)(?!\s*(?:%|km|metres|meters|days|pages|acres|rupees|bags|feet))")
SEEN_ON = re.compile(r"(?:\bmet|\bsaw|\bvisited|\bas on|\bas of|\bseen)\b[^.]{0,18}$", re.I)
CASE_NO = [re.compile(r"\b\d:\d\d-(?:cv|cr|mj)-\d{3,5}\b"), re.compile(r"\b\d\d-\d{3,5}\b"), re.compile(r"\b(?:[A-Z]{1,5}|Appeal|Case|Petition|Suit)\s?(\d{1,5}\s?(?:/|of)\s?\d{4})\b")]


def _day(y, m, d):
    try: return date(int(y), int(m), int(d))
    except ValueError: return None


def dates(text, us=False):
    """All dates in the line, in order: [(date, where it starts, seen_on)]. seen_on: 'I met him on 19.12' is not the day jail began."""
    t, out = text.translate(DIGITS), []
    for m in NUMERIC.finditer(t):
        a, b, y = m.groups(); out.append((_day(y, a, b) if us else _day(y, b, a), m.start()))
    for m in DAY_FIRST.finditer(t): out.append((_day(m[3], MONTH[m[2].lower()], m[1]), m.start()))
    for m in MONTH_FIRST.finditer(t): out.append((_day(m[3], MONTH[m[1].lower()], m[2]), m.start()))
    return [(d, i, bool(SEEN_ON.search(t[:i]))) for d, i in sorted((x for x in out if x[0]), key=lambda x: x[1])]


def age(text):
    """The oldest age of 70 or more written in the line, or None."""
    clean = text.translate(DIGITS)
    for rx in (NUMERIC, DAY_FIRST, MONTH_FIRST): clean = rx.sub(" ", clean)
    found = [int(x) for x in AGE.findall(re.sub(r"(?:Rs\.?|\$|no\.|No\.|नं\.)\s?[\d,]+", " ", clean))]
    return max(found) if found else None


def span_days(text):
    """'lasts fourteen days' -> 14"""
    m = SPAN.search(text.translate(DIGITS))
    if not m: return None
    n = int(m[1]) if m[1].isdigit() else WORDS[m[1].lower()]
    return n * {"day": 1, "week": 7, "month": 30}[m[2].lower()]


def case_numbers(text):
    """'Second Appeal 44 of 2015' and 'SA 44/2015' both give 44/2015."""
    t, out = text.translate(DIGITS), []
    for rx in (NUMERIC, DAY_FIRST, MONTH_FIRST): t = rx.sub(" ", t)
    for rx in CASE_NO:
        for m in rx.finditer(t):
            n = re.sub(r"\s?(?:/|of)\s?", "/", m[1]) if m.groups() else m[0]
            if n not in out and not any(n in o for o in out): out.append(n)
    return out


# Plain rules for mistakes a small AI makes. They only ever set a line aside, never add one, and the screen says why.
SENT_ONLY = re.compile(r"\bserved (?:by|via) (?:electronic|e-?fil|post|mail|e-?mail)", re.I)
ATTACHMENT = re.compile(r"\bexhibit \w+ is a true (?:and correct )?copy\b|\bcertificate of service\b", re.I)
CO_ACCUSED = re.compile(r"co-?accused|सह[- ]?अभियुक्त", re.I)
CO_ACCUSED_FIRST = re.compile(r"^\W*(?:\d+\.\s*)?(?:that )?(?:the )?(?:co-?accused|सह[- ]?अभियुक्त)", re.I)      # the sentence is about the co-accused
NOT_ARRIVED = re.compile(r"\bnot (?:yet )?(?:been )?(?:received|served|come|came|arrived|returned)\b|वापस नहीं|प्राप्त नहीं|नहीं आय|नहीं लौट", re.I)
SOMETHING_MISSING = re.compile(r"\bnot\b|\bno\b|\bnever\b|yet to|await|pending|absent|unserved|without|नहीं|लंबित|अप्राप्त|शेष|बाकी", re.I)
# "In the judgment relied upon, the accused had been in jail for nine years": true of somebody, but not of this case
OLD_JUDGMENT = re.compile(r"\bjudg(?:e)?ments? (?:relied|cited|referred)|\brel(?:y|ies|ied) (?:up)?on (?:the )?(?:judg|decision|ruling)|\bthe case (?:\w+ ){0,3}(?:cites|cited|relies on)\b"
                          r"|\bin that (?:case|matter|judg(?:e)?ment)\b|\bthe court there\b|\bin the reported (?:case|decision|judg)|उद्धृत (?:निर्णय|फैसल)|उस (?:मामले|निर्णय) में", re.I)


def plain_rules(label, text):
    """-> why this line does not count, or None"""
    if label != "waits_for_case" and OLD_JUDGMENT.search(text): return "it is quoted from an older judgment, not about this case"
    if label == "has_come" and NOT_ARRIVED.search(text): return "the line says it has not come"
    if label == "has_come" and SENT_ONLY.search(text): return "it only says that a paper was sent to the other side"
    if label == "has_come" and ATTACHMENT.search(text): return "it is about a paper attached or sent, not one the court was waiting for"
    if label in ("let_out", "bail_given") and CO_ACCUSED.search(text): return "it is about another accused person"
    if label == "in_jail" and CO_ACCUSED_FIRST.search(text): return "it is about another accused person"
    if label == "no_police_report" and not SOMETHING_MISSING.search(text): return "the line does not say that anything is missing"
    return None


def heading(text):
    """'OFFICE OF THE SUPERINTENDENT, CENTRAL JAIL': capitals and no number"""
    return text.isupper() and not re.search(r"\d", text)


def make_fact(row, page, us, tonight):
    """Turns a line the AI pointed at into a fact, using only what is written there. Without the proof a fact needs, it has no effect."""
    line = next(x for x in page.lines if x.n == row["n"])
    near = [x for x in page.lines if x.para == line.para and abs(x.n - line.n) == 1]       # the sentence before or after, in the same paragraph
    here, label = dates(line.text, us), row["label"]
    own = dates(line.row_date, us) if line.row_date else []
    f = dict(label=label, page=page.n, line=line.n, text=line.text, boxes=line.boxes, date=None, date_from=None, seen_on=None, ok=True, why_not=None)
    past = [d for d, _, s in here if d <= tonight and not s]; coming = [d for d, _, _ in here if d >= tonight]
    f["seen_on"] = next((d for d, _, s in here if s), None)
    if label == "cannot_undo":
        coming = coming or [d for x in near for d, _, _ in dates(x.text, us) if d >= tonight]
        if coming: f.update(date=min(coming), date_from="line")
        else: f.update(ok=False, why_not="no coming date on this line")
    elif label == "in_jail":
        past = past or [d for x in near for d, _, s in dates(x.text, us) if d <= tonight and not s and x.n < line.n]
        if past: f.update(date=min(past), date_from="line")
        elif own and not f["seen_on"]: f.update(date=own[0][0], date_from="entry")
    elif past: f.update(date=max(past), date_from="line")
    elif own: f.update(date=own[0][0], date_from="entry")
    if label == "ill_or_old": f["age"] = age(line.text)
    if label == "temporary_order":
        days = span_days(line.text) or next((span_days(x.text) for x in near if span_days(x.text)), None)
        if days and f["date"]: f["ends"] = f["date"] + timedelta(days)
    if label in ("waits_for_case", "has_come"):
        f["cases"] = case_numbers(line.text)
        if label == "waits_for_case" and not f["cases"]: f.update(ok=False, why_not="does not say which case it waits for")
    return f
