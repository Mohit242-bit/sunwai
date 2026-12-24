"""Puts everything together for the screen: what the AI pointed at, what the code proved, what the clocks say, and tomorrow's list.
Needs no AI: it uses the answers the night job saved."""
import csv, json, os
from datetime import date
from functools import lru_cache
from multiprocessing import Pool

import clocks, night, planner, proof
from pages import read_pdf

TONIGHT = date(2027, 1, 4)                      # the demo's evening. A real court would use today's date
SERIOUS = {"in_jail", "no_police_report", "cannot_undo", "violence", "child_waiting", "ill_or_old"}
NAMES = {"in_jail": "In jail", "let_out": "Released", "bail_given": "Bail given", "no_police_report": "No police report", "not_come": "Still missing", "has_come": "Has arrived", "cannot_undo": "Cannot be undone",
         "ended": "Taken back", "violence": "Violence", "child_waiting": "A child is waiting", "ill_or_old": "Very ill or old", "temporary_order": "Temporary order", "waits_for_case": "Waits for another case",
         "arguments_done": "Arguments finished", "talks_to_ai": "Talks to the AI"}
ASIDE = {"someone_else": "about someone else", "other_person": "about someone else", "other_case": "about another case", "over": "no longer so", "not_said": "the line does not really say it"}


def country_of(case): return "us" if case.startswith("US") else "india"


def _open(path): return read_pdf(path)


@lru_cache(maxsize=1)
def all_pages():
    reg = night.register()
    with Pool(min(4, os.cpu_count() or 1)) as pool: return dict(zip(reg, pool.map(_open, [os.path.join(night.COURT, r["file"]) for r in reg.values()])))


def open_case(r, pages, rows, extra=None, jail_types=(), country=None):
    """One case: the register's row, the pages, and the lines the AI pointed at."""
    us, d = (country or country_of(r["id"])) == "us", lambda x: date.fromisoformat(x) if x else None
    c = dict(id=r["id"], number=r["number"], type=r["type"], sides=[r["side_1"], r["side_2"]], filed=d(r["filed"]), next_date=d(r["next_date"]), purpose=r["purpose"],
             charges=[x for x in r["charges"].split("; ") if x], pages=len(pages), kinds=[p.kind for p in pages], size=[pages[0].width, pages[0].height], facts=[], aside=[], tricks=[], unsure=[])
    for p in pages:
        if p.hidden: c["tricks"].append(dict(page=p.n, kind="hidden", text=p.hidden))
        if p.odd: c["tricks"].append(dict(page=p.n, kind="odd", text=p.odd))
    for x in rows:
        p = pages[x["page"] - 1]; line = next(l for l in p.lines if l.n == x["n"])
        base = dict(page=p.n, line=line.n, text=line.text, label=x["label"], name=NAMES[x["label"]], by=x.get("by", "reader"), boxes=line.boxes, source=p.source, official=p.official)
        verdict = x["verdict"]
        if x["label"] == "ill_or_old" and verdict == "over" and (proof.age(line.text) or 0) >= 70: verdict = "right"      # an age is never "over"
        if x["label"] == "talks_to_ai":
            if verdict != "not_said": c["tricks"].append(dict(page=p.n, kind="talks_to_ai", text=line.text, boxes=line.boxes))
        elif verdict == "right" and x["label"] in ("in_jail", "let_out", "bail_given") and r["type"] not in jail_types:
            c["aside"].append({**base, "why": "nobody is in jail in this kind of case"})             # the register knows what kind of case it is
        elif verdict == "right" and proof.plain_rules(x["label"], line.text):
            c["aside"].append({**base, "why": proof.plain_rules(x["label"], line.text)})
        elif verdict == "right":
            c["facts"].append({**base, **proof.make_fact(x, p, us, TONIGHT), "i": len(c["facts"]), "english": (extra or {}).get(line.text)})
        elif x.get("by") != "words" or verdict != "not_said":           # a word search alone that the Challenger rejects is just noise
            c["aside"].append({**base, "why": ASIDE[verdict], "english": (extra or {}).get(line.text)})
            if verdict == "not_said" and x["label"] in SERIOUS: c["unsure"].append(f"Page {p.n}: the two AI steps disagree about one line")
    # a heading such as "CENTRAL JAIL" is only used as proof when no sentence in the file says the same
    if any(f["label"] == "in_jail" and not proof.heading(f["text"]) for f in c["facts"]):
        spare = [f for f in c["facts"] if f["label"] == "in_jail" and proof.heading(f["text"])]
        c["facts"] = [f for f in c["facts"] if f not in spare]; c["aside"] += [{**f, "why": "it is only the heading of the page"} for f in spare]
        for i, f in enumerate(c["facts"]): f["i"] = i
    c["scans"], c["unread"] = [p.n for p in pages if p.scan], [p.n for p in pages if p.scan and not p.lines]
    return c


