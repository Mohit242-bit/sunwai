"""Makes tomorrow's list. Level first, then what is lost soonest. Fits the judge's real minutes, drops hearings the file already rules out,
keeps room for old cases, and shows who waits longer when anything moves. No AI here, and no score for any person.
web/planner.js is the same code for the browser. tests/test_planner_twins.py checks that both always agree."""
from datetime import date, timedelta


def iso(d): return date.fromisoformat(d)
def days(a, b): return (iso(b) - iso(a)).days


def court_day(r, day, step=1):
    """The day 'step' court days after 'day'."""
    d = iso(day)
    while step:
        d += timedelta(1)
        if d.weekday() < 5 and d.isoformat() not in r["closed"]: step -= 1
    return d.isoformat()


def urgency(c, day, r):
    """Order inside a level. Waiting earns priority by itself, 4 times faster when someone is being hurt."""
    waited = days(c["filed"], day)
    if c["level"] == "right": return (0, c["why"][0]["group"], c["why"][0]["order"], -waited, c["id"])
    return (1, -waited * (r["harm_speed"] if c["level"] == "harm" else 1), 0, 0, c["id"])


def plan(cases, r, tonight, taps=()):
    """taps = what the judge pressed, in order: {'case', 'do': 'not_urgent' | 'urgent' | 'on' | 'off' | 'place', 'to'}"""
    day, tap, waiting = court_day(r, tonight), {}, {}
    for x in taps: tap.setdefault(x["case"], {})[x["do"]] = x.get("to", 0)
    for c in cases:
        if c["waits"]: waiting.setdefault(c["waits"], []).append(c["id"])
    todo, off, later = [], [], []
    for c in cases:
        t, c = tap.get(c["id"], {}), dict(c)
        if "not_urgent" in t: c.update(level="normal", why=[])
        if "urgent" in t: c.update(level="right", why=[dict(level="right", group=0, order=-99999, say="The judge marked this case as urgent.")] + c["why"])
        first = next((w for w in c["why"] if w.get("minutes")), None)
        c["minutes"] = first["minutes"] if first else r["hearings"][c["purpose"]][1]
        c["hearing"] = first["hearing"] if first else r["hearings"][c["purpose"]][0]
        c["frees"], c["due"] = waiting.get(c["number"].split(" ")[-1], []), c["next_date"] == day
        c["old"] = days(c["filed"], day) > r["old_case_years"] * 365.25
        if "off" in t: later.append(c)
        elif c["level"] == "right" or "on" in t: todo.append(c)
        elif not c["ready"]:
            (off if c["due"] else later).append(c)                             # the hearing would be wasted: fix it first
            if c["jail"]: todo.append({**c, "minutes": r["push_minutes"], "hearing": "Short call: why has it not come?", "push": True})
        elif c["due"]: todo.append(c)
        else: later.append(c)
    key = lambda c: urgency(c, day, r)
    must = lambda c: not c.get("push") and (c["level"] == "right" or "on" in tap.get(c["id"], {}))
    todo.sort(key=key)
    first, rest = [c for c in todo if must(c)], [c for c in todo if not must(c)]
    harm, kept, normal, old_used = [], [], [], 0
    for c in rest:                                                             # up to 40% of the day belongs to old cases
        if c["old"] and not c.get("push") and old_used + c["minutes"] <= r["old_case_share"] * r["minutes_a_day"]: kept.append(c); old_used += c["minutes"]
        elif c["level"] == "harm": harm.append(c)
        else: normal.append(c)
    chosen, used = [], 0
    for c in first + harm + kept + normal:
        if used + c["minutes"] <= r["minutes_a_day"]: chosen.append(c); used += c["minutes"]
        elif not c.get("push"): later.append({**c, "no_room": True})
    for c in sorted([c for c in later if c["ready"] and c["desk"] and "off" not in tap.get(c["id"], {})], key=key):       # decisions need nobody to travel, so they can use the time that is left
        if used + c["minutes"] <= r["minutes_a_day"]: chosen.append(c); used += c["minutes"]; later.remove(c)
    for x in taps:                                                             # the judge's own order wins
        if x["do"] == "place":
            c = next((c for c in chosen if c["id"] == x["case"]), None)
            if c: chosen.remove(c); chosen.insert(max(0, min(x["to"], len(chosen))), c)
    dates, room = {c["id"]: day for c in chosen if not c.get("push")}, {}
    def book(c, notice):                                                       # nobody is called without warning
        d = court_day(r, tonight, notice + 1)
        while room.get(d, 0) + c["minutes"] > r["free_minutes_on_later_days"]: d = court_day(r, d)
        room[d] = room.get(d, 0) + c["minutes"]
        return d
    for c in sorted(later, key=key):
        n, notice, taken = c["next_date"], r["notice_days"]["normal" if c["level"] == "normal" else "harm"], "off" in tap.get(c["id"], {})
        if c.get("no_room") or taken: d, why = book(c, 1 if c["due"] or taken else notice), "Taken off by the judge" if taken else "No room tomorrow"
        elif not c["ready"]: d, why = (n, None) if n else (book(c, 15), "Had no next date")
        elif c["level"] == "harm" and (not n or days(day, n) > 7): d, why = book(c, notice), "Someone is hurt by waiting" + ("" if n else ", and there was no next date")
        elif len(c["frees"]) > 1 and (not n or days(day, n) > 14): d, why = book(c, notice), f"One answer here frees {len(c['frees'])} other cases"
        elif c["freed"]: d, why = book(c, notice), "What it was waiting for has been decided"
        elif not n: d, why = book(c, notice), "Had no next date"
        else: d, why = n, None
        dates[c["id"]] = c["new_date"] = d; c["date_why"] = why
    for c in off:
        d = iso(day) + timedelta(r["hearings"][c["purpose"]][2])
        while d.weekday() > 4 or d.isoformat() in r["closed"]: d += timedelta(1)
        dates[c["id"]] = c["new_date"] = d.isoformat()
    return dict(day=day, list=chosen, off=sorted(off, key=key), later=sorted(later, key=key), used=used, dates=dates)


def who_pays(before, after):
    """Whose hearing moves, and by how many days."""
    moved = [dict(case=i, days=days(d, after["dates"][i]), was=d, now=after["dates"][i]) for i, d in before["dates"].items() if after["dates"].get(i, d) != d]
    return dict(later=sorted([m for m in moved if m["days"] > 0], key=lambda m: (-m["days"], m["case"])), sooner=sorted([m for m in moved if m["days"] < 0], key=lambda m: (m["days"], m["case"])))


def old_way(cases, day):
    """Tomorrow's list without Sunwai: every case that was given this date, oldest first."""
    return sorted([c for c in cases if c["next_date"] == day], key=lambda c: (c["filed"], c["id"]))
