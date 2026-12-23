"""Does every case land where the answer sheet says? The level and "ready or not" were written by hand for each case, before the planner existed."""
import json, os
import score, night


def places(files):
    out, wrong = 0, []
    for country in ("india", "us"):
        for c in json.load(open(os.path.join(night.ROOT, "results", country + ".json")))["cases"]:
            if c["id"] not in files: continue
            a = score.ANSWERS[c["id"]]
            if c["level"] == a["level"] and c["ready"] == a["ready"]: out += 1
            else: wrong.append(dict(case=c["id"], number=c["number"], should=[a["level"], a["ready"]], got=[c["level"], c["ready"]], human=bool(c["look"])))
    return dict(cases=len(files), right_place=out, wrong_place=wrong)
