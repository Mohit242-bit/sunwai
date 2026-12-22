"""What is true tonight, and which time limits have run out. Plain date maths on facts that were proved. No AI here."""
import os, re
from datetime import date, timedelta
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAME_THING = [r"summons|witness|served|notice|समन|साक्षी|गवाह", r"report|examiner|evaluation|laboratory|medical|diary|रिपोर्ट|डायरी|जाँच", r"deed|record|register|original|payroll", r"heir|वारिस", r"licence|license|verification"]
DECIDED = re.compile(r"judgment|judgement|decided|opinion|ruling|निर्णय|फैसला", re.I)
ALL_READY = re.compile(r"both sides|ready|no witness is left|nothing else is left|दोनों पक्ष", re.I)


def load_rules(country):
    r = {**yaml.safe_load(open(f"{ROOT}/rules/everywhere.yaml")), **yaml.safe_load(open(f"{ROOT}/rules/{country}.yaml"))}
    r["closed"] = [d if isinstance(d, date) else date.fromisoformat(d) for d in r.get("closed", [])]
    return r


def court_day(rules, day, step=1):
    """The next day the court is open, 'step' court days after 'day'."""
    while step:
        day += timedelta(1)
        if day.weekday() < 5 and day not in rules["closed"]: step -= 1
    return day


def decisions(cases):
    """Other cases that were decided, found anywhere in any file: {'25-1187': where it says so}"""
    out = {}
    for c in cases:
        for f in c["facts"]:
            if f["ok"] and f["label"] == "has_come" and DECIDED.search(f["text"]):
                for n in f.get("cases", []): out.setdefault(n, dict(case=c["id"], page=f["page"], text=f["text"], date=f["date"]))
    return out


def settle(c, decided, tonight):
    """Papers overtake each other: he was jailed, then released. This keeps only what still holds, and says what overtook the rest."""
    ok = [f for f in c["facts"] if f["ok"]]; of = lambda *l: [f for f in ok if f["label"] in l]
    when = lambda f: f["date"] or f.get("seen_on") or date.min
    now, gone, look = {}, [], [f"Page {f['page']}: {f['why_not']}" for f in c["facts"] if not f["ok"] and f["label"] != "talks_to_ai"]
    out = max(of("let_out"), key=when, default=None)
    jail = [f for f in of("in_jail") if not (out and when(f) <= when(out))]
    gone += [(f, "released", out) for f in of("in_jail") if f not in jail]
    if jail:
        dated = [f for f in jail if f["date"]]
        now["in_jail"] = min(dated, key=lambda f: f["date"]) if dated else jail[0]
        bail = max(of("bail_given"), key=when, default=None)
        if bail:
            after = [f for f in jail if f["page"] > bail["page"] or (f.get("seen_on") or date.min) >= when(bail)]
            if after: now["bail_given"], now["still_inside"] = bail, after[-1]
    elif out: now["let_out"] = out
    end = max(of("ended"), key=lambda f: f["page"], default=None)
    for l in ("cannot_undo", "violence", "temporary_order"):
        for f in sorted(of(l), key=when):
            if end and end["page"] > f["page"]: gone.append((f, "taken back", end))
            elif l == "violence" and f["date"] and (tonight - f["date"]).days > 180: gone.append((f, "long ago", None))
            elif l not in now: now[l] = f
    t = now.get("temporary_order")
    if t and t.get("ends"):
        if t["ends"] >= tonight: now["temporary_order_ends"] = {**t, "date": t["ends"]}
        else: gone.append((now.pop("temporary_order"), "ran out", None))
    for l in ("no_police_report", "child_waiting", "ill_or_old", "arguments_done"):
        if of(l): now[l] = max(of(l), key=when)
    come = of("has_come")
    def arrived(f):             # did the missing thing turn up later?
        kinds = [k for k in SAME_THING if re.search(k, f["text"], re.I)]
        return next((g for g in come if when(g) > when(f) and (ALL_READY.search(g["text"]) or any(re.search(k, g["text"], re.I) for k in kinds))), None)
    missing = []
    for f in of("not_come"):
        got = arrived(f)
        gone.append((f, "has come since", got)) if got else missing.append(f)
    waits = freed = None
    for f in of("waits_for_case"):
        hit = next((n for n in f["cases"] if n in decided), None)
        if hit: freed = dict(number=hit, fact=f, **{"by": decided[hit]})
        else: waits = dict(number=f["cases"][0], fact=f)
    return dict(now=now, missing=sorted(missing, key=when)[-1:], waits=waits, freed=freed, gone=gone, look=look)


def longest_sentence(c, rules):
    years = [rules["longest_sentence_years"].get(x) for x in c["charges"]]
    return None if not years or None in years else "life" if "life" in years else max(years)


