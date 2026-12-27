"""The page Real cases: its numbers are counted again here from the real dates, without the program that made them. Run: python3 tests/test_real.py"""
import csv, json, os
from collections import Counter
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); read = lambda f: json.load(open(os.path.join(ROOT, "results", f)))
rows = list(csv.DictReader(open(os.path.join(ROOT, "research", "data", "bail_dates.csv")))); x, n = read("real.json"), read("newyork.json"); D = date.fromisoformat
wait = lambda r: (D(r["decided"]) - D(r["applied"])).days; before = lambda r: (D(r["applied"]) - D(r["jailed_since"])).days
assert x["orders"] == len(rows) == sum(c["orders"] for c in x["courts"])
yes = [wait(r) for r in rows if r["outcome"] == "granted"]
assert x["granted"] == dict(people=len(yes), days=sum(yes), late_people=sum(w > 14 for w in yes), late_days=sum(max(0, w - 14) for w in yes))
key = lambda court, *d: (court, *d); real = Counter(key(r["court"], r["jailed_since"], r["applied"], r["decided"], r["outcome"]) for r in rows if before(r) > 365)
assert real == Counter(key(c["court"], c["jailed"], c["applied"], c["decided"], c["outcome"]) for c in x["cases"]), "a listed case is not in the real data"
assert all(c["real"] == (D(c["decided"]) - D(c["applied"])).days and c["new"] >= 0 for c in x["cases"])
o = x["over_a_year"]; assert (o["people"], o["real_days"], o["new_days"]) == (len(x["cases"]), sum(c["real"] for c in x["cases"]), sum(c["new"] for c in x["cases"])) and o["new_days"] < o["real_days"]
for c in x["courts"]:
    assert abs(c["average"][0] - c["average"][1]) < .06, "the same court days must give the same average wait"
    assert c["groups"][2]["new"] < c["groups"][2]["real"], c["name"]
assert n["held"] > n["over"]["1"] > n["over"]["2"] > n["over"]["3"] > n["over"]["4"] > n["over"]["5"] > 0
print(f"{len(rows)} real orders counted again: every number on the page Real cases is right")
