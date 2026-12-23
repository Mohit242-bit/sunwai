"""One judge, 3,000 cases, one year. What changes if the daily list is made differently?

This is a SIMULATION, not a real court. How long hearings take, how often they work and why they fail
come from PUCAR's court data (data/, MIT licence). Everything marked GUESS is our own assumption.
Run: python3 one_court_year.py     (needs numpy, about 20 seconds). Also writes ../results/year.json for the One year page."""
import csv, json, os
from datetime import date
import numpy as np

CASES, DAYS, MINUTES, LISTED_TODAY = 3000, 245, 330, 60
IN_JAIL = 21            # India: about one unconvicted prisoner for every 144 pending district cases
OTHER_URGENT = 99       # GUESS: other cases with a deadline or a harm hidden in the file
LOST_ON_BLOCKED = 3     # GUESS: minutes lost calling a case that could never go ahead today
FAILED_SHARE = .5       # GUESS: a failed hearing still uses half of its normal time
SPEED_URGENT = 4        # hospital rule: urgent cases gain priority four times faster while they wait
FOR_OLDEST = .4         # up to 40% of the day is kept for cases older than four years
CAL = 365 / DAYS        # court days to calendar days

read = lambda name: list(csv.DictReader(open(f'data/{name}.csv')))
types = read('hearing_type_reference')
name = [r['Hearing Purpose'] for r in types]
ix = {k: i for i, k in enumerate(name)}
length = np.array([float(r['Time it takes for hearing (mins) - estimated']) for r in types])
gap = np.array([float(r['Time to next hearing given this is the purpose (days)']) for r in types]) / CAL
works = np.zeros(len(name))
for r in read('substantiveness_by_hearing_type'):
    works[ix[r['hearingType']]] = float(r['Substantive Hearings (percentage probability)']) / 100

KNOWN = ('Evidence / Filing Not Ready', 'Awaiting Process / Summons / Warrant Return', 'External Dependency')
known_share, real_failed, real_known = np.zeros(len(name)), 0, 0
for r in read('hearing_failure_reasons'):
    k, n = sum(int(r[c]) for c in KNOWN), int(r['total_no'])
    known_share[ix[r['hearingType']]] = k / n
    if r['source'] == 'real':
        real_failed += n; real_known += k
blocked_rate = (1 - works) * known_share                       # could never work today, and the file already says so
works_if_ready = np.clip(works / (1 - blocked_rate), 0, 1)

after = dict(ADMISSION='COGNIZANCE', DELAY_CONDONATION_HEARING='COGNIZANCE', COGNIZANCE='APPEARANCE', APPEARANCE='PLEA',
             WARRANT='PLEA', PLEA='EXAMINATION_UNDER_S351_BNSS', EXAMINATION_UNDER_S351_BNSS='EVIDENCE_COMPLAINANT',
             EVIDENCE_COMPLAINANT='EVIDENCE_ACCUSED', EVIDENCE_ACCUSED='ARGUMENTS', ARGUMENTS='JUDGEMENT',
             BAIL='APPEARANCE', REPORTS='EVIDENCE_COMPLAINANT', APPLICATION_REVIEW='EVIDENCE_COMPLAINANT')
next_step = np.array([ix[after[k]] if k in after else -1 for k in name])
roster = read('roster_sample_100')
start_step = np.array([ix[r['purpose_of_next_hearing'].upper().replace(' ', '_')] for r in roster])
start_age = np.array([(date(2026, 9, 22) - date.fromisoformat(r['filing_date'])).days for r in roster])


def one_year(order='date', check_ready=False, urgent_first=False, misread=0., false_alarms=0., judge_corrects=False, for_oldest=FOR_OLDEST, seed=0, detail=False):
    g = np.random.default_rng(seed)
    pick = g.integers(0, len(roster), CASES)
    step, age = start_step[pick].copy(), start_age[pick].astype(float)
    jail = np.zeros(CASES, bool); jail[g.choice(CASES, IN_JAIL, False)] = True
    urgent = jail.copy(); urgent[g.choice(np.where(~jail)[0], OTHER_URGENT, False)] = True
    # what the AI believes: it misses some real urgency and raises some false alarms
    looks_urgent = np.where(urgent, g.random(CASES) >= misread, g.random(CASES) < false_alarms)
    due = g.uniform(0, 60 / CAL, CASES)
    blocked = g.random(CASES) < blocked_rate[step]
    looks_blocked = blocked ^ (g.random(CASES) < misread)
    last, moved, first = np.full(CASES, -20.), np.zeros(CASES), np.full(CASES, np.nan)
    called = closed = 0; home = []
    old = age > 1460
    for t in range(DAYS):
        ready = due <= t
        if check_ready:                                        # clerk gets the fix list and gives these a later date
            out = np.where(ready & looks_blocked)[0]
            due[out] = t + gap[step[out]]
            blocked[out] = g.random(len(out)) < blocked_rate[step[out]]
            looks_blocked[out] = blocked[out] ^ (g.random(len(out)) < misread)
            ready[out] = False
        c = np.where(ready)[0]
        chance = works_if_ready if check_ready else works
        cost = chance * length + (1 - chance) * FAILED_SHARE * length
        if urgent_first:
            rate = np.where(looks_urgent[c], SPEED_URGENT, 1.) * chance[step[c]] / cost[step[c]]
            c = c[np.argsort(-(t - last[c] + 1) * rate, kind='stable')]
            o = c[age[c] > 1460]
            o = o[np.cumsum(cost[step[o]]) <= for_oldest * MINUTES]
            rest = c[~np.isin(c, o)]
            c = np.r_[rest[looks_urgent[rest]], o, rest[~looks_urgent[rest]]]
        else:
            by = {'date': due[c], 'age': -age[c],
                  'type': -(age[c] / 365 + 50 * (step[c] == ix['BAIL']) + 8 * (step[c] == ix['JUDGEMENT']))}[order]
            c = c[np.argsort(by, kind='stable')]
        # with the check the list is as long as the day (plus a third on standby); without it, 60 cases as today
        c = c[np.cumsum(cost[step[c]]) <= MINUTES * 1.35] if check_ready else c[:LISTED_TODAY]
        used = 0.
        called += len(c)
        for i in c:
            s = step[i]
            if used >= MINUTES:                                # not reached: everyone goes home
                due[i] = t + (1 if check_ready else 30 / CAL)
                continue
            if judge_corrects:                                 # one tap: 'not urgent' or 'urgent'
                looks_urgent[i] = urgent[i]
            if blocked[i]:
                used += LOST_ON_BLOCKED; due[i] = t + gap[s]
            elif g.random() < works_if_ready[s]:
                used += length[s]; moved[i] += 1; last[i] = t
                if np.isnan(first[i]): first[i] = t * CAL
                if next_step[s] < 0:
                    closed += 1; step[i], age[i] = ix['ADMISSION'], 0      # a new case takes its place
                    looks_urgent[i] = g.random() >= misread if urgent[i] else g.random() < false_alarms
                else:
                    step[i] = next_step[s]
                due[i] = t + gap[step[i]]
            else:
                used += FAILED_SHARE * length[s]; due[i] = t + gap[s]
            blocked[i] = g.random() < blocked_rate[step[i]]
            looks_blocked[i] = blocked[i] ^ (g.random() < misread)
        age += CAL; home.append(called - int(moved.sum()))
    wait = np.where(np.isnan(first), 365, first)
    if detail: return dict(first=[-1 if np.isnan(x) else int(x) for x in first], jail=np.where(jail)[0].tolist(), home=home)
    return dict(called=called / DAYS, moved=moved.sum() / DAYS, closed=closed, jail_wait=np.median(wait[jail]),
                urgent_wait=np.median(wait[urgent]), other_wait=np.median(wait[~urgent]),
                jail_never=np.isnan(first[jail]).mean(), old_moved=(moved[old] > 0).mean(), never=np.isnan(first).mean())


