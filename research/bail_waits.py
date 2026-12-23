"""Do people who have been in jail longest get heard first? Real High Court bail orders decided in 2026.
Run: python3 bail_waits.py   (needs numpy and scipy)
data/bail_dates.csv holds dates only, no names. Source: public Indian High Court judgments on AWS Open Data."""
import csv, json, os
from datetime import date
import numpy as np
from scipy.stats import spearmanr

rows = list(csv.DictReader(open('data/bail_dates.csv')))
day = lambda s: date.fromisoformat(s).toordinal()


def replay(applied, jailed, slots, speed, lag=4):
    """Same decision days, different order. Priority = days waited x speed, as in a hospital emergency room."""
    order, done, pool, i = np.argsort(applied, kind='stable'), np.full(len(applied), -1), [], 0
    for today in np.sort(slots):
        while i < len(order) and applied[order[i]] + lag <= today:
            pool.append(order[i]); i += 1
        if not pool:
            if i == len(order): continue
            pool.append(order[i]); i += 1
        p = np.array(pool)
        pick = int(np.argmax(np.maximum(today - applied[p], .5) * speed(today - jailed[p])))
        done[pool.pop(pick)] = today
    done[done < 0] = slots.max()
    return np.maximum(done - applied, 0)


hospital = lambda jail_days: np.where(jail_days > 365, 4, np.where(jail_days > 120, 2, 1.))

out = dict(orders=len(rows), courts=[])
late = np.mean([day(r['decided']) - day(r['applied']) > 14 for r in rows])
print(f"{len(rows)} bail orders. The Supreme Court asked for a decision within two weeks (2022). Took longer: {late:.0%}\n")
for court in sorted({r['court'] for r in rows}):
    R = [r for r in rows if r['court'] == court]
    a, d, j = (np.array([day(r[c]) for r in R]) for c in ('applied', 'decided', 'jailed_since'))
    before, wait = a - j, d - a
    lo, hi = np.quantile(before, [1/3, 2/3])
    s = spearmanr(before, wait)
    clear = [r['outcome'] for r in R if r['outcome'] != 'unclear']
    print(f"{court}: {len(R)} orders | median wait: least time in jail {np.median(wait[before <= lo]):.0f} days, "
          f"most time in jail {np.median(wait[before > hi]):.0f} days | link {s.statistic:+.2f} (p={s.pvalue:.1g}) | "
          f"over two weeks {np.mean(wait > 14):.0%} | bail given in {clear.count('granted')/len(clear):.0%}")
    out['courts'].append(dict(name=court, orders=len(R), least=float(np.median(wait[before <= lo])), most=float(np.median(wait[before > hi])), over_two_weeks=float(np.mean(wait > 14))))
    if court == 'Patna':
        groups = [('under 4 months', before <= 120), ('4 to 12 months', (before > 120) & (before <= 365)), ('over a year', before > 365)]
        show = lambda name, w: print(f"   {name:42s}" + ' | '.join(f"{g}: {np.mean([np.median(x[m]) for x in np.atleast_2d(w)]):.0f} days" for g, m in groups) + f" | average {w.mean():.0f}")
        show('what really happened', wait)
        rng = np.random.default_rng(5)
        for extra in (0, .12, .24):
            runs = [replay(a, j, np.r_[d, rng.choice(d, int(extra * len(d)))], hospital) for _ in range(12)]
            show(f'hospital rule, {extra:.0%} more useful hearings', np.array(runs))
out['over_two_weeks'] = float(late)
os.makedirs('../results', exist_ok=True); json.dump(out, open('../results/bail.json', 'w'), indent=1)
