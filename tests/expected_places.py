"""Does every case land where the answer sheet says? The level and "ready or not" were written by hand for each case, before the planner existed."""
import json, os
import score, night, state, words


def word_search_answers():
    """The same proof code, clocks and planner, but the pages are read by a plain word search instead of the AI. -> {case: (level, ready)}"""
    reg, pages = night.register(), state.all_pages(); out = {}
    rows = {i: [dict(page=p.n, n=n, label=l, by="words", who="this_case", verdict="right") for p in pages[i] for n, l in words.search(p.lines)] for i in reg}
    for country in ("india", "us"):
        mine = {i: r for i, r in reg.items() if state.country_of(i) == country}
        out.update({c["id"]: (c["level"], c["ready"]) for c in state.build(country, {i: rows[i] for i in mine}, reg=mine, pages=pages)["cases"]})
    return out


def by_word_search(files):
    """How many cases a plain word search puts in the right place. Shows what the AI adds."""
    got = word_search_answers(); return sum(got[c] == (score.ANSWERS[c]["level"], score.ANSWERS[c]["ready"]) for c in files)


def places(files):
    out, wrong = 0, []
    for country in ("india", "us"):
        for c in json.load(open(os.path.join(night.ROOT, "results", country + ".json")))["cases"]:
            if c["id"] not in files: continue
            a = score.ANSWERS[c["id"]]
            if c["level"] == a["level"] and c["ready"] == a["ready"]: out += 1
            else: wrong.append(dict(case=c["id"], number=c["number"], should=[a["level"], a["ready"]], got=[c["level"], c["ready"]], human=bool(c["look"])))
    return dict(cases=len(files), right_place=out, wrong_place=wrong)