COLUMNS = ('called a day', 'moved a day', 'sent home', 'closed a year', 'jailed: days', 'urgent: days', 'others: days', 'jailed: never', '4y+ moved', 'none all year')
BOTH = dict(check_ready=True, urgent_first=True)
ROWS = [('Today: by date, 60 a day', {}),
        ('Oldest case first', dict(order='age')),
        ('Sorted by case type and age', dict(order='type')),
        ('Only better order', dict(urgent_first=True)),
        ('Only the readiness check', dict(check_ready=True)),
        ('Sunwai: both', BOTH),
        ('AI misses 30% of urgent cases', dict(BOTH, misread=.3)),
        ('... plus 5% false alarms', dict(BOTH, misread=.3, false_alarms=.05)),
        ('... plus 10% false alarms', dict(BOTH, misread=.3, false_alarms=.1)),
        ('Same 30% and 5%, judge can correct', dict(BOTH, misread=.3, false_alarms=.05, judge_corrects=True)),
        ('Same 30% and 10%, judge can correct', dict(BOTH, misread=.3, false_alarms=.1, judge_corrects=True)),
        ('50% and 20%, judge can correct', dict(BOTH, misread=.5, false_alarms=.2, judge_corrects=True))]


def averages(settings, runs=80):
    r = [one_year(seed=s, **settings) for s in range(runs)]
    return {k: float(np.mean([x[k] for x in r])) for k in r[0]}


def race(means):
    """One single run for the moving picture: the seed whose two courts are closest to the averages of all 80."""
    def miss(seed):
        return sum(abs(one_year(seed=seed, **o)[k] - m[k]) / m[k] for o, m in means for k in ("jail_wait", "other_wait", "closed"))
    seed = min(range(80), key=miss)
    return dict(seed=seed, cases=CASES, today=one_year(seed=seed, detail=True), sunwai=one_year(seed=seed, detail=True, **BOTH))


if __name__ == '__main__':
    from multiprocessing import Pool
    print(f'Real failed hearings: {real_failed}. Failed for something the file already showed: {real_known} ({real_known / real_failed:.0%})')
    print("'days' = days until the first hearing that moves the case (half of the people wait less, half wait more; 365 = none all year)\n")
    print(f"{'(averages of 80 simulated years)':38s}" + ''.join(f'{c:>15s}' for c in COLUMNS))
    with Pool(6) as pool: all_rows = list(zip([l for l, _ in ROWS], pool.map(averages, [o for _, o in ROWS])))
    for label, m in all_rows:
        v = (f"{m['called']:.0f}", f"{m['moved']:.1f}", f"{m['called'] - m['moved']:.0f}", f"{m['closed']:.0f}", f"{m['jail_wait']:.0f}",
             f"{m['urgent_wait']:.0f}", f"{m['other_wait']:.0f}", f"{m['jail_never']:.0%}", f"{m['old_moved']:.0%}", f"{m['never']:.0%}")
        print(f'{label:38s}' + ''.join(f'{x:>15s}' for x in v))
    by = dict(all_rows); out = race([({}, by['Today: by date, 60 a day']), (BOTH, by['Sunwai: both'])])
    out.update(rows=[dict(name=l, **{k: round(v, 3) for k, v in m.items()}) for l, m in all_rows], failed=real_failed, failed_known=real_known)
    os.makedirs('../results', exist_ok=True); json.dump(out, open('../results/year.json', 'w'), separators=(',', ':'))
    print(f"\nWrote ../results/year.json (the moving picture uses run {out['seed']}, the one closest to the averages)")
