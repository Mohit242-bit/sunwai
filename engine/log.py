"""A diary nobody can quietly change. Every entry carries a seal made from its own words and the seal before it (SHA-256).
Change one word in an old entry and every seal after it stops matching. The last seal is printed on the paper list, so the proof also exists outside the computer."""
import hashlib, json, os, threading
from datetime import datetime

LOCK = threading.Lock()


def seal(entry): return hashlib.sha256(json.dumps({k: v for k, v in entry.items() if k != "seal"}, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()


class Log:
    def __init__(s, path): s.path = path; os.makedirs(os.path.dirname(path), exist_ok=True)

    def entries(s):
        if not os.path.exists(s.path): return []
        return [json.loads(row) for row in open(s.path, encoding="utf-8") if row.strip()]

    def add(s, who, role, what, detail=None, when=None):
        with LOCK:
            old = s.entries()
            e = dict(n=len(old) + 1, when=when or datetime.now().isoformat(timespec="seconds"), who=who, role=role, what=what, detail=detail or {}, before=old[-1]["seal"] if old else "0" * 64)
            e["seal"] = seal(e)
            with open(s.path, "a", encoding="utf-8") as f: f.write(json.dumps(e, ensure_ascii=False) + "\n")
            return e


def first_broken(entries):
    """None if the diary is untouched, or the number of the first entry that was changed, removed or moved."""
    before = "0" * 64
    for i, e in enumerate(entries, 1):
        if e.get("n") != i or e.get("before") != before or seal(e) != e.get("seal"): return i
        before = e["seal"]
    return None
