"""The letters to the offices. Is every quoted line really on the page the letter names? Does it go to the right side? Is a claim ever written as a fact? No AI involved."""
import json, os, re, subprocess, sys
from multiprocessing import Pool
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
from pages import can_read_scans, read_pdf
if not can_read_scans(): sys.exit("This check reads scanned pages. Install Tesseract with English and Hindi first: see Run it in the README.")
flat = lambda t: re.sub(r"[\W_]+", "", t.lower()) if t.isascii() else re.sub(r"[\s।.,;:'\"“”‘’()-]+", "", t)

JS = """const vm=require('vm'),fs=require('fs'),off=()=>{},doc={addEventListener:off,querySelector:()=>null,querySelectorAll:()=>[],body:{classList:{add:off,remove:off}}};
const w=vm.createContext({document:doc,addEventListener:off,location:{hash:'',search:''},fetch:()=>new Promise(off),matchMedia:()=>({matches:false}),URLSearchParams,TextEncoder,console});
for(const f of ['planner.js','app.js','more.js'])vm.runInContext(fs.readFileSync(process.argv[1]+'/'+f,'utf8'),w);
w.given=JSON.parse(fs.readFileSync(0));
console.log(vm.runInContext(`JSON.stringify(Object.entries(given).map(([k,d])=>{S.country=k;S.data[k]=d;return[k,letters(),messages().map(m=>({to:m.to,items:m.items.map(x=>({id:x.c.id,page:x.f.page,said:bare(x.f.text),raw:x.f.text,official:x.f.official,check:!!x.check,ask:x.ask}))}))]}))`,w));"""

def page_of(x): return flat(" ".join(l.text for l in read_pdf(os.path.join(ROOT, "court", "files", x["id"] + ".pdf"))[x["page"] - 1].lines))

def test_letters():
    courts = {c: json.load(open(os.path.join(ROOT, "results", c + ".json"))) for c in ("india", "us")}
    r = subprocess.run(["node", "-e", JS, os.path.join(ROOT, "web")], input=json.dumps(courts), capture_output=True, text=True); assert r.returncode == 0, r.stderr
    n = quotes = 0
    for country, html, letters in json.loads(r.stdout):
        items = [dict(x, to=m["to"]) for m in letters for x in m["items"]]; cases = {c["id"]: c for c in courts[country]["cases"]}
        waiting = sorted(c["id"] for c in cases.values() if any(b["kind"] == "missing" for b in c["blocked"]))
        assert sorted(x["id"] for x in items if not x["check"]) == waiting, "every case that misses something is in exactly one letter"
        with Pool(4) as pool: pages = pool.map(page_of, items)
        for x, page in zip(items, pages):
            assert flat(x["said"]) in page, f"{x['id']}: this line is not on page {x['page']}: {x['said'][:80]}"
            named = [i for i, s in enumerate(cases[x["id"]]["sides"]) if re.match(rf"(that )?(the )?{re.escape(s)} (did|has|have) not ", x["said"], re.I)]
            if named and not x["check"]: assert x["to"].endswith(cases[x["id"]]["sides"][named[0]].replace("In the matter of ", "")), f"{x['id']}: the line names one side, the letter goes to {x['to']}"
            if not x["official"]: assert re.search(r"Only one side says this|Please confirm|Please send a medical paper", x["ask"]), f"{x['id']}: a claim is written as a fact"
            else: assert "Only one side" not in x["ask"], x["id"]
        assert html.count('<section class="letter">') == len(letters) and "undefined" not in html and "NaN" not in html and "<script" not in html
        n += len(letters); quotes += len(items)
    print(f"{n} letters quote {quotes} lines, and every line is on the page it names")

if __name__ == "__main__": test_letters()