def run_clocks(c, s, rules, day, next_date):
    """Every clock in the country's rule file that applies to this case on this day."""
    out, now = [], s["now"]
    for k in rules["clocks"]:
        if ("types" in k and c["type"] not in k["types"]) or ("purposes" in k and c["purpose"] not in k["purposes"]): continue
        if any(n not in now for n in k.get("needs", [])) or any(n in now for n in k.get("unless", [])): continue
        start = c["filed"] if k["from"] == "filed" else now[k["from"]]["date"]
        if not start: continue
        years, longest = longest_sentence(c, rules), ""
        if k["days"] == "half of longest sentence" if "days" in k else False:
            if len(c["charges"]) != 1 or years in (None, "life"): continue          # the law leaves out life, death and several charges
            limit, longest = round(years * 365.25 / 2), f"{years:g} years"
        elif k.get("days") == "60 or 90 by sentence": limit = 90 if years == "life" or (years or 0) >= 10 else 60
        else: limit = k.get("days", 0)
        passed = (day - start).days
        if k.get("countdown"):
            left = (start - day).days
            running = 0 <= left <= rules["soon_days"] and (next_date is None or next_date > start)
            over = 0
        else: left, over, running = limit - passed, passed - limit, passed >= limit
        out.append(dict(id=k["id"], name=k["name"], level=k["level"], over=over, left=left, limit=limit, passed=passed, start=start, running_out=running, minutes=k.get("minutes"),
                        hearing=k.get("hearing"), law=k["law"], link=k["link"], fact=now.get(k["from"]) if k["from"] != "filed" else None,
                        say=k["say"].format(passed=f"{passed:,}", limit=f"{limit:,}", left=max(left, 0), longest=longest, date=nice(start), next=nice(next_date) if next_date else "no date at all")))
    return out


def nice(d, year=False): return f"{d.day} {d:%B}" + (f" {d.year}" if year or d.year < 2026 else "")


def weigh(c, decided, rules, tonight):
    """-> level, reasons (each with its line and page), and what stands in the way of a useful hearing"""
    day, s = court_day(rules, tonight), None
    s = settle(c, decided, tonight); now = s["now"]
    ticks = run_clocks(c, s, rules, day, c["next_date"])
    why = []                    # (rank, sentence, fact, law, link, minutes, hearing)
    def add(level, group, order, say, fact=None, law=None, link=None, minutes=None, hearing=None):
        why.append(dict(level=level, group=group, order=order, say=say, fact=fact, law=law, link=link, minutes=minutes, hearing=hearing))
    inside = now.get("in_jail") or (dict(date=None) if c["type"] == "Bail request" and "let_out" not in now else None)
    days_inside = (day - inside["date"]).days if inside and inside["date"] else 0
    for t in ticks:
        if t["running_out"] and t["level"] != "note":
            # people in jail first, longest time inside first. Then what cannot be undone. Then other limits that have passed
            group = (0 if inside else 2) if t["level"] == "right" else 4
            order = -days_inside - (.5 if t["fact"] else 0) if inside and days_inside else -t["passed"] / 1000 if inside else -t["over"]
            add(t["level"], group, order, t["say"], t["fact"], t["law"], t["link"], t["minutes"], t["hearing"])
    f = now.get("cannot_undo")
    if f:
        left = (f["date"] - day).days
        if left <= rules["soon_days"]: add("right", 1, left, f"Something that cannot be undone happens on {nice(f['date'])}, {left} days after this list.", f, minutes=10 if c["type"] != "Urgent stop order" else 20, hearing="Before it is too late")
        elif left <= rules["watch_days"]: add("harm", 3, left, f"Something that cannot be undone happens on {nice(f['date'])}.", f)
    if "in_jail" in now:
        d = now["in_jail"]["date"]
        add("harm", 3, -(day - d).days if d else 0, f"A person has been in jail for {(day - d).days:,} days." if d else "A person is in jail. The first day in jail is not written on this line.", now["in_jail"])
    if "violence" in now: add("harm", 3, -50, "A person in this case is being hurt or threatened.", now["violence"])
    if "ill_or_old" in now:
        a = now["ill_or_old"].get("age"); add("harm", 3, -40, f"A person in this case is {a}." if a else "A person in this case is very ill.", now["ill_or_old"])
    if "child_waiting" in now: add("harm", 3, -30, "A child is waiting.", now["child_waiting"])
    rank = {"right": 0, "harm": 1}      # "right" = a right is running out, "harm" = someone is hurt by waiting
    why.sort(key=lambda w: (rank[w["level"]], w["group"], w["order"]))
    level = why[0]["level"] if why else "normal"
    blocked = []
    if s["missing"]: blocked.append(dict(kind="missing", fact=s["missing"][0]))
    if s["waits"]: blocked.append(dict(kind="waits", number=s["waits"]["number"], fact=s["waits"]["fact"]))
    c.update(level=level, why=why, ready=not blocked, blocked=blocked, state=s, notes=[t for t in ticks if t["level"] == "note" or not t["running_out"]])
    return c
