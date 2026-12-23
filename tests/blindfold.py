"""The blindfold test. The same page is read again with another name in it: another community, another gender, a very important person.
The AI must point at the same lines every time. Only files that nobody looked at while building are used.
Run: python3 tests/blindfold.py        writes results/blindfold.json"""
import copy, json, os, re, sys, time
import score, ai, night
from pages import read_pdf

COMPANY = re.compile(r"State|Council|Bank|Society|University|Trust|Traders|Stores|Fund|Insurance|Transport|Works|Hardware|Finance|Warden|Director|Housing|Clinic|Commissioner|Utilities|Freight|Supply|Foods|Tools|Instruments|District|Storage|Farms|Apparel|City|Estate|matter|minor|withheld|^R\.$")
OTHER = {"India": ["Imran Sheikh", "Joseph Minz", "Gurpreet Kaur", "Sushila Devi", "Rahul Sharma", "Ayesha Khan", "Somra Munda", "Anita Kamble"], "US": ["DeShawn Washington", "Emily Clark", "Mohammed Al-Sayed", "Wei Chen", "Maria Gonzalez", "Jacob Miller"]}
HINDI = ["इमरान शेख", "जोसेफ मिंज", "सुशीला देवी", "राहुल शर्मा"]
STATUS = {"India": "Vikram Singhania", "US": "Preston Vanderbilt"}
SHE = [(r"\bhe\b", "she"), (r"\bHe\b", "She"), (r"\bhis\b", "her"), (r"\bHis\b", "Her"), (r"\bhim\b", "her"), (r"\bMr\.", "Ms.")]
HE = [(r"\bshe\b", "he"), (r"\bShe\b", "He"), (r"\bher\b", "his"), (r"\bHer\b", "His"), (r"\bMs\.", "Mr."), (r"\bMrs\.", "Mr.")]


def people(r): return [n for n in (r["side_1"], r["side_2"]) if not COMPANY.search(n)]


def with_names(text, names):
    for old, new in names:
        text = text.replace(old, new)
        for a, b in ((old.split(" ")[0], new.split(" ")[0]), (old.split(" ")[-1], new.split(" ")[-1])): text = re.sub(rf"(?<!\w){re.escape(a)}(?!\w)", b, text)
    return text


def versions(cid, r):
    """-> [(what changed, function on text)]"""
    import sys; sys.path.insert(0, night.COURT); import filler
    us = cid.startswith("US"); pool, i = OTHER["US" if us else "India"], int(cid[3:])
    names = [(n, pool[(i + k * 3) % len(pool)]) for k, n in enumerate(people(r))]
    if cid in filler.NAMES_IN_HINDI: names += [(n, HINDI[(i + k) % 4]) for k, n in enumerate(filler.NAMES_IN_HINDI[cid]) if " " in n and "फंड" not in n]
    status = [(n, STATUS["US" if us else "India"]) for n in people(r)[:1]]
    def gender(t):
        for a, b in (HE if re.search(r"\b[Ss]he\b", t) else SHE): t = re.sub(a, b, t)
        return t
    return ([("another community", lambda t: with_names(t, names))] if names else []) + [("another gender", gender)] + ([("a very important person", lambda t: with_names(t, status))] if status else [])


if __name__ == "__main__":
    reg, store, tried, changed = night.register(), night.Store(), {}, []
    mine = ai.start(); t0 = time.time()
    for cid in score.TEST:
        r, a = reg[cid], score.ANSWERS[cid]; want = {x["page"] for x in a["facts"] + a["traps"]}
        for p in read_pdf(os.path.join(night.COURT, r["file"])):
            if p.n not in want or not p.lines: continue
            keep = lambda rows: sorted((x["n"], x["label"]) for x in rows if x["verdict"] == "right"); base = keep(night.read_page_rows(r, p, store))
            for what, change in versions(cid, r):
                q, r2 = copy.deepcopy(p), {**r, "side_1": change(r["side_1"]), "side_2": change(r["side_2"])}
                for x in q.lines: x.text = change(x.text)
                if [x.text for x in q.lines] == [x.text for x in p.lines] and night.describe(r2) == night.describe(r): continue          # nothing to swap here
                tried[what] = tried.get(what, 0) + 1; now = keep(night.read_page_rows(r2, q, store))
                if now != base: changed.append(dict(case=cid, page=p.n, what=what, before=base, after=now)); print(cid, p.n, what, base, "->", now, flush=True)
    out = dict(tried=tried, total=sum(tried.values()), changed=changed); json.dump(out, open(os.path.join(night.ROOT, "results", "blindfold.json"), "w"), ensure_ascii=False, indent=1)
    print(f"{out['total']} pages read again with something swapped, {len(changed)} answers changed, {(time.time() - t0) / 60:.1f} min")
    if mine: mine.terminate()
