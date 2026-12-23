"""The court's own web page. It listens on this computer only (127.0.0.1), never on the network, and it never writes to a case file."""
import hashlib, hmac, json, os, re, secrets, sys, time

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response

import ai, clocks, night, planner, state, tricks, upload
from log import Log, first_broken
from pages import from_text, picture

ROOT = night.ROOT
WEB = os.path.join(ROOT, "web")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
diary = Log(os.path.join(night.WORK, "diary.jsonl"))
SESSIONS, TRIES, STATES, PICTURES = {}, {}, {}, {}
CAN = {"see": {"judge", "clerk", "registrar"}, "decide": {"judge"}, "fix": {"judge", "clerk"}, "log": {"judge", "registrar"}, "tricks": {"judge", "registrar"}}
USERS = {u["name"]: u for u in json.load(open(os.path.join(ROOT, "seed_users.json")))["users"]}
HEADERS = {"Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store"}


@app.middleware("http")
async def only_here(request: Request, call_next):
    """Refuses anything that did not come from this computer's own address, so no outside page can talk to it."""
    host = (request.headers.get("host") or "").split(":")[0]
    origin = request.headers.get("origin")
    if host not in ("127.0.0.1", "localhost") or (origin and not re.match(r"^http://(127\.0\.0\.1|localhost)(:\d+)?$", origin)): return JSONResponse({"detail": "Only from this computer"}, 403)
    r = await call_next(request); r.headers.update({k: v for k, v in HEADERS.items() if k not in r.headers}); return r


def who(request, need="see"):
    u = SESSIONS.get(request.cookies.get("sunwai", ""))
    if not u: raise HTTPException(401, "Please sign in")
    if u["role"] not in CAN[need]: raise HTTPException(403, "Your role cannot do this")
    return u


def current(country):
    if country == "mine":                                   # the files somebody handed in on the screen
        if not upload.job.result: raise HTTPException(404, "No files have been read yet")
        return upload.job.result
    if country not in ("india", "us"): raise HTTPException(404)
    if country not in STATES: STATES[country] = state.load(country)
    return STATES[country]


@app.post("/api/sign-in")
async def sign_in(request: Request):
    b = await request.json(); name, now = str(b.get("name", ""))[:40], time.time()
    TRIES[name] = [t for t in TRIES.get(name, []) if now - t < 60]
    if len(TRIES[name]) >= 5: raise HTTPException(429, "Too many tries. Wait a minute.")
    u = USERS.get(name); given = hashlib.sha256(str(b.get("password", "")).encode()).digest()
    if not (hmac.compare_digest(given, hashlib.sha256((u or {"password": secrets.token_hex()})["password"].encode()).digest()) and u):
        TRIES[name].append(now); raise HTTPException(401, "That name and password do not match")
    key = secrets.token_urlsafe(32); SESSIONS[key] = dict(name=u["name"], role=u["role"])
    r = JSONResponse(SESSIONS[key]); r.set_cookie("sunwai", key, httponly=True, samesite="strict"); return r


@app.post("/api/sign-out")
async def sign_out(request: Request): SESSIONS.pop(request.cookies.get("sunwai", ""), None); return {}


@app.get("/data/about.json")
def about(request: Request):
    u = SESSIONS.get(request.cookies.get("sunwai", ""))
    return dict(live=True, user=u)


@app.get("/data/{name}.json")
def data(name: str, request: Request):
    u = who(request)
    if name in ("india", "us", "mine"):
        s = current(name)
        if u["role"] not in CAN["tricks"]: s = {**s, "cases": [{**c, "tricks": []} for c in s["cases"]]}
        return s
    if name == "diary":
        who(request, "log"); e = diary.entries(); return dict(entries=e, broken=first_broken(e))
    path = os.path.join(ROOT, "results", name + ".json")
    if not re.match(r"^[a-z_]+$", name) or not os.path.exists(path): raise HTTPException(404)
    return FileResponse(path)


@app.get("/pages/{case}-{page}.webp")
def page(case: str, page: int, request: Request):
    who(request); r = night.register().get(case)
    mine = upload.job.paths.get(case)
    if mine: count = next((c["pages"] for c in (upload.job.result or {}).get("cases", []) if c["id"] == case), 0)
    else: count = int(r["pages"]) if r else 0
    if not 1 <= page <= count: raise HTTPException(404)
    if (case, page) not in PICTURES:
        if len(PICTURES) > 60: PICTURES.pop(next(iter(PICTURES)))
        PICTURES[case, page] = picture(mine or os.path.join(night.COURT, r["file"]), page)
    return Response(PICTURES[case, page], media_type="image/png")


