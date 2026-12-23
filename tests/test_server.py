"""Every button's path through the court's own web server, with the answer-sheet data and no AI."""
import json, os, sys, tempfile
import score, state, night
os.environ["SUNWAI_PRETEND"] = "1"
if not os.path.exists(os.path.join(night.WORK, "dev", "india.json")): state.write_dev_data()
import server, log
from fastapi.testclient import TestClient

server.diary = log.Log(os.path.join(tempfile.mkdtemp(), "diary.jsonl"))
users = json.load(open(os.path.join(score.ROOT, "seed_users.json")))["users"]


def signed_in(role):
    c = TestClient(server.app, base_url="http://127.0.0.1"); u = next(u for u in users if u["role"] == role)
    assert c.post("/api/sign-in", json={"name": u["name"], "password": u["password"]}).status_code == 200
    return c


judge, clerk = signed_in("judge"), signed_in("clerk")
anyone = TestClient(server.app, base_url="http://127.0.0.1")
assert anyone.get("/data/india.json").status_code == 401 and anyone.get("/pages/IN-01-1.webp").status_code == 401
assert TestClient(server.app, base_url="http://example.com").get("/").status_code == 403
assert judge.get("/data/india.json").status_code == 200 and judge.get("/data/us.json").status_code == 200
assert judge.get("/pages/IN-01-2.webp").status_code == 200 and judge.get("/pages/IN-01-99.webp").status_code == 404
assert judge.get("/data/diary.json").status_code == 200 and clerk.get("/data/diary.json").status_code == 403
assert clerk.post("/api/approve", json={"country": "india", "taps": []}).status_code == 403
first = judge.get("/data/india.json").json()["cases"][0]["id"]
r = judge.post("/api/approve", json={"country": "india", "taps": [{"case": first, "do": "not_urgent"}]})
assert r.status_code == 200 and len(r.json()["seal"]) == 64, r.text
assert judge.post("/api/approve", json={"country": "us", "taps": []}).status_code == 200
assert clerk.post("/api/sent", json={"to": "The jail", "sent": True}).status_code == 200
d = judge.get("/data/diary.json").json(); assert d["broken"] is None and len(d["entries"]) == 4, d
assert judge.get("/tricks/white.webp").status_code == 200 and judge.get("/").status_code == 200 and judge.get("/..%2f..%2fseed_users.json").status_code == 404
for tries in range(6): last = anyone.post("/api/sign-in", json={"name": "judge", "password": "wrong"}).status_code
assert last == 429
print("the server answers every button, and refuses what it should")
