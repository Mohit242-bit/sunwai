"""The night job. Opens every file, lets the AI point at lines, and lets the second AI step challenge each one.
Then the clocks run, the Clerk Helper looks at every case that is not ready, and Hindi lines get an English helper text.
Every answer is kept on disk, so a page is only read again if the page or the instructions change.
Run: python3 engine/night.py            reads everything that is new, then writes results/india.json and results/us.json
     python3 engine/night.py IN-01      reads one file
     python3 engine/night.py --no-ai    builds the results again from the saved answers, without the AI"""
import csv, hashlib, json, os, sys, time

import ai, reader, words
from pages import read_pdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURT, WORK = os.path.join(ROOT, "court"), os.path.join(ROOT, "work")
STORE = os.path.join(WORK, "answers.jsonl")
SHIPPED = os.path.join(ROOT, "results", "answers.jsonl")      # our laptop's answers, so anyone can rebuild and test without the AI


def register():
    return {r["id"]: r for r in csv.DictReader(open(os.path.join(COURT, "register.csv")))}


class Store:
    """What the AI already answered. One line per question, only ever added to."""
    def __init__(s, path=STORE):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        s.path, s.seen = path, {}
        for name in ([SHIPPED] if path == STORE else []) + [path]:
            if not os.path.exists(name): continue
            for row in open(name):
                try: r = json.loads(row); s.seen[r["key"]] = r
                except ValueError: pass                     # half a line, if the power went off
    def get(s, key, work, note):
        if key not in s.seen:
            t = time.time(); r = dict(key=key, answer=work(), seconds=round(time.time() - t, 2), **note); s.seen[key] = r
            with open(s.path, "a") as f: f.write(json.dumps(r, ensure_ascii=False) + "\n")
        return s.seen[key]


def key(*parts): return hashlib.sha256("\n".join(map(str, parts)).encode()).hexdigest()[:20]


def describe(r): return f'{r["side_1"]} vs {r["side_2"]}, {r["type"].lower()}'


def read_page_rows(r, p, store):
    """One page -> one row for each line that the AI Reader or the word search stopped at: who found it, and what the Challenger said"""
    if not p.lines: return []
    name, text, out = describe(r), reader.show(p.lines), []
    got = store.get(key(reader.VERSION, name, text), lambda: reader.read_page(name, p), dict(job="read", case=r["id"], page=p.n))
    said, seen = {(n, l): who for n, l, who in got["answer"]}, set(words.search(p.lines))
    for number, label in sorted(set(said) | seen):
        line = next(x for x in p.lines if x.n == number); who = said.get((number, label), "this_case")
        by = "words" if (number, label) not in said else "both" if (number, label) in seen else "reader"
        verdict = "someone_else" if who != "this_case" else store.get(key(reader.CHECK_VERSION, name, text, number, label), lambda: reader.challenge(name, p, number, label), dict(job="check", case=r["id"], page=p.n))["answer"]
        out.append(dict(case=r["id"], page=p.n, n=number, label=label, by=by, who=who, verdict=verdict, text=line.text, row_date=line.row_date, boxes=line.boxes))
    return out


def read_case(r, store, pages=None, only=None):
    return [row for p in pages or read_pdf(os.path.join(COURT, r["file"])) if not only or p.n in only for row in read_page_rows(r, p, store)]


def is_hindi(text): return any("\u0900" <= ch <= "\u097f" for ch in text)


class Missing(Exception): pass


def no_ai(): raise Missing("This page has not been read yet. Run python3 engine/night.py with the AI.")


def assemble(country, reg, pages, rows, store, use_ai=True):
    """The read lines of one court -> what the screen shows: the clocks, the next steps, the English helper text."""
    import state
    job = lambda work: work if use_ai else no_ai
    first, steps, english = state.build(country, rows, reg=reg, pages=pages), {}, {}
    for c in first["cases"]:
        for b in c["blocked"]:
            if b["kind"] == "missing":
                line = c["facts"][b["fact"]]["text"]; name = describe(reg[c["id"]])
                steps[c["id"]] = store.get(key(reader.HELPER_VERSION, name, line), job(lambda: reader.next_step(name, line)), dict(job="step", case=c["id"]))["answer"]
    for c in first["cases"]:
        for f in c["facts"] + c["aside"]:
            if is_hindi(f["text"]): english[f["text"]] = store.get(key(reader.TRANSLATOR_VERSION, f["text"]), job(lambda: reader.to_english(f["text"])), dict(job="english", case=c["id"]))["answer"]
    return state.build(country, rows, english, steps=steps, reg=reg, pages=pages)


def finish(store, use_ai=True):
    """Everything after the reading, for both courts, and the files the screen opens."""
    import state
    reg, pages = register(), state.all_pages(); os.makedirs(os.path.join(ROOT, "results"), exist_ok=True); done = {}
    if not use_ai:
        class Saved(Store):
            def get(s, k, work, note):
                if k not in s.seen: no_ai()
                return s.seen[k]
        store = Saved(store.path)
    rows = {i: read_case(r, store, pages[i]) for i, r in reg.items()}
    for country in ("india", "us"):
        mine = {i: r for i, r in reg.items() if state.country_of(i) == country}
        done[country] = assemble(country, mine, pages, {i: rows[i] for i in mine}, store, use_ai)
        json.dump(done[country], open(os.path.join(ROOT, "results", country + ".json"), "w"), ensure_ascii=False, separators=(",", ":"))
    return done


if __name__ == "__main__":
    ask_ai, only = "--no-ai" not in sys.argv, [a for a in sys.argv[1:] if not a.startswith("-")]
    reg, store = register(), Store(); mine = ai.start() if ask_ai else None; t0 = time.time()
    try:
        for c in (only or reg) if ask_ai else []:
            t = time.time(); found = read_case(reg[c], store)
            print(f"{c}: {reg[c]['pages']} pages in {time.time() - t:.0f} s, {len(found)} lines pointed at, {sum(f['verdict'] == 'right' for f in found)} stood up to the challenge", flush=True)
        if not only: finish(store, ask_ai); print("results written")
        print(f"done in {(time.time() - t0) / 60:.1f} min")
    finally:
        if mine: mine.terminate()
