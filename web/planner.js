// The same planner as engine/planner.py, so the judge can move cases without waiting for the server.
// tests/test_planner_twins.py checks that both always give the same list.
const Planner = (() => {
  const DAY = 864e5, ms = d => Date.parse(d + 'T00:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
  const days = (a, b) => Math.round((ms(b) - ms(a)) / DAY), weekend = t => [0, 6].includes(new Date(t).getUTCDay());
  function courtDay(r, day, step = 1) {
    let t = ms(day);
    while (step) { t += DAY; if (!weekend(t) && !r.closed.includes(iso(t))) step--; }
    return iso(t);
  }
  function urgency(c, day, r) {
    const waited = days(c.filed, day);
    return c.level === 'right' ? [0, c.why[0].group, c.why[0].order, -waited, c.id] : [1, -waited * (c.level === 'harm' ? r.harm_speed : 1), 0, 0, c.id];
  }
  const compare = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; };

  function plan(cases, r, tonight, taps = []) {
    const day = courtDay(r, tonight), tap = {}, waiting = {}, t = id => tap[id] || {}, has = (id, k) => k in t(id);
    for (const x of taps) (tap[x.case] ??= {})[x.do] = x.to ?? 0;
    for (const c of cases) if (c.waits) (waiting[c.waits] ??= []).push(c.id);
    let todo = [], off = [], later = [];
    for (const original of cases) {
      const c = { ...original };
      if (has(c.id, 'not_urgent')) Object.assign(c, { level: 'normal', why: [] });
      if (has(c.id, 'urgent')) Object.assign(c, { level: 'right', why: [{ level: 'right', group: 0, order: -99999, say: 'The judge marked this case as urgent.' }, ...c.why] });
      const first = c.why.find(w => w.minutes);
      c.minutes = first ? first.minutes : r.hearings[c.purpose][1];
      c.hearing = first ? first.hearing : r.hearings[c.purpose][0];
      c.frees = waiting[c.number.split(' ').pop()] || []; c.due = c.next_date === day;
      c.old = days(c.filed, day) > r.old_case_years * 365.25;
      if (has(c.id, 'off')) later.push(c);
      else if (c.level === 'right' || has(c.id, 'on')) todo.push(c);
      else if (!c.ready) {
        (c.due ? off : later).push(c);
        if (c.jail) todo.push({ ...c, minutes: r.push_minutes, hearing: 'Short call: why has it not come?', push: true });
      } else if (c.due) todo.push(c);
      else later.push(c);
    }
    const byUrgency = (a, b) => compare(urgency(a, day, r), urgency(b, day, r)), must = c => !c.push && (c.level === 'right' || has(c.id, 'on'));
    todo.sort(byUrgency);
    const first = todo.filter(must), harm = [], kept = [], normal = [];
    let oldUsed = 0;
    for (const c of todo.filter(c => !must(c))) {
      if (c.old && !c.push && oldUsed + c.minutes <= r.old_case_share * r.minutes_a_day) { kept.push(c); oldUsed += c.minutes; }
      else (c.level === 'harm' ? harm : normal).push(c);
    }
    const list = []; let used = 0;
    for (const c of [...first, ...harm, ...kept, ...normal]) {
      if (used + c.minutes <= r.minutes_a_day) { list.push(c); used += c.minutes; }
      else if (!c.push) later.push({ ...c, no_room: true });
    }
    for (const c of later.filter(c => c.ready && c.desk && !has(c.id, 'off')).sort(byUrgency))
      if (used + c.minutes <= r.minutes_a_day) { list.push(c); used += c.minutes; later.splice(later.indexOf(c), 1); }
    for (const x of taps) if (x.do === 'place') {
      const i = list.findIndex(c => c.id === x.case);
      if (i >= 0) { const [c] = list.splice(i, 1); list.splice(Math.max(0, Math.min(x.to, list.length)), 0, c); }
    }
    const dates = {}, room = {};
    for (const c of list) if (!c.push) dates[c.id] = day;
    const book = (c, notice) => {
      let d = courtDay(r, tonight, notice + 1);
      while ((room[d] || 0) + c.minutes > r.free_minutes_on_later_days) d = courtDay(r, d);
      room[d] = (room[d] || 0) + c.minutes;
      return d;
    };
    later.sort(byUrgency);
    for (const c of later) {
      const n = c.next_date, notice = r.notice_days[c.level === 'normal' ? 'normal' : 'harm'], taken = has(c.id, 'off');
      let d, why = null;
      if (c.no_room || taken) { d = book(c, c.due || taken ? 1 : notice); why = taken ? 'Taken off by the judge' : 'No room tomorrow'; }
      else if (!c.ready) { d = n || book(c, 15); why = n ? null : 'Had no next date'; }
      else if (c.level === 'harm' && (!n || days(day, n) > 7)) { d = book(c, notice); why = 'Someone is hurt by waiting' + (n ? '' : ', and there was no next date'); }
      else if (c.frees.length > 1 && (!n || days(day, n) > 14)) { d = book(c, notice); why = `One answer here frees ${c.frees.length} other cases`; }
      else if (c.freed) { d = book(c, notice); why = 'What it was waiting for has been decided'; }
      else if (!n) { d = book(c, notice); why = 'Had no next date'; }
      else d = n;
      dates[c.id] = c.new_date = d; c.date_why = why;
    }
    for (const c of off) {
      let at = ms(day) + r.hearings[c.purpose][2] * DAY;
      while (weekend(at) || r.closed.includes(iso(at))) at += DAY;
      dates[c.id] = c.new_date = iso(at);
    }
    return { day, list, off: off.sort(byUrgency), later, used, dates };
  }

  function whoPays(before, after) {
    const moved = Object.entries(before.dates).filter(([i, d]) => (after.dates[i] ?? d) !== d).map(([i, d]) => ({ case: i, days: days(d, after.dates[i]), was: d, now: after.dates[i] }));
    const by = s => (a, b) => s * (a.days - b.days) || (a.case < b.case ? -1 : 1);
    return { later: moved.filter(m => m.days > 0).sort(by(-1)), sooner: moved.filter(m => m.days < 0).sort(by(1)) };
  }
  const oldWay = (cases, day) => cases.filter(c => c.next_date === day).sort((a, b) => compare([a.filed, a.id], [b.filed, b.id]));
  return { plan, whoPays, oldWay, courtDay, days };
})();
if (typeof module !== 'undefined') module.exports = Planner;
