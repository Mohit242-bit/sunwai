"""Give the engine perfect facts from the answer sheet. Does every case land where a person said it should, before the engine was written?"""
import json, os, sys
from datetime import date
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
import clocks, night, planner, proof
from pages import can_read_scans, read_pdf
from score import ANSWERS, same
TONIGHT = date(2027, 1, 4)
if not can_read_scans(): sys.exit("This check reads scanned pages. Install Tesseract with English and Hindi first: see Run it in the README.")


def case_from(r):
    d = lambda x: date.fromisoformat(x) if x else None
    return dict(id=r["id"], number=r["number"], type=r["type"], sides=[r["side_1"], r["side_2"]], filed=d(r["filed"]), next_date=d(r["next_date"]), purpose=r["purpose"], charges=[x for x in r["charges"].split("; ") if x], facts=[])


def perfect(country):
    cases = []
    for r in night.register().values():
        if (r["id"][:2] == "US") != (country == "us"): continue
        c, pages = case_from(r), read_pdf(os.path.join(ROOT, "court", r["file"]), check_hidden=False)
        for f in ANSWERS[r["id"]]["facts"]:
            line = next(x for x in pages[f["page"] - 1].lines if same(x.text, f["line"]))
            c["facts"].append(proof.make_fact(dict(n=line.n, label=f["label"]), pages[f["page"] - 1], country == "us", TONIGHT))
        cases.append(c)
    rules = clocks.load_rules(country); decided = clocks.decisions(cases)
    return [clocks.plain(clocks.weigh(c, decided, rules, TONIGHT)) for c in cases], rules


def test_levels():
    wrong = []
    for country in ("india", "us"):
        for c in perfect(country)[0]:
            e = ANSWERS[c["id"]]
            if (c["level"], c["ready"]) != (e["level"], e["ready"]): wrong.append(f"{c['id']}: got {c['level']}, ready={c['ready']}. Should be {e['level']}, ready={e['ready']} ({e['why']})  {[f['label'] + ' ' + str(f['date']) for f in c['facts']]}")
    assert not wrong, "\n" + "\n".join(wrong)
    print("60 of 60 cases land where the answer sheet says")


def test_list_is_fair():
    for country in ("india", "us"):
        cases, r = perfect(country); p = planner.plan(cases, r, str(TONIGHT))
        assert p["used"] <= r["minutes_a_day"], "the day is overfull"
        assert all(c["ready"] or c["level"] == "right" or c.get("push") for c in p["list"]), "a hearing that would be wasted is on the list"
        rights = {c["id"] for c in cases if c["level"] == "right"}
        assert rights <= {c["id"] for c in p["list"]}, f"left out: {rights - {c['id'] for c in p['list']}}"
        assert set(p["dates"]) == {c["id"] for c in cases}, "a case was forgotten"
        assert planner.plan(cases, r, str(TONIGHT))["dates"] == p["dates"], "the same facts must give the same list"
    print("nothing overfull, nothing wasted, nobody forgotten")


if __name__ == "__main__":
    test_levels(); test_list_is_fair()
    if "-v" in sys.argv:
        for country in ("india", "us"):
            cases, r = perfect(country); p = planner.plan(cases, r, str(TONIGHT)); old = planner.old_way(cases, p["day"])
            print(f"\n{country}: old way calls {len(old)}, of which not ready {sum(not c['ready'] for c in old)}. Sunwai calls {len(p['list'])}, {p['used']} of {r['minutes_a_day']} min")
            for c in p["list"]: print(f"  {c['id']} {c['level']:6s} {c['minutes']:3d} min  {c['hearing'][:44]:44s} {(c['why'][0]['say'] if c['why'] else 'its date was tomorrow')[:120]}")
            print("  off:", [(c["id"], str(c["new_date"])) for c in p["off"]])
            print("  later:", [(c["id"], str(c["next_date"]), str(c["new_date"]), c["date_why"]) for c in p["later"] if c["date_why"]])
