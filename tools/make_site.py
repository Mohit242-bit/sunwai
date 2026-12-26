"""Makes the public demo in docs/: the same screen, with the answers the AI gave on our laptop. It has no server and no AI, and says so.
Run: python3 tools/make_site.py        after engine/night.py and engine/tricks.py. Takes about a minute."""
import io, json, os, shutil, sys
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
from PIL import Image
import night
from pages import picture

SITE = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(ROOT, "docs")


def small(job):
    path, page, out, dpi = job
    Image.open(io.BytesIO(picture(path, page, dpi))).convert("RGB").save(out, "WEBP", quality=62, method=6)
    return os.path.getsize(out)


if __name__ == "__main__":
    for c in ("india", "us"):
        if not os.path.exists(os.path.join(ROOT, "results", c + ".json")) and not {"--few", "--sample"} & set(sys.argv): sys.exit("The AI has not read the files yet. Run engine/night.py first.")
    shutil.rmtree(SITE, ignore_errors=True); shutil.copytree(os.path.join(ROOT, "web"), SITE)
    for d in ("data", "pages", "tricks"): os.makedirs(os.path.join(SITE, d))
    open(os.path.join(SITE, ".nojekyll"), "w").close()
    json.dump(dict(live=False, sample="--sample" in sys.argv), open(os.path.join(SITE, "data", "about.json"), "w"))
    for f in sorted(os.listdir(os.path.join(ROOT, "results"))):
        if f.endswith(".json") and f not in ("blindfold.json", "plain_ai.json"): json.dump(json.load(open(os.path.join(ROOT, "results", f))), open(os.path.join(SITE, "data", f), "w"), ensure_ascii=False, separators=(",", ":"))
    if "--sample" in sys.argv:    # before the AI run: the answer sheet, and the page says so
        for c in ("india", "us"): shutil.copy(os.path.join(night.WORK, "dev", c + ".json"), os.path.join(SITE, "data", c + ".json"))
    jobs = [(os.path.join(night.COURT, r["file"]), n, os.path.join(SITE, "pages", f"{i}-{n}.webp"), 110) for i, r in night.register().items() for n in range(1, int(r["pages"]) + 1)]
    folder = os.path.join(night.COURT, "tricks"); jobs += [(os.path.join(folder, f), 1, os.path.join(SITE, "tricks", f[:-4] + ".webp"), 90) for f in sorted(os.listdir(folder)) if f.endswith(".pdf")]
    if "--few" in sys.argv: jobs = jobs[:6]
    with Pool(4) as pool: size = sum(pool.imap_unordered(small, jobs, chunksize=8))
    print(f"{len(jobs)} pictures, {size / 1e6:.1f} MB, in {SITE}")
