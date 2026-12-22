"""Makes tomorrow's list. Level first, then what is lost soonest. Fits the judge's real minutes, wastes no hearing the file already rules out,
keeps room for old cases, and shows who waits longer when anything moves. No AI here and no score for any person."""
from datetime import date, timedelta
import clocks

OLD = lambda c, day, r: (day - c["filed"]).days > r["old_case_years"] * 365.25


def minutes(c, r):
    """How long the hearing needs: the length of the question to be settled, or the usual length of this kind of hearing."""
    for w in c["why"]:
        if w["minutes"]: return w["minutes"]
    return r["hearings"][c["purpose"]][1]


def hearing(c, r): return next((w["hearing"] for w in c["why"] if w["hearing"]), r["hearings"][c["purpose"]][0])


def urgency(c, day, r):
    """Order inside a level. Waiting itself earns priority, and it grows 4 times faster when someone is being hurt."""
    first = c["why"][0] if c["why"] else None
    waited = (day - c["filed"]).days
    if c["level"] == "right": return (0, first["group"], first["order"], -waited)
    return (1, -waited * (r["harm_speed"] if c["level"] == "harm" else 1), 0, 0)


def plan(cases, r, tonight, changes=()):
    """-> {'day', 'list', 'off', 'later', 'used', 'dates'}. changes = the judge's taps: [{'case', 'do': 'not_urgent' | 'urgent' | 'on' | 'off' | 'place', 'to'}]"""
    day = clocks.court_day(r, tonight)
    tap = {}
    for x in changes: tap.setdefault(x["case"], {})[x["do"]] = x.get("to", True)
    todo, off, later = [], [], []
    waiting = {}
    for c in cases:
        if c["state"]["waits"]: waiting.setdefault(c["state"]["waits"]["number"], []).append(c["id"])
    for c in cases:
        t = tap.get(c["id"], {})
        c = dict(c, frees=waiting.get(c["number"].split(" ")[-1], []))
        if "not_urgent" in t and c["level"] != "normal": c.update(level="normal", why=[], tapped="The judge said: not urgent")
        if "urgent" in t: c.update(level="right", tapped="The judge said: urgent", why=[dict(level="right", group=0, order=-99, say="The judge marked this case as urgent.", fact=None, law=None, link=None, minutes=None, hearing=None)] + c["why"])
        due, jail = c["next_date"] == day, "in_jail" in c["state"]["now"]
        c.update(minutes=minutes(c, r), hearing=hearing(c, r), old=OLD(c, day, r), was_due=due)
        if "off" in t: later.append(c)
        elif c["level"] == "right" or "on" in t: todo.append(c)
        elif not c["ready"]:
            if due: off.append(c)                                              # the hearing would be wasted: fix it first
            else: later.append(c)
            if jail: todo.append({**c, "minutes": r["push_minutes"], "hearing": "Short call: why has it not come?", "push": True})
        elif due: todo.append(c)
        else: later.append(c)
    # who goes first, and what fits into the day
    todo.sort(key=lambda c: (c.get("push", False) and c["level"] != "right", urgency(c, day, r)))
    chosen, used, old_used = [], 0, 0
    first = [c for c in todo if c["level"] == "right" or "on" in tap.get(c["id"], {})]; rest = [c for c in todo if c not in first]
    old = [c for c in rest if c["old"]]; others = [c for c in rest if not c["old"]]
    kept = []
    for c in old:                                                              # up to 40% of the day belongs to old cases
        if old_used + c["minutes"] <= r["old_case_share"] * r["minutes_a_day"]: kept.append(c); old_used += c["minutes"]
        else: others.append(c)
    harm = [c for c in others if c["level"] == "harm"]; normal = sorted([c for c in others if c["level"] == "normal"], key=lambda c: urgency(c, day, r))
    for c in first + harm + kept + normal:
        if used + c["minutes"] <= r["minutes_a_day"]: chosen.append(c); used += c["minutes"]
        elif not c.get("push"): later.append({**c, "no_room": True})
    # decisions need nobody to travel, so they can use the time that is left
    for c in sorted([c for c in later if c["ready"] and "arguments_done" in c["state"]["now"] and "off" not in tap.get(c["id"], {})], key=lambda c: urgency(c, day, r)):
        if used + c["minutes"] <= r["minutes_a_day"]: chosen.append(c); used += c["minutes"]; later.remove(c)
    for i, c in enumerate(chosen): c["rank"] = i
    for case, t in tap.items():                                                # the judge's own order wins
        if "place" in t:
            c = next((c for c in chosen if c["id"] == case), None)
            if c: chosen.remove(c); chosen.insert(max(0, min(int(t["place"]), len(chosen))), c)
    # better dates for the rest. Nobody is called without warning
    room, dates = {}, {c["id"]: day for c in chosen if not c.get("push")}
    def book(c, wait):
        d = clocks.court_day(r, tonight, max(1, wait) + (1 if wait > 1 else 0))
        while room.get(d, 0) + c["minutes"] > r["free_minutes_on_later_days"]: d = clocks.court_day(r, d)
        room[d] = room.get(d, 0) + c["minutes"]; return d
    fresh = []
    for c in sorted(later, key=lambda c: urgency(c, day, r)):
        if c["id"] in dates: continue
        n, wait = c["next_date"], r["notice_days"]["harm" if c["level"] != "normal" else "normal"]
        if c.get("no_room") or "off" in tap.get(c["id"], {}): d, why = book(c, 1 if c["was_due"] else wait), "No room tomorrow" if c.get("no_room") else "Taken off by the judge"
        elif not c["ready"]: d, why = n or book(c, 15), None if n else "Had no next date"
        elif c["level"] == "harm" and (not n or (n - day).days > 7): d, why = book(c, wait), "Someone is hurt by waiting" if n else "Someone is hurt by waiting, and there was no next date"
        elif len(c["frees"]) > 1 and (not n or (n - day).days > 14): d, why = book(c, wait), f"One answer here frees {len(c['frees'])} other cases"
        elif c["state"]["freed"]: d, why = book(c, wait), "What it was waiting for has been decided"
        elif not n: d, why = book(c, wait), "Had no next date"
        else: d, why = n, None
        dates[c["id"]] = d; c.update(new_date=d, date_why=why); fresh.append(c)
    for c in off:
        gap = r["hearings"][c["purpose"]][2]; d = day + timedelta(gap)
        while d.weekday() > 4 or d in r["closed"]: d += timedelta(1)
        dates[c["id"]] = d; c["new_date"] = d
    return dict(day=day, list=chosen, off=off, later=fresh, used=used, dates=dates)


def who_pays(before, after, cases):
    """The people behind the cases that move: who is heard later, who is heard sooner, and by how many days."""
    name = {c["id"]: c for c in cases}
    moved = [dict(case=i, days=(after["dates"][i] - d).days, was=d, now=after["dates"][i], number=name[i]["number"], sides=name[i]["sides"]) for i, d in before["dates"].items() if i in after["dates"] and after["dates"][i] != d]
    return dict(later=sorted([m for m in moved if m["days"] > 0], key=lambda m: -m["days"]), sooner=sorted([m for m in moved if m["days"] < 0], key=lambda m: m["days"]))


def old_way(cases, day):
    """The list as it would be without Sunwai: every case that was given this date, in the order of its number."""
    return sorted([c for c in cases if c["next_date"] == day], key=lambda c: (c["filed"], c["number"]))
