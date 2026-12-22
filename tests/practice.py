"""Practice run: every planted page of the 20 practice files plus some ordinary pages. Shows what the AI gets wrong."""
import random, sys, time
import score, ai, night
from pages import read_pdf

if __name__ == "__main__":
    reg, store, rnd = night.register(), night.Store(), random.Random(5)
    ai.start(); first = second = None
    plan, extra = [], []
    for c in score.PRACTICE:
        a = score.ANSWERS[c]; planted = {x["page"] for x in a["facts"] + a["traps"]}
        others = [p for p in range(2, int(reg[c]["pages"]) + 1) if p not in planted]
        plan.append((c, planted)); extra.append((c, set(rnd.sample(others, min(2, len(others))))))
    tot = dict(facts=0, reader_hit=0, final_hit=0, reader_extra=0, final_extra=0, pages=0)
    t0 = time.time()
    for c, want in plan + extra:
        pages = read_pdf(night.COURT + "/" + reg[c]["file"])
        found = night.read_case(reg[c], store, pages, want)
        for p in sorted(want):
            here = [f for f in found if f["page"] == p]
            r = score.judge_page(c, p, [(f["text"], f["label"]) for f in here if f["who"] == "this_case"])
            e = score.judge_page(c, p, [(f["text"], f["label"]) for f in here if f["verdict"] == "right"])
            tot["pages"] += 1; tot["facts"] += len(r[0]) + len(r[1]); tot["reader_hit"] += len(r[0]); tot["final_hit"] += len(e[0])
            tot["reader_extra"] += len(r[2]) + len(r[3]); tot["final_extra"] += len(e[2]) + len(e[3])
            if r[1] or e[1] or r[2] or r[3]:
                print(f"{c} p{p}", *[f"\n   MISSED {f['label']}: {f['line'][:90]}" for f in e[1]], *[f"\n   {'LEFT IN' if x in e[2] else 'removed'} trap as {x[1]}: {x[0]['line'][:80]}" for x in r[2]],
                      *[f"\n   {'LEFT IN' if x in e[3] else 'removed'} extra {x[1]}: {x[0][:80]}" for x in r[3]], "\n   raw", [(f["n"], f["label"], f["who"], f["verdict"]) for f in here], flush=True)
    n = [r["seconds"] for r in store.seen.values()]
    print(tot, f"{(time.time() - t0) / 60:.1f} min")
