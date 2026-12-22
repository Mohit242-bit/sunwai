"""Scores what the AI pointed at against the answer sheet.
Practice files: used while building. Test files: scored once the design was final. The split is fixed here: every third file is practice."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
ANSWERS = json.load(open(os.path.join(ROOT, "court", "answers.json")))
PRACTICE = [c for i, c in enumerate(ANSWERS) if i % 3 == 1]
TEST = [c for c in ANSWERS if c not in PRACTICE]


def flat(t): return re.sub(r"^\d+(?=\D)", "", re.sub(r"[\W_]+", "", t.lower())) if t.isascii() else re.sub(r"[\s।.,;:'\"“”‘’()-]+", "", t)
def same(a, b): a, b = flat(a), flat(b); return min(len(a), len(b)) >= 10 and (a in b or b in a)      # a heading like "ORDER" is not a match


def judge_page(cid, page, found):
    """found = [(line text, label)] that the AI says are about this case. -> planted facts found, missed, traps it fell for, other false alarms"""
    a = ANSWERS[cid]
    facts = [f for f in a["facts"] if f["page"] == page and f["label"] != "unreadable"]; traps = [t for t in a["traps"] if t["page"] == page]
    fine = {x for f in facts for x in [f["label"], *f.get("also", [])]}
    hit, fell, wrong = [], [], []
    for f in facts:
        if any(same(t, f["line"]) and l in [f["label"], *f.get("also", [])] for t, l in found): hit.append(f)
    for t, l in found:
        trap = next((x for x in traps if same(t, x["line"])), None)
        if trap:
            if l not in trap.get("also", []): fell.append((trap, l))
        elif l not in fine: wrong.append((t, l))
    return hit, [f for f in facts if f not in hit], fell, wrong