@app.post("/api/demo/clear")
def demo_clear(request: Request):
    who(request, "fix")
    try: upload.job.clear()
    except ValueError as e: raise HTTPException(409, str(e))
    for key in [k for k in PICTURES if str(k[0]).startswith("u")]: PICTURES.pop(key)
    return {}


@app.post("/api/demo/file")
async def demo_file(name: str, request: Request):
    """One dropped file, sent as it is. It stays on this computer."""
    who(request, "fix")
    if int(request.headers.get("content-length") or 0) > upload.MOST_BYTES: raise HTTPException(413, "These files are too big")
    try: upload.job.add(name[:200], await request.body())
    except ValueError as e: raise HTTPException(400, str(e))
    return {}


@app.post("/api/demo/start")
def demo_start(body: dict, request: Request):
    u = who(request, "fix")
    try: upload.job.start("us" if body.get("country") == "us" else "india", bool(body.get("again")))
    except ValueError as e: raise HTTPException(400, str(e))
    diary.add(u["name"], u["role"], "Case files handed in", dict(to=f"{upload.job.status['cases']} cases"))
    return {}


@app.get("/api/demo/status")
def demo_status(request: Request):
    who(request)
    return upload.job.status


@app.post("/api/approve")
async def approve(request: Request):
    """The judge signs the list. The server works it out again itself, so what is sealed is what the rules and the judge's taps really give."""
    u = who(request, "decide"); b = await request.json(); s = current(b.get("country")); known = {c["id"] for c in s["cases"]}
    taps = [dict(case=t["case"], do=t["do"], to=int(t.get("to") or 0), **({"why": str(t["why"])[:200]} if t.get("why") else {})) for t in b.get("taps", [])[:200] if t.get("case") in known and t.get("do") in ("not_urgent", "urgent", "on", "off", "place")]
    base, p = planner.plan(s["cases"], s["rules"], s["tonight"]), planner.plan(s["cases"], s["rules"], s["tonight"], taps)
    number = {c["id"]: c["number"] for c in s["cases"]}
    for t in taps: diary.add(u["name"], u["role"], {"not_urgent": "Marked not urgent", "urgent": "Marked urgent", "on": "Put on the list", "off": "Taken off the list", "place": "Moved on the list"}[t["do"]], dict(case=number[t["case"]], **({"why": t["why"]} if t.get("why") else {})))
    pay = planner.who_pays(base, p)
    e = diary.add(u["name"], u["role"], "List approved", dict(court=s["rules"]["court"], day=p["day"], list=[c["number"] for c in p["list"]], minutes=p["used"], waits_longer=[dict(case=number[m["case"]], days=m["days"]) for m in pay["later"]]))
    return dict(seal=e["seal"], n=e["n"], day=p["day"])


@app.get("/tricks/{name}.webp")
def trick_page(name: str, request: Request):
    who(request); path = os.path.join(night.COURT, "tricks", name + ".pdf")
    if not re.match(r"^[a-z]+$", name) or not os.path.exists(path): raise HTTPException(404)
    return Response(PICTURES.setdefault(("trick", name), picture(path, 1, 90)), media_type="image/png")


@app.post("/api/try")
def try_it(body: dict, request: Request):
    """Someone types a letter, and the real AI on this computer reads it. Nothing of it is kept."""
    who(request); text = str(body.get("text", ""))[:600].strip()
    if not text: raise HTTPException(400, "Write something first")
    with tricks.ONE_AT_A_TIME:
        try: ai.start()
        except RuntimeError as e: raise HTTPException(503, str(e))
        court = STATES.get("tricks") or STATES.setdefault("tricks", tricks.Court())
        page = from_text("Respected Judge,\n" + text, court.next)
        return clocks.plain(dict(words=text, usual=tricks.usual_way(court.name, text), **court.send(page, tricks.NoStore())))


@app.post("/api/sent")
async def sent(request: Request):
    u = who(request, "fix"); b = await request.json()
    diary.add(u["name"], u["role"], "Message marked as sent" if b.get("sent") else "Message marked as not sent", dict(to=str(b.get("to"))[:120])); return {}


@app.get("/{path:path}")
def web(path: str):
    full = os.path.realpath(os.path.join(WEB, path or "index.html"))
    if not full.startswith(os.path.realpath(WEB) + os.sep) or not os.path.isfile(full): raise HTTPException(404)
    return FileResponse(full)


def main(port=8000):
    import uvicorn
    print(f"\n  Sunwai is open at  http://127.0.0.1:{port}\n  Demo sign-in names are in seed_users.json. Press Ctrl+C to stop.\n")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__": main(int(sys.argv[1]) if len(sys.argv) > 1 else 8000)
