"""The planner exists twice: Python for the court's computer, JavaScript for the screen. After hundreds of random taps both must give the same list."""
import json, os, random, subprocess, sys
import planner_path  # noqa: F401
from test_engine import perfect, TONIGHT, ROOT
import planner

def short(p, pay): return dict(list=[(c["id"], c["minutes"], c["hearing"], bool(c.get("push"))) for c in p["list"]], off=[c["id"] for c in p["off"]], later=[(c["id"], c["date_why"]) for c in p["later"]], used=p["used"], dates=p["dates"], pay=pay)

JS = """const P=require(process.argv[1]),fs=require('fs');const {cases,rules,tonight,runs}=JSON.parse(fs.readFileSync(0));
const base=P.plan(cases,rules,tonight);
console.log(JSON.stringify(runs.map(t=>{const p=P.plan(cases,rules,tonight,t);return{list:p.list.map(c=>[c.id,c.minutes,c.hearing,!!c.push]),off:p.off.map(c=>c.id),later:p.later.map(c=>[c.id,c.date_why]),used:p.used,dates:p.dates,pay:P.whoPays(base,p)}})))"""

def test_twins():
    rnd, total = random.Random(1), 0
    for country in ("india", "us"):
        cases, r = perfect(country)
        runs = [[]] + [[dict(case=rnd.choice(cases)["id"], do=rnd.choice(["not_urgent", "urgent", "on", "off", "place"]), to=rnd.randint(0, 20)) for _ in range(rnd.randint(1, 9))] for _ in range(250)]
        base = planner.plan(cases, r, str(TONIGHT)); mine = []
        for t in runs: p = planner.plan(cases, r, str(TONIGHT), t); mine.append(short(p, planner.who_pays(base, p)))
        js = subprocess.run(["node", "-e", JS, os.path.join(ROOT, "web", "planner.js")], input=json.dumps(dict(cases=cases, rules=r, tonight=str(TONIGHT), runs=runs)), capture_output=True, text=True)
        assert js.returncode == 0, js.stderr
        theirs = json.loads(js.stdout)
        for t, a, b in zip(runs, json.loads(json.dumps(mine)), theirs):
            assert a == b, f"{country} differs after {t}\n" + "\n".join(f"{k}: {a[k]}\n{' ' * len(k)}  {b[k]}" for k in a if a[k] != b[k])[:1500]
        total += len(runs)
    print(f"Python and JavaScript agree on all {total} lists")

if __name__ == "__main__": test_twins()
