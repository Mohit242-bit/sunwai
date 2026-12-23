"""Makes the two demo downloads in web/demo/: the case files a visitor drops back onto the screen.
Also the list of their fingerprints, so the public page (which has no AI) knows which saved reading belongs to which file.
Run: python3 tools/make_demo.py"""
import csv, hashlib, io, json, os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
import night

OUT = os.path.join(ROOT, "web", "demo")
PACKS = {"sunwai-court-40-cases.zip": None,                                    # the whole Indian court
         "sunwai-5-cases.zip": ["IN-02", "IN-06", "IN-14", "IN-19", "IN-29"]}  # small, for watching the AI read live


def add(z, name, data):
    info = zipfile.ZipInfo(name, date_time=(2027, 1, 4, 18, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED      # the same ZIP every time
    z.writestr(info, data)


def main():
    reg = {i: r for i, r in night.register().items() if i.startswith("IN")}
    os.makedirs(OUT, exist_ok=True); prints = {}
    for name, only in PACKS.items():
        with zipfile.ZipFile(os.path.join(OUT, name), "w") as z:
            table = io.StringIO(); w = csv.DictWriter(table, list(next(iter(reg.values()))), lineterminator="\n"); w.writeheader()
            for i, r in reg.items():
                if only and i not in only: continue
                data = open(os.path.join(night.COURT, r["file"]), "rb").read()
                add(z, r["file"], data); w.writerow(r); prints[hashlib.sha256(data).hexdigest()] = i
            add(z, "cases.csv", table.getvalue().encode())
        print(f"{name}: {os.path.getsize(os.path.join(OUT, name)) / 1e6:.1f} MB")
    json.dump(prints, open(os.path.join(OUT, "manifest.json"), "w"), separators=(",", ":"))


if __name__ == "__main__": main()