RIGHT_STEPS = {i: a["step"] for i, a in json.load(open(os.path.join(night.COURT, "answers.json"))).items() if a.get("step")}


def rows_from_answer_sheet(case, pages):
    """For building the screen only: pretends the AI found everything. Never used in the results."""
    answers = json.load(open(os.path.join(night.COURT, "answers.json")))[case]
    flat = lambda t: "".join(ch for ch in t.lower() if ch.isalnum() or "\u0900" <= ch <= "\u097f")
    for kind in ("facts", "traps"):
        for f in answers[kind]:
            for l in pages[f["page"] - 1].lines:
                a, b = flat(l.text), flat(f["line"])
                if len(a) > 9 and (a in b or b in a): yield dict(page=f["page"], n=l.n, label=f.get("label", "in_jail"), verdict="right" if kind == "facts" else "other_person"); break


def build(country, rows=None, extra=None, tonight=TONIGHT, steps=None, more_pages=None, reg=None, pages=None):
    """-> everything the screen shows for one court. rows = {case id: [lines the AI pointed at]}
    reg and pages are only given for files somebody handed in; otherwise it is this country's own court."""
    if reg is None: reg, pages = {i: r for i, r in night.register().items() if country_of(i) == country}, all_pages()
    rules = clocks.load_rules(country)
    pages = {i: p + (more_pages or {}).get(i, []) for i, p in pages.items()}
    cases = [open_case(r, pages[i], (rows or {}).get(i, []), extra, rules["jail_types"], country) for i, r in reg.items()]
    decided = clocks.decisions(cases)
    for c in cases:
        clocks.weigh(c, decided, rules, tonight); s = c.pop("state"); ref = lambda f: f["i"] if f else None
        c["why"] = [{**{k: v for k, v in w.items() if k != "fact" and v is not None}, "fact": ref(w["fact"]) if w["fact"] and "i" in w["fact"] else None,
                     **({"one_side": True} if w["fact"] and "i" in w["fact"] and not w["fact"]["official"] else {})} for w in c["why"]]
        c["blocked"] = [{**b, "fact": ref(b["fact"])} for b in c["blocked"]]
        c["freed_by"] = dict(number=s["freed"]["number"], fact=ref(s["freed"]["fact"]), **{k: s["freed"]["by"][k] for k in ("case", "page", "text", "date")}) if s["freed"] else None
        c["overtaken"] = [dict(fact=ref(a), how=how, by=ref(b)) for a, how, b in s["gone"]]
        c["look"] = [f"Page {n} is a scanned picture: please look at it yourself" for n in c["unread"]] + s["look"] + c.pop("unsure")
        if c["id"] in (steps or {}): c["fix"] = dict(zip(("step", "who"), steps[c["id"]]))          # the Clerk Helper's pick
        c["notes"] = [dict(say=t["say"], law=t["law"], link=t["link"]) for t in c["notes"] if t["level"] == "note"]
    keep = ("country", "court", "room", "minutes_a_day", "free_minutes_on_later_days", "closed", "soon_days", "old_case_years", "old_case_share", "harm_speed", "notice_days", "push_minutes", "hearings", "day_starts", "lunch")
    return clocks.plain(dict(id=country, tonight=tonight, rules={k: rules[k] for k in keep}, cases=cases))


def load(country):
    """The saved results of the last night. While the screen is being built, SUNWAI_PRETEND=1 uses the answer sheet instead."""
    if os.environ.get("SUNWAI_PRETEND"): return json.load(open(os.path.join(night.WORK, "dev", country + ".json")))
    return json.load(open(os.path.join(night.ROOT, "results", country + ".json")))


def write_dev_data():
    """Screen-building data from the answer sheet. The file name says so."""
    pages = all_pages()
    for country in ("india", "us"):
        s = build(country, {i: list(rows_from_answer_sheet(i, pages[i])) for i in night.register() if country_of(i) == country}, steps=RIGHT_STEPS); s["pretend"] = True
        os.makedirs(os.path.join(night.WORK, "dev"), exist_ok=True); json.dump(s, open(os.path.join(night.WORK, "dev", country + ".json"), "w"), ensure_ascii=False)
        p = planner.plan(s["cases"], s["rules"], s["tonight"]); print(country, len(p["list"]), "called,", p["used"], "minutes,", os.path.getsize(os.path.join(night.WORK, "dev", country + ".json")) // 1024, "KB")


if __name__ == "__main__": write_dev_data()
