"""The night job. Opens every file, lets the AI point at lines, and lets the second AI step challenge each one.
Every answer is kept on disk, so a page is only read again if the page or the instructions change.
Run: python3 engine/night.py            reads everything that is new
     python3 engine/night.py IN-01      reads one file"""
import csv, hashlib, json, os, sys, time

import ai, reader
from pages import read_pdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURT, WORK = os.path.join(ROOT, "court"), os.path.join(ROOT, "work")
STORE = os.path.join(WORK, "answers.jsonl")


def register():
    return {r["id"]: r for r in csv.DictReader(open(os.path.join(COURT, "register.csv")))}


class Store:
    """What the AI already answered. One line per question, only ever added to."""
    def __init__(s, path=STORE):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        s.path, s.seen = path, {}
        if os.path.exists(path):
            for row in open(path):
                try: r = json.loads(row); s.seen[r["key"]] = r
                except ValueError: pass                     # half a line, if the power went off
    def get(s, key, work, note):
        if key not in s.seen:
            t = time.time(); r = dict(key=key, answer=work(), seconds=round(time.time() - t, 2), **note); s.seen[key] = r
            with open(s.path, "a") as f: f.write(json.dumps(r, ensure_ascii=False) + "\n")
        return s.seen[key]


def key(*parts): return hashlib.sha256("\n".join(map(str, parts)).encode()).hexdigest()[:20]


def describe(r): return f'{r["side_1"]} vs {r["side_2"]}, {r["type"].lower()}'


def read_case(r, store, pages=None, only=None):
    """-> one row per line the AI pointed at: page, number, label, who, and what the Challenger said"""
    out, name = [], describe(r)
    for p in pages or read_pdf(os.path.join(COURT, r["file"])):
        if (only and p.n not in only) or not p.lines: continue
        text = reader.show(p.lines)
        got = store.get(key(reader.VERSION, name, text), lambda: reader.read_page(name, p), dict(job="read", case=r["id"], page=p.n))
        for number, label, who in got["answer"]:
            line = next(x for x in p.lines if x.n == number)
            verdict = "someone_else" if who != "this_case" else store.get(key(reader.CHECK_VERSION, name, text, number, label), lambda: reader.challenge(name, p, number, label), dict(job="check", case=r["id"], page=p.n))["answer"]
            out.append(dict(case=r["id"], page=p.n, n=number, label=label, who=who, verdict=verdict, text=line.text, row_date=line.row_date, boxes=line.boxes))
    return out


if __name__ == "__main__":
    reg, store = register(), Store()
    mine = ai.start(); t0 = time.time()
    try:
        for c in sys.argv[1:] or reg:
            t = time.time(); found = read_case(reg[c], store)
            print(f"{c}: {reg[c]['pages']} pages in {time.time() - t:.0f} s, {len(found)} lines pointed at, {sum(f['verdict'] == 'right' for f in found)} stood up to the challenge", flush=True)
        print(f"done in {(time.time() - t0) / 60:.1f} min")
    finally:
        if mine: mine.terminate()
