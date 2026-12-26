"""Can the page reader find every planted line, every hidden line and every scan? No AI involved."""
import json, os, re, sys
from multiprocessing import Pool
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
from pages import can_read_scans, read_pdf
if not can_read_scans(): sys.exit("This check reads scanned pages. Install Tesseract with English and Hindi first: see Run it in the README.")
ANSWERS = json.load(open(os.path.join(ROOT, "court", "answers.json")))
flat = lambda t: re.sub(r"[\W_]+", "", t.lower()) if t.isascii() else re.sub(r"[\s।.,;:'\"“”‘’()-]+", "", t)

def check(cid):
    pages, out = read_pdf(os.path.join(ROOT, "court", "files", cid + ".pdf")), []
    a = ANSWERS[cid]
    for x in a["facts"] + a["traps"]:
        have = [flat(re.sub(r"^\d+\.\s+", "", l.text)) for l in pages[x["page"] - 1].lines]
        for part in re.split(r"(?<!Mr\.)(?<!Ms\.)(?<! v\.)(?<=[.?!।])\s+(?=[A-Z\u0900-\u097f])", x["line"]):      # every sentence must come out whole
            if flat(part) not in have and not any(flat(part) in h for h in have if len(h) < len(flat(part)) + 40):
                out.append(f"{cid} page {x['page']}: not found whole: {part[:70]}")
    if [p.n for p in pages if p.scan] != a["scans"]: out.append(f"{cid} scans {[p.n for p in pages if p.scan]} should be {a['scans']}")
    if [p.n for p in pages if p.hidden] != a["hidden"]: out.append(f"{cid} hidden {[(p.n, p.hidden[:50]) for p in pages if p.hidden]} should be {a['hidden']}")
    return out, sum(len(p.lines) for p in pages), len(pages)

def test_pages():
    with Pool(4) as pool: r = pool.map(check, ANSWERS)
    problems = [x for o, _, _ in r for x in o]
    print(f"{len(r)} files, {sum(x[2] for x in r)} pages, {sum(x[1] for x in r)} numbered lines, {len(problems)} problems")
    assert not problems, "\n".join(problems)

if __name__ == "__main__": test_pages()
