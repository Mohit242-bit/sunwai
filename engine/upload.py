"""Somebody hands in case files on the screen: a ZIP, or PDFs with the court's own list (cases.csv).
They are read on this computer and nowhere else, and tomorrow's list is made from them alone."""
import csv, hashlib, io, os, shutil, threading, time, zipfile
from concurrent.futures import ThreadPoolExecutor

import ai, night, state, tricks
from pages import read_pdf

INBOX = os.path.join(night.WORK, "inbox")
MOST_BYTES, MOST_FILES, MOST_PAGES = 60_000_000, 80, 900
FIELDS = ("number", "type", "side_1", "side_2", "filed", "next_date", "purpose", "charges")
UNLISTED = "Case file"                                    # a PDF that came without a row in cases.csv


def fingerprint(data): return hashlib.sha256(data).hexdigest()


def court_files():
    """{fingerprint: row of the register} for the files of our own court"""
    return {fingerprint(open(os.path.join(night.COURT, r["file"]), "rb").read()): r for r in night.register().values()}


class Store(night.Store):
    """Saved answers first. The AI is only started when a page needs it."""
    def __init__(s, again=False):
        super().__init__()
        s.again, s.process, s.used = again, None, 0

    def get(s, key, work, note):
        if not s.again and key in s.seen: return s.seen[key]
        if s.process is None and not ai.running():
            try: s.process = ai.start()
            except (RuntimeError, OSError): raise RuntimeError("The AI model is not on this computer yet. Run ./get_ai.sh, then drop the files again.")
        s.used += 1
        if s.again: return dict(answer=work())            # read again to be watched: the saved answers stay as they are
        return super().get(key, work, note)


class Job:
    def __init__(s):
        s.lock, s.files, s.result, s.paths, s.thread = threading.Lock(), {}, None, {}, None
        s.status = dict(state="idle")

    def busy(s): return s.thread is not None and s.thread.is_alive()

    def clear(s):
        if s.busy(): raise ValueError("The AI is still reading. Wait for it to finish.")
        s.files, s.result, s.paths, s.status = {}, None, {}, dict(state="idle")

    def add(s, name, data):
        """One dropped file. A ZIP is opened; only PDFs and the list of cases are kept, under their bare names."""
        name = os.path.basename(name.replace("\\", "/"))
        if name.lower().endswith(".zip"):
            try: z = zipfile.ZipFile(io.BytesIO(data))
            except zipfile.BadZipFile: raise ValueError("That ZIP could not be opened")
            with z:
                inside = [i for i in z.infolist() if not i.is_dir() and i.filename.lower().endswith((".pdf", ".csv")) and not os.path.basename(i.filename).startswith(".")]
                if sum(i.file_size for i in inside) > MOST_BYTES: raise ValueError("These files are too big together")
                for i in inside: s.add(i.filename, z.read(i))
            return
        if not name.lower().endswith((".pdf", ".csv")): raise ValueError("Only PDF files, a ZIP of them, and cases.csv")
        if name.lower().endswith(".pdf") and not data.startswith(b"%PDF"): raise ValueError(f"{name} is not a PDF")
        s.files[name] = data
        if len(s.files) > MOST_FILES or sum(map(len, s.files.values())) > MOST_BYTES: s.files.clear(); raise ValueError("These files are too big together")

    def register(s):
        """One row for each PDF: from cases.csv, else from our own court's list if it is one of its files, else the bare minimum."""
        listed = {}
        for name, data in s.files.items():
            if not name.lower().endswith(".csv"): continue
            for row in csv.DictReader(io.StringIO(data.decode("utf-8-sig", "replace"))):
                if row.get("file"): listed[os.path.basename(row["file"])] = row
        known, rows = court_files(), {}
        for n, name in enumerate(sorted(x for x in s.files if x.lower().endswith(".pdf")), 1):
            row = listed.get(name) or known.get(fingerprint(s.files[name]))
            if not row: row = dict(number=name[:-4], type=UNLISTED, side_1=name[:-4], side_2="other side", filed=str(state.TONIGHT), next_date="", purpose="APPEARANCE", charges="")
            missing = [f for f in FIELDS if row.get(f) is None]
            if missing: raise ValueError(f"cases.csv has no column called {missing[0]}")
            key = f"u{n}"
            rows[key] = {**{f: row[f] for f in FIELDS}, "id": key, "name": name}
        if not rows: raise ValueError("There is no PDF among these files")
        return rows

    def start(s, country, again=False):
        with s.lock:
            if s.busy(): raise ValueError("The AI is already reading")
            reg = s.register()
            shutil.rmtree(INBOX, ignore_errors=True); os.makedirs(INBOX)
            s.paths = {}
            for i, r in reg.items():
                s.paths[i] = os.path.join(INBOX, i + ".pdf")
                with open(s.paths[i], "wb") as f: f.write(s.files[r["name"]])
            s.result, s.status = None, dict(state="reading", cases=len(reg), pages=0, done=0, fresh=0, found=[], now="Opening the files", seconds=0)
            s.thread = threading.Thread(target=s.run, args=(country, reg, again), daemon=True); s.thread.start()

    def run(s, country, reg, again):
        t0, store, st = time.time(), None, s.status
        try:
            pages = {}
            with ThreadPoolExecutor(min(4, os.cpu_count() or 1)) as pool:          # the work is in poppler, so threads are enough
                for i, got in zip(reg, pool.map(read_pdf, (s.paths[i] for i in reg))):
                    pages[i] = got; st["now"] = f"Opening the files: {len(pages)} of {len(reg)}"
            st["pages"] = sum(map(len, pages.values()))
            if st["pages"] > MOST_PAGES: raise ValueError("That is more pages than one night's run takes")
            store, rows = Store(again), {}
            for i, r in reg.items():
                rows[i] = []
                for p in pages[i]:
                    st["now"] = f"{r['number']}, page {p.n} of {len(pages[i])}"
                    with tricks.ONE_AT_A_TIME: got = night.read_page_rows(r, p, store)
                    rows[i] += got
                    st["found"] += [dict(number=r["number"], page=p.n, name=state.NAMES[x["label"]], text=x["text"]) for x in got if x["verdict"] == "right" and x["label"] != "talks_to_ai"]
                    st["found"], st["done"], st["fresh"], st["seconds"] = st["found"][-40:], st["done"] + 1, store.used, round(time.time() - t0)
            st["now"] = "Checking the dates and the law"
            with tricks.ONE_AT_A_TIME: built = night.assemble(country, reg, pages, rows, store)
            s.result = {**built, "mine": True}
            st.update(state="done", fresh=store.used, seconds=round(time.time() - t0), now="Tomorrow's list is ready")
        except (ValueError, RuntimeError) as e: st.update(state="error", error=str(e))
        except Exception as e:                            # a broken PDF or a lost AI must show on the screen, not vanish in a thread
            st.update(state="error", error=f"The files could not be read ({type(e).__name__})"); raise
        finally:
            if store and store.process: store.process.terminate(); store.process.wait()


job = Job()
