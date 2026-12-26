"""Handing in case files: the ZIP from the Start page goes through the real code and must give the court's own list.
No AI is started: the pages of these files were read before, so their answers are saved."""
import os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
import ai, planner, upload

ai.start = lambda *a, **k: sys.exit("the AI must not be needed for the demo files")
ai.running = lambda: False


def run(pack):
    upload.job.clear(); upload.job.add(pack, open(os.path.join(ROOT, "web", "demo", pack), "rb").read())
    upload.job.start("india")
    while upload.job.busy(): time.sleep(0.2)
    assert upload.job.status["state"] == "done", upload.job.status
    d = upload.job.result
    return d, planner.plan(d["cases"], d["rules"], d["tonight"])


d, p = run("sunwai-5-cases.zip")
assert len(d["cases"]) == 5 and p["list"], d["cases"]
d, p = run("sunwai-court-40-cases.zip")
assert len(d["cases"]) == 40 and upload.job.status["pages"] == 322
urgent = {c["id"] for c in d["cases"] if c["level"] == "right"}
assert urgent and urgent <= {c["id"] for c in p["list"]}, "every urgent case is on tomorrow's list"

# "read every page again": each question goes to the AI (a stand-in here), and the saved answers stay as they are
import reader
asked = []
reader.read_page = lambda case, page: asked.append(page.n) or []
reader.challenge = lambda *a: "not_said"
reader.next_step = lambda *a: "Ask the office for it"
reader.to_english = lambda line: line
ai.running = lambda: True
size = lambda: os.path.getsize(upload.Store().path) if os.path.exists(upload.Store().path) else 0      # a fresh copy has no answers of its own yet
saved = size()
upload.job.clear(); upload.job.add("sunwai-5-cases.zip", open(os.path.join(ROOT, "web", "demo", "sunwai-5-cases.zip"), "rb").read())
upload.job.start("india", again=True)
while upload.job.busy(): time.sleep(0.2)
st = upload.job.status
assert st["state"] == "done" and asked and st["fresh"] >= len(asked) and st["done"] == st["pages"], st
assert size() == saved, "watching must not overwrite the saved answers"

# a PDF with no list of cases still gets a row, and rubbish is turned away
upload.job.clear(); upload.job.add("My order.pdf", b"%PDF-1.4 nothing")
assert [r["type"] for r in upload.job.register().values()] == [upload.UNLISTED]
for name, data in (("x.exe", b"MZ"), ("x.pdf", b"not a pdf"), ("x.zip", b"not a zip")):
    try: upload.job.add(name, data); raise AssertionError(name + " was accepted")
    except ValueError: pass
upload.job.clear(); upload.job.add("../../etc/evil.pdf", b"%PDF-1.4")
assert list(upload.job.files) == ["evil.pdf"], "only the bare name is kept"
print("upload: ok")
