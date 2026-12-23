"""The whole reading path on real pages with a stand-in for the AI: nothing is sent anywhere. Catches code that no longer fits together."""
import os, tempfile
import score, ai, night, reader, state, clocks
from pages import read_pdf


def fake(messages, grammar=None, max_tokens=80, slot=0):
    if messages[0]["content"] == reader.READER:                   # the Reader: point at the first numbered line of the page
        last = messages[-1]["content"].split("\n")[1]
        return f'{last.split(".")[0]} not_come this_case'
    if messages[0]["content"] == reader.CHECKER: return "yes this_case now"
    if messages[0]["content"] == reader.HELPER: return "send_report lab"
    return "A translated line."


reader.ask = fake
reg = night.register(); store = night.Store(os.path.join(tempfile.mkdtemp(), "answers.jsonl"))
for cid in ("IN-02", "US-01"):
    pages = read_pdf(os.path.join(night.COURT, reg[cid]["file"]))
    rows = night.read_case(reg[cid], store, pages)
    assert rows and {r["by"] for r in rows} <= {"reader", "words", "both"} and all(r["verdict"] == "right" for r in rows)
    case = state.open_case(reg[cid], pages, rows, jail_types=clocks.load_rules(state.country_of(cid))["jail_types"])
    assert case["facts"] and all(f["by"] in ("reader", "words", "both") for f in case["facts"])
    for c in ("india", "us"):
        if state.country_of(cid) == c: clocks.weigh(case, clocks.decisions([case]), clocks.load_rules(c), state.TONIGHT)
    print(f"{cid}: {len(rows)} lines looked at, {len(case['facts'])} kept, {len(case['aside'])} set aside")
for cid in ("IN-02",):
    assert reader.next_step("x", "y") == ["send_report", "lab"]
    assert reader.to_english("गवाह को 5 समन") == "A translated line."
print("the reading path holds together")
