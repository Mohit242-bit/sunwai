"""The same real bail cases, in the same court, on the same days: what happened, and what a better order gives.
Run: python3 real_cases.py   (needs numpy and scipy)
Every date is real (data/bail_dates.csv: 1,564 bail orders of five Indian High Courts, dates only, no names). Only the order is changed.
The rule: a day of waiting counts double after four months in jail, and four times after a year. Nobody is taken before they have asked, and each court decides exactly as many cases on each day as it really did."""
import contextlib, io, json
import numpy as np
with contextlib.redirect_stdout(io.StringIO()): from bail_waits import rows, day, replay, hospital

GROUPS = [('Under 4 months', 0, 120), ('4 to 12 months', 120, 365), ('Over a year', 365, 1e9)]
out, listed = dict(orders=len(rows), courts=[]), []
yes = [r for r in rows if r['outcome'] == 'granted']; waits = np.array([day(r['decided']) - day(r['applied']) for r in yes])
out['granted'] = dict(people=len(yes), days=int(waits.sum()), late_people=int((waits > 14).sum()), late_days=int(np.maximum(0, waits - 14).sum()))
for court in sorted({r['court'] for r in rows}):
    R = [r for r in rows if r['court'] == court]; a, d, j = (np.array([day(r[c]) for r in R]) for c in ('applied', 'decided', 'jailed_since'))
    before, real, new = a - j, d - a, replay(a, j, d, hospital); rng = np.random.default_rng(5)
    more = np.mean([replay(a, j, np.r_[d, rng.choice(d, int(.12 * len(d)))], hospital) for _ in range(12)], 0); med = lambda w, m: float(np.median(w[m]))
    out['courts'].append(dict(name=court, orders=len(R), average=[round(float(w.mean()), 1) for w in (real, new, more)],
        groups=[dict(name=g, people=int(m.sum()), real=med(real, m), new=med(new, m), more=med(more, m)) for g, lo, hi in GROUPS for m in [(before > lo) & (before <= hi) if lo else before <= hi]]))
    listed += [dict(court=court, jailed=r['jailed_since'], applied=r['applied'], decided=r['decided'], outcome=r['outcome'], real=int(real[i]), new=int(new[i])) for i, r in enumerate(R) if before[i] > 365]
    print(court, len(R), out['courts'][-1]['average'], [(g['name'], g['people'], g['real'], g['new'], round(g['more'], 1)) for g in out['courts'][-1]['groups']])
out['over_a_year'] = dict(people=len(listed), sooner=sum(x['new'] < x['real'] for x in listed), later=sum(x['new'] > x['real'] for x in listed), real_days=sum(x['real'] for x in listed), new_days=sum(x['new'] for x in listed))
listed.sort(key=lambda x: -x['real']); out['cases'] = listed
print(out['granted'], out['over_a_year']); [print(x) for x in listed[:14]]
json.dump(out, open('../results/real.json', 'w'), indent=1)
