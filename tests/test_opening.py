"""The opening page: every file it asks for is there, nothing comes from the internet, and its numbers match our data."""
import json, os, re
from datetime import date
from score import ROOT

WEB = os.path.join(ROOT, "web"); read = lambda f: open(os.path.join(WEB, f), encoding="utf-8").read(); count = 0
for f in ("index.html", "court.html", "style.css", "hall/hall.css", "hall/hall.js", "hall/shapes.js"):
    text, base = read(f), WEB if f.endswith((".html", "hall.js")) else os.path.dirname(os.path.join(WEB, f))
    assert not re.search(r"""(?:src|href)=["']https?://|(?<![a-z])url\(["']?https?://|from ['"]https?://|@import""", text), f + " asks the internet for something"
    for name in set(re.findall(r"""(?:src|href)="([^"#?]+)["#?]|(?<![a-z])url\(["']?([^)"']+)""", text)):
        name = name[0] or name[1]
        if "$" in name or name == "./": continue
        assert os.path.exists(os.path.normpath(os.path.join(base, name))), f"{f} needs {name}"; count += 1
for name in re.findall(r"'(hall/[a-z0-9]+\.(?:webp|bin))'", read("hall/hall.js")): assert os.path.exists(os.path.join(WEB, name)), name; count += 1
page = read("index.html"); year = json.load(open(os.path.join(ROOT, "results", "year.json")))
assert (date(2027, 1, 5) - date(2024, 3, 12)).days == 1029 and "1,029 days" in page
nums = {round(float(v)) for v in re.findall(r"-?\d+\.?\d*", json.dumps(year))}
assert {85, 299} <= nums and "85 days instead of 299" in page
print(f"the opening page has all its {count} files, needs no internet, and its numbers match")
