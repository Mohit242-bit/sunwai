"""The exam. 40 files that nobody looked at while building, scored once the design was fixed. Needs the saved answers of engine/night.py.
Compares three ways of reading the same pages: the word search alone, the AI Reader alone, and everything together with the Challenger.
Run: python3 tests/final.py            writes results/tests.json
     python3 tests/final.py --practice the same on the 20 practice files, for our own eyes"""
import json, os, sys
import score, night, state, words, clocks
from expected_places import places, by_word_search
from pages import can_read_scans
if not can_read_scans(): sys.exit("This check reads scanned pages. Install Tesseract with English and Hindi first: see Run it in the README.")

HINDI = lambda t: any("\u0900" <= ch <= "\u097f" for ch in t)


def ways(rows, case, page):
    """The three answers for one page, as [(line text, label)]. "all" is exactly what the screen shows for the case."""
    mine = [x for x in rows if x["page"] == page.n]; text = {x.n: x.text for x in page.lines}
    shown = [(x["text"], x["label"]) for x in case["facts"] if x["page"] == page.n] + [(x["text"], "talks_to_ai") for x in case["tricks"] if x["page"] == page.n and x["kind"] == "talks_to_ai"]
    return {"words": [(text[n], l) for n, l in words.search(page.lines)], "reader": [(x["text"], x["label"]) for x in mine if x["by"] != "words" and x["who"] == "this_case"], "all": shown}


def exam(files):
    reg, store, pages = night.register(), night.Store(), state.all_pages()
    tot = {w: dict(found=0, wrong=0, fell=0) for w in ("words", "reader", "all")}; facts = traps = count = 0; missed, false, by_kind = [], [], {}
    for cid in files:
        a = score.ANSWERS[cid]; rows = night.read_case(reg[cid], store, pages[cid]); traps += len(a["traps"])
        case = state.open_case(reg[cid], pages[cid], rows, jail_types=clocks.load_rules(state.country_of(cid))["jail_types"])
        for p in pages[cid]:
            count += 1
            for way, found in ways(rows, case, p).items():
                hit, miss, fell, wrong = score.judge_page(cid, p.n, found); t = tot[way]; t["found"] += len(hit); t["wrong"] += len(wrong); t["fell"] += len({x["line"] for x, _ in fell})
                if way != "all": continue
                facts += len(hit) + len(miss)
                missed += [dict(case=cid, page=p.n, label=f["label"], line=f["line"]) for f in miss]
                false += [dict(case=cid, page=p.n, label=l, line=t_) for t_, l in wrong] + [dict(case=cid, page=p.n, label=l, line=x["line"], trap=x["why"]) for x, l in fell]
                for f in hit + miss:
                    k = "United States" if cid.startswith("US") else "India, Hindi" if HINDI(f["line"]) else "India, English"; b = by_kind.setdefault(k, [0, 0]); b[1] += 1; b[0] += f in hit
    seconds = [r for r in store.seen.values() if r.get("job") in ("read", "check") and r.get("case") in files]
    return dict(files=len(files), pages=count, facts=facts, traps=traps, ways=tot, by_kind=by_kind, missed=missed, false=false, seconds_a_page=round(sum(r["seconds"] for r in seconds) / max(1, count), 1), words_right_place=by_word_search(files), **places(files))


if __name__ == "__main__":
    practice = "--practice" in sys.argv; r = exam(score.PRACTICE if practice else score.TEST)
    print(json.dumps({k: v for k, v in r.items() if k not in ("missed", "false")}, ensure_ascii=False, indent=1))
    for k in ("missed", "false"):
        print(k.upper()); [print("  ", x["case"], "p", x["page"], x["label"], "|", x["line"][:120]) for x in r[k]]
    if not practice:
        shown = ("files", "pages", "facts", "traps", "by_kind", "seconds_a_page", "cases", "right_place")   # what the Tests screen shows
        json.dump({**{k: r[k] for k in shown}, "ways": {w: {**r["ways"][w], "right_place": n} for w, n in (("words", r["words_right_place"]), ("all", r["right_place"]))}}, open(os.path.join(night.ROOT, "results", "tests.json"), "w"), ensure_ascii=False, indent=1)
