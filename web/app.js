// The judge's screen. Everything shown here comes from the court's own computer. Text from case files is always escaped: a file is evidence, never code.
'use strict';
const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const MONTHS = 'January February March April May June July August September October November December'.split(' '), DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const S = { country: 'india', tab: 'demo', view: 'new', sel: null, page: null, focus: null, taps: { india: [], us: [], mine: [] }, data: {}, plans: {}, about: {}, sealed: {}, extra: {} };
const LEVEL = { right: 'Time is running out', harm: 'Someone is hurt by waiting', normal: 'No time limit has passed' };

const nice = (iso, year) => { if (!iso) return 'no date'; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${year || y < 2026 ? ' ' + y : ''}`; };
const weekday = iso => DAYS[new Date(iso + 'T00:00:00Z').getUTCDay()];
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const sides = c => `${esc(c.sides[0])} ${court().id === 'us' ? 'v.' : 'vs'} ${esc(c.sides[1])}`;
const court = () => S.data[S.country], caseOf = id => court().cases.find(c => c.id === id), num = id => esc(caseOf(id)?.number || id);
const get = async path => { const r = await fetch(path, { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(path), { status: r.status }); return r.json(); };
const post = async (path, body) => { const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.detail || 'Something went wrong'), { status: r.status }); return j; };
const planNow = () => Planner.plan(court().cases, court().rules, court().tonight, S.taps[S.country]);
const planBase = () => S.plans[S.country] ??= Planner.plan(court().cases, court().rules, court().tonight);

/* A file seen from its edge: one line for every page, as thick as the real bundle, with flags at the pages that matter. */
const TINT = { order_sheet: '#a9cdb0', docket: '#a9cdb0', police: '#eec4b8', jail: '#f1dc9e', letter: '#f3ead0', table: '#e4e1d6', scan: '#9a9c9b', cover: '#b98f52', notice: '#d9d3ee', medical: '#cfe3ee', order: '#cfe0c6' };
function flagsOf(c) {
  const main = c.why.map(w => w.fact).filter(i => i != null).concat(c.blocked.map(b => b.fact)).filter(i => i != null).map(i => c.facts[i].page);
  const f = new Map();
  for (const x of c.aside) f.set(x.page, { page: x.page, kind: 'aside' });
  for (const x of c.facts) f.set(x.page, { page: x.page, kind: 'fact' });
  for (const x of c.tricks) f.set(x.page, { page: x.page, kind: 'trick' });
  main.slice(0, 1).forEach(p => f.set(p, { page: p, kind: 'main' }));
  return [...f.values()];
}
const FLAG = { fact: '#4f7a5b', aside: '#a6b0a8', trick: '#5a3a9c' };
const levelColor = c => c.level === 'right' ? '#b3261e' : c.level === 'harm' ? '#d2691e' : c.ready ? '#4f7a5b' : '#7a8780';
function edge(c) {
  const w = Math.max(26, Math.min(124, c.pages * 3)), step = (w - 6) / c.pages, main = flagsOf(c).find(f => f.kind === 'main');
  const lines = c.kinds.map((k, i) => `<rect x="${(3 + i * step).toFixed(1)}" y="11" width="${Math.max(.9, step - .9).toFixed(1)}" height="19" fill="${TINT[k] || '#fffdf4'}"/>`).join('');
  const at = main ? 3 + (main.page - .5) * step : 0, left = at > w - 24;
  return `<svg class="edge" width="${w + 26}" height="36" viewBox="0 0 ${w + 26} 36" aria-hidden="true"><rect y="8" width="${w}" height="25" rx="2" fill="#bb9c68"/>${lines}<rect y="19" width="${w}" height="3" fill="#b3261e" opacity=".75"/>${main ? `<path d="M${at} 30V1h${left ? 25 : 25}l-5 6 5 6H${at}" fill="${levelColor(c)}"/><rect x="${at - .7}" y="1" width="1.6" height="30" fill="${levelColor(c)}"/><text x="${at + 10}" y="10.6" font-size="10" font-weight="600" fill="#fff" text-anchor="middle" font-family="Noto Sans">${main.page}</text>` : ''}</svg>`;
}
function bigEdge(c, open) {
  const W = 560, step = Math.min(30, (W - 40) / c.pages), w = step * c.pages;
  const pages = c.kinds.map((k, i) => { const on = i + 1 === open; return `<g data-page="${i + 1}"><title>Page ${i + 1}</title><rect x="${(i * step + 8).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="74" fill="transparent"/><rect x="${(i * step + 8).toFixed(1)}" y="${on ? 18 : 25}" width="${Math.max(1.6, step - (step > 8 ? 2 : 1.1)).toFixed(1)}" height="${on ? 51 : 44}" rx="1" fill="${TINT[k] || '#fffdf4'}" stroke="${on ? '#15201a' : '#8a7448'}" stroke-width="${on ? 1.8 : .5}"/></g>`; }).join('');
  const flags = flagsOf(c).sort((a, b) => (a.kind === 'main') - (b.kind === 'main')).map(f => { const x = (f.page - .5) * step + 8, col = f.kind === 'main' ? levelColor(c) : FLAG[f.kind]; return `<g data-page="${f.page}"><title>Page ${f.page}</title><rect x="${x - .9}" y="2" width="1.8" height="60" fill="${col}"/><path d="M${x} 2h${f.kind === 'main' ? 32 : 24}l-6 8 6 8H${x}z" fill="${col}"/><text x="${x + (f.kind === 'main' ? 13 : 9.5)}" y="14.4" font-size="${f.kind === 'main' ? 13 : 11.5}" font-weight="600" fill="#fff" text-anchor="middle" font-family="Noto Sans">${f.page}</text></g>`; }).join('');
  return `<svg viewBox="0 0 ${W} 74" role="img" aria-label="${c.pages} pages. Flags at ${flagsOf(c).map(f => 'page ' + f.page).join(', ') || 'no page'}"><rect x="2" y="63" width="${w + 12}" height="11" fill="#a98a57"/>${pages}${flags}</svg>`;
}

/* clock times for the day's list */
function clock(minutes) {
  const r = court().rules, [h, m] = r.day_starts.split(':').map(Number), [after, long] = r.lunch;
  const t = h * 60 + m + minutes + (minutes >= after ? long : 0);
  return `${Math.floor(t / 60) > 12 ? Math.floor(t / 60) - 12 : Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
function dayBar(items, total) {
  const r = court().rules; let at = 0, broke = null, html = '';
  for (const c of items) {
    if (broke == null && at >= r.lunch[0]) { html += '<i class="lunch"></i>'; broke = at; }
    html += `<i class="${c.wasted ? 'lost' : c.level}${S.sel === c.id ? ' on' : ''}" style="flex-grow:${c.minutes}" title="${esc(c.number)}, ${c.minutes} minutes"></i>`; at += c.minutes;
  }
  if (at < total) html += `<i class="free" style="flex-grow:${total - at}" title="${total - at} minutes free"></i>`;
  return `<div class="day"><div class="blocks">${html}</div><div class="hours"><span>${clock(0)}</span>${broke == null ? '' : `<span class="noon" style="left:${(broke / Math.max(total, at) * 100).toFixed(1)}%">Lunch</span>`}<span>${clock(r.minutes_a_day)}</span></div></div>`;
}

/* why a hearing would be wasted, in one line */
function missing(c) {
  const b = c.blocked[0]; if (!b) return '';
  const f = c.facts[b.fact];
  return b.kind === 'waits' ? `Waits for the decision in ${esc(b.number)}` : `Not ready. ${esc(gist(f.english || f.text, 96).replace(/[.।]+$/, ''))}`;
}
const gist = (t, n) => { t = t.replace(/^\d+\.\s+/, ''); return t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n)) + '…'; };
const added = c => S.taps[S.country].some(t => t.case === c.id && t.do === 'on');
const reason = c => added(c) && !c.why.length ? `The judge put it on this list. ${c.next_date ? `Its date was ${nice(c.next_date)}` : 'It had no date'}.` : c.why.length ? c.why.filter((w, i) => i === 0 || (w.level === 'right' && w.group === 1)).slice(0, 2).map(w => esc(w.short || w.say)).join(' ') : c.freed ? 'What it was waiting for has been decided.' : 'Ready, and its date was tomorrow.';

function row(c, time, right) {
  return `<button class="row ${c.level}${c.wasted ? ' lost' : ''}" data-case="${c.id}" id="r-${c.id}${c.push ? 'p' : ''}" aria-pressed="${S.sel === c.id}"><span class="t">${time}</span><span class="c"><b>${esc(c.number)}<em>${sides(c)}</em></b><span>${right ?? (c.push ? 'Short call: why has the missing paper not come? A person is in jail.' : reason(c))}</span></span>${edge(c)}<span class="m">${c.wasted ? '<span class="stamp">Wasted</span>' : c.minutes + ' min'}</span></button>`;
}

const views = {};
views.tomorrow = () => {
  const d = court(), p = planNow(), base = planBase(), old = Planner.oldWay(d.cases, p.day).map(c => ({ ...c, minutes: d.rules.hearings[c.purpose][1], wasted: !c.ready }));
  const urgent = d.cases.filter(c => c.level === 'right'), isOld = S.view === 'old', onNew = new Set(p.list.map(c => c.id)), onOld = new Set(old.map(c => c.id));
  const heard = urgent.filter(c => (isOld ? onOld : onNew).has(c.id)).length, lost = old.filter(c => c.wasted).length;
  const pressed = v => `data-view="${v}" aria-pressed="${S.view === v}"`, eyes = d.cases.filter(c => c.look.length);
  let body, at = 0;
  if (isOld) {
    body = old.map((c, i) => row(c, i + 1 + '.', c.wasted ? missing(c) : c.why.length ? reason(c) : 'Ready.')).join('') +
      `<div class="group">Not on this list at all <span>${many(urgent.length - heard, 'case')} where time is running out</span></div>` + urgent.filter(c => !onOld.has(c.id)).map(c => row({ ...c, minutes: d.rules.hearings[c.purpose][1] }, '', reason(c)).replace(/<span class="m">.*?<\/span>/, `<span class="m">${c.next_date ? nice(c.next_date).replace(/(\w{3})\w*$/, '$1') : 'no date'}</span>`)).join('');
  } else {
    const names = { right: ['Time is running out', 'a legal limit has passed, or something cannot be undone'], harm: ['Someone is hurt by waiting', 'jail, illness, age or a child'], normal: ['Their date was tomorrow', 'ready to be heard'], desk: ['In the time left over', 'only the decision is missing, so nobody has to travel'], judge: ['Added by the judge', 'after reading the file'] }, groupOf = c => added(c) && c.level === 'normal' ? 'judge' : c.desk && !c.due && c.level !== 'right' ? 'desk' : c.level;
    let last = null; const tapped = S.taps[S.country].some(t => t.do === 'place');
    body = p.list.map(c => { const k = groupOf(c), g = !tapped && k !== last ? `<div class="group">${names[k][0]} <span>${names[k][1]}</span></div>` : ''; last = k; const h = g + row(c, clock(at)); at += c.minutes; return h; }).join('');
    // a level can come back after another one (old cases share the day), so name it only once
    const seen = new Set(); body = body.replace(/<div class="group">(.*?) <span>.*?<\/div>/g, (m, n) => seen.has(n) ? '' : (seen.add(n), m));
  }
  const less = (c, why) => `<button class="row ${c.level}" data-case="${c.id}" aria-pressed="${S.sel === c.id}"><span class="c"><b>${esc(c.number)}<em>${sides(c)}</em></b><span>${why}</span></span>${edge(c)}<span class="m">${c.new_date ? 'now ' + nice(c.new_date).replace(/(\w{3})\w*$/, '$1') : ''}</span></button>`;
  const better = p.later.filter(c => c.date_why);
  return `<div class="top"><div><h1>${weekday(p.day)} ${nice(p.day)}</h1><p>${esc(d.rules.room)}, ${esc(d.rules.court)}</p></div>
    <div class="pick" role="group" aria-label="Which list"><button ${pressed('old')}>The old list</button><button ${pressed('new')}>Sunwai’s list</button></div></div>
  <div class="score four"><div><b>${isOld ? old.length : p.list.length}</b><span>${(isOld ? old : p.list).length === 1 ? 'case' : 'cases'} called tomorrow</span></div>
    <div class="${isOld && lost ? 'bad' : ''}"><b>${isOld ? lost : p.list.filter(c => !c.ready && !c.push && c.level !== 'right').length}</b><span>called for nothing, and the file already shows it</span></div>
    <div class="${heard < urgent.length ? 'bad' : ''}"><b>${heard}<small>of ${urgent.length}</small></b><span>urgent cases proved by a line are on this list</span></div>
    <button class="tile" data-act="eyes"${isOld || !eyes.length ? ' disabled' : ''}><b>${eyes.length}</b><span>${eyes.length === 1 ? 'case' : 'cases'} for your own eyes before you approve</span></button></div>
  ${dayBar(isOld ? old : p.list, d.rules.minutes_a_day)}
  <div class="desk"><section aria-label="List"><div class="ledger" id="ledger">${body}</div>
    ${isOld ? '' : `${eyesBox(eyes, onNew)}<div class="approve">${sealBox()}</div>
    ${p.off.length ? `<details class="more" ${S.extra.off ?? true ? 'open' : ''}><summary>Not called tomorrow: ${many(p.off.length, 'hearing')} that would be wasted</summary><div class="ledger">${p.off.map(c => less(c, missing(c))).join('')}</div></details>` : ''}
    ${better.length ? `<details class="more"><summary>Given a better date: ${many(better.length, 'case')}</summary><div class="ledger">${better.map(c => less(c, esc(c.date_why) + (c.next_date ? `. It was ${nice(c.next_date)}` : ''))).join('')}</div></details>` : ''}
    ${(rest => rest.length ? `<details class="more"><summary>No change: ${many(rest.length, 'case')}</summary><div class="ledger">${rest.map(c => less(c, c.ready ? 'Keeps its date' : missing(c))).join('')}</div></details>` : '')(p.later.filter(c => !c.date_why))}`}
  </section><aside class="proof${S.up ? ' up' : ''}" id="proof" aria-label="The file">${proof()}</aside></div>`;
};
/* The two AI steps disagree, or a page cannot be read: Sunwai does not guess. The judge sees the line and decides. */
const SERIOUS = new Set(['in_jail', 'no_police_report', 'cannot_undo', 'violence', 'child_waiting', 'ill_or_old']);
const disputed = c => c.aside.map((a, i) => ({ ...a, i })).filter(a => a.why === 'the line does not really say it' && SERIOUS.has(a.label));
function eyesBox(eyes, onNew) {
  if (!eyes.length) return '';
  const item = c => { const lines = disputed(c), a = lines[lines.length - 1], on = onNew.has(c.id);
    return `<article class="eyecase"><h3>${esc(c.number)} <em>${sides(c)}</em></h3>${a ? `<p>${esc(a.name)}? The two AI steps disagree about page ${a.page}:</p><p class="q">“${esc(gist(a.english || a.text, 170))}”</p>` : `<p>${esc(c.look[0])}.</p>`}
    <div class="acts2"><button class="btn" data-act="peek" data-id="${c.id}" data-i="${a ? a.i : ''}">See the page</button>${on ? '<span class="held">On tomorrow’s list</span>' : `<button class="btn" data-act="mark" data-id="${c.id}">Put on tomorrow’s list</button>`}</div></article>`; };
  // those not on the list yet come first, and before all others the cases that nothing else speaks for
  eyes = [...eyes].sort((a, b) => onNew.has(a.id) - onNew.has(b.id) || (onNew.has(a.id) ? 0 : a.why.length - b.why.length));
  return `<section class="eyesbox" id="eyes"><h2>Look at these before you approve</h2><p class="lead2">Where the AI is not sure, it does not guess. It shows you the line, and you decide.</p>${eyes.map(item).join('')}</section>`;
}
function sealBox() {
  const s = S.sealed[S.country];
  if (s) return `<div class="sealed">Approved for ${nice(s.day)}<small>Seal ${esc(s.seal.slice(0, 16))}</small></div><p>The full list and this seal are in the log. Print the list so the seal also exists on paper.</p><button class="btn" data-act="print">Print</button>`;
  return `<button class="btn main" data-act="approve">Approve this list</button><p>Nothing happens until the judge approves. The judge can change anything first.</p>`;
}

function proof() {
  const c = caseOf(S.sel); if (!c) return '<div class="head"><h2>Choose a case</h2></div>';
  const p = planNow(), here = p.list.findIndex(x => x.id === c.id), top = c.why[0], fact = c.facts[c.why.find(w => w.fact != null)?.fact] || null, look = S.focus || fact || (c.blocked[0] && c.facts[c.blocked[0].fact]) || c.facts[0], open = S.page || look?.page || 1;
  const marks = [...c.facts, ...c.aside.map(a => ({ ...a, grey: true })), ...c.tricks.filter(t => t.boxes)].filter(f => f.page === open && f.boxes && (!S.focus || S.focus.page !== open || f.line === S.focus.line || f === S.focus));
  const box = f => f.boxes.map(([x0, y0, x1, y1]) => `<mark class="${f.grey ? 'grey' : ''}${look && f.page === look.page && f.line === look.line ? ' key' : ''}" style="left:${(x0 - 3) / c.size[0] * 100}%;top:${(y0 - 1) / c.size[1] * 100}%;width:${(x1 - x0 + 6) / c.size[0] * 100}%;height:${(y1 - y0 + 2) / c.size[1] * 100}%"></mark>`).join('');
  const kind = c.kinds[open - 1], can = !S.about.live || S.about.user?.role === 'judge';
  const src = [...c.facts, ...c.aside].find(f => f.page === open), steps = [];
  if (look && look.page === open && !look.why && look.label) {
    const who = { words: 'A plain word search stopped at', both: 'The AI Reader and a word search both stopped at', reader: 'The AI Reader pointed at' }[look.by || 'reader'];
    steps.push(`${who} line ${look.line} of page ${look.page}.`, 'The AI Challenger tried to prove it wrong, and could not.');
    if (look.date) steps.push(`Plain code, not the AI, read the date ${nice(look.date, true)}${look.date_from === 'entry' ? ' of this entry' : ' from the line itself'}${look.age ? ` and the age ${look.age}` : ''}.`);
    else if (look.age) steps.push(`Plain code, not the AI, read the age ${look.age} from the line itself.`);
  }
  const doubt = look && !look.official && !look.why ? { in_jail: ' No office has confirmed it yet, so the clerk is asked to check with the jail.', ill_or_old: ' No paper proves it yet, so the clerk is asked to get one.' }[look.label] || ' Only one side says so.' : '';
  if (look && look.page === open && look.why === 'the line does not really say it') steps.push(`${look.by === 'words' ? 'A plain word search stopped at' : 'The AI Reader pointed at'} line ${look.line} of page ${look.page}.`, 'The AI Challenger doubts it. So it changes nothing until you decide.');
  const said = look && look.page === open && look.source ? `<p class="says">${look.why === 'the line does not really say it' ? `This line is from <b>${esc(look.source)}</b>.` : `<b>${esc(look.source)}</b> says so.`}${doubt}${look.english ? `<br>In English: <b>${esc(look.english)}</b> <small>Translated by the AI, only to help. The original line counts.</small>` : ''}</p>` : '';
  const item = (f, i, cls, text) => `<button class="line ${cls}" data-look="${cls || 'fact'}:${i}"><i>${text}</i>page ${f.page}<span class="q">${esc(gist(f.text, 190))}</span>${f.why ? `<small>Set aside: ${esc(f.why)}</small>` : ''}</button>`;
  const later = p.later.find(x => x.id === c.id) || p.off.find(x => x.id === c.id);
  return `<button class="shut" data-act="shut">Back to the list</button><div class="head"><span class="flagline ${c.level}">${LEVEL[c.level]}</span><h2>${sides(c)}</h2><p>${esc(c.number)}, ${esc(c.type.toLowerCase())}, filed ${nice(c.filed, true)}. Date given before: ${c.next_date ? nice(c.next_date, true) : 'none, it was forgotten'}</p></div>
  <div class="why">${top ? esc(top.say) : c.freed_by ? `It was waiting for ${esc(c.freed_by.number)}. That was decided on ${nice(c.freed_by.date, true)}, says page ${c.freed_by.page} of ${num(c.freed_by.case)}.` : added(c) ? 'The judge put this case on the list after reading the file.' : !c.ready ? missing(c) + '.' : c.look.length ? 'Nothing in this file is proved to be urgent yet. Please look at the pages named below.' : 'The AI found no time limit that has passed and nobody who is hurt by the wait.'}${top?.law ? `<small>The rule: <a href="${esc(top.link)}" target="_blank" rel="noopener noreferrer">${esc(top.law)}</a></small>` : ''}${top && !c.ready ? `<small>${missing(c)}. That does not stop this question from being heard.</small>` : ''}</div>
  <div class="strip" id="strip">${bigEdge(c, open)}</div>
  <div class="sheet" id="sheet"><figure><img src="pages/${c.id}-${open}.webp" width="${c.size[0]}" height="${c.size[1]}" alt="Page ${open} of the file ${esc(c.number)}">${marks.map(box).join('')}</figure></div>
  ${said || (kind === 'scan' ? '<p class="says"><b>This page is a scanned picture.</b> Please read it yourself.</p>' : src ? '' : `<p class="says">Page ${open} of ${c.pages}. The AI found nothing here that changes the list.</p>`)}
  ${steps.length ? `<ol class="steps">${steps.map(s => `<li>${s}</li>`).join('')}${c.look.map(l => `<li class="warn">${esc(l)}.</li>`).join('')}</ol>` : c.look.length ? `<ol class="steps">${c.look.map(l => `<li class="warn">${esc(l)}.</li>`).join('')}</ol>` : ''}
  <div class="file">${c.tricks.length ? `<h3>Trick found</h3>${c.tricks.map((t, i) => `<button class="line trick" data-look="trick:${i}"><i>${t.kind === 'hidden' ? 'Hidden text' : 'A line written to the AI'}</i>page ${t.page}<span class="q">${esc(t.text)}</span><small>It had no effect on the list. Only the judge and the registrar can see this.</small></button>`).join('')}` : ''}
  ${c.facts.length ? `<h3>What the file shows</h3>${c.facts.map((f, i) => { const o = c.overtaken.find(x => x.fact === i); return item(f, i, '', esc(f.name) + (o ? `, but ${esc(o.how)}` : '')); }).join('')}` : ''}
  ${c.aside.length ? `<h3>Checked and set aside</h3>${c.aside.map((f, i) => item(f, i, 'set', esc(f.name))).join('')}` : ''}
  ${c.notes.length ? `<h3>Also known</h3>${c.notes.map(n => `<p>${esc(n.say)} <a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">${esc(n.law)}</a></p>`).join('')}` : ''}
  ${later?.new_date ? `<p><b>${later.date_why ? 'New date' : 'Date'}: ${weekday(later.new_date)} ${nice(later.new_date)}.</b> ${esc(later.date_why || '')}</p>` : ''}</div>
  ${can ? `<div class="acts">${here >= 0 ? `<button data-do="up"${here ? '' : ' disabled'}>Move up</button><button data-do="down"${here < p.list.length - 1 ? '' : ' disabled'}>Move down</button><button data-do="off">Take off</button>${c.level !== 'normal' ? '<button data-do="not_urgent">Not urgent</button>' : ''}` : `<button data-do="on">Put on tomorrow’s list</button><button data-do="urgent">Urgent</button>`}</div>` : ''}`;
}
function toLine() {                                        // brings the marked line into view, a third of the way down
  const sheet = $('#sheet'), m = $('#sheet mark'), img = $('#sheet img'); if (!sheet) return;
  const go = () => { const mk = $('#sheet mark.key') || $('#sheet mark'); sheet.scrollTop = mk ? Math.max(0, mk.offsetTop - sheet.clientHeight * .38) : 0; };
  if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
}

/* ---------- what the judge presses ---------- */
function select(id, keep) { S.sel = id; S.page = null; S.focus = null; if (!keep) S.up = matchMedia('(max-width:1080px)').matches; draw(); }
function tap(kind) {
  const c = S.sel, list = S.taps[S.country], before = planNow(), at = before.list.findIndex(x => x.id === c);
  if (kind === 'up' || kind === 'down') list.push({ case: c, do: 'place', to: at + (kind === 'up' ? -1 : 1) });
  else { const undo = { on: 'off', off: 'on', urgent: 'not_urgent', not_urgent: 'urgent' }[kind]; S.taps[S.country] = list.filter(t => !(t.case === c && (t.do === undo || (kind === 'off' && t.do === 'place')))); S.taps[S.country].push({ case: c, do: kind }); }
  S.sealed[S.country] = null; S.last = { case: c, do: kind, before }; S.view = 'new'; draw();
}
function payBar() {
  const bar = $('#bar'), l = S.last; if (!l || S.tab !== 'tomorrow' || !S.taps[S.country].length) { bar.hidden = true; return; }
  const pay = Planner.whoPays(l.before, planNow()), others = pay.later.filter(m => m.case !== l.case), what = { up: 'moved up', down: 'moved down', on: 'is on tomorrow’s list', off: 'is off tomorrow’s list', urgent: 'is marked urgent', not_urgent: 'is marked not urgent' }[l.do];
  const wait = m => `<b>${num(m.case)} waits ${many(m.days, 'day')} longer</b>`, own = pay.later.find(m => m.case === l.case), soon = pay.sooner.find(m => m.case === l.case), gain = pay.sooner.filter(m => m.case !== l.case);
  bar.innerHTML = `<p>${num(l.case)} ${what}${own ? ` and is heard ${many(own.days, 'day')} later` : soon ? ` and is heard ${many(-soon.days, 'day')} sooner` : ''}. ${others.length ? 'Who pays: ' + others.slice(0, 3).map(wait).join(', ') + (others.length > 3 ? ` and ${others.length - 3} more` : '') + '.' : 'Nobody else waits longer.'}${gain.length ? ` ${num(gain[0].case)} is heard ${many(-gain[0].days, 'day')} sooner.` : ''}</p><button data-act="undo">Undo</button>${S.taps[S.country].length > 1 ? '<button data-act="reset">Undo everything</button>' : ''}`;
  bar.hidden = false;
}
async function approve() {
  const taps = S.taps[S.country];
  if (S.about.live) { try { S.sealed[S.country] = await post('api/approve', { country: S.country, taps }); } catch (e) { alert(e.message); return; } }
  else {                                                 // the public demo has no server, so the same sealed log is kept here, in this browser tab
    const p = planNow(), c = court(), pay = Planner.whoPays(Planner.plan(c.cases, c.rules, c.tonight), p), number = id => c.cases.find(x => x.id === id).number;
    const did = { not_urgent: 'Marked not urgent', urgent: 'Marked urgent', on: 'Put on the list', off: 'Taken off the list', place: 'Moved on the list' };
    for (const t of taps) await diaryAdd(did[t.do], { case: number(t.case), ...(t.why ? { why: t.why } : {}) });
    const e = await diaryAdd('List approved', { court: c.rules.court, day: p.day, list: p.list.map(x => x.number), minutes: p.used, waits_longer: pay.later.map(m => ({ case: number(m.case), days: m.days })) });
    S.sealed[S.country] = { day: p.day, seal: e.seal };
  }
  S.last = null; draw();
}

/* ---------- drawing ---------- */
const TABS = [['demo', 'Start here'], ['tomorrow', 'Tomorrow'], ['fix', 'Fix list'], ['cheat', 'Try to cheat'], ['real', 'Real cases'], ['year', 'One year'], ['tests', 'Tests'], ['log', 'Log'], ['files', 'All files']];
function frame() {
  const d = court(), fixes = d.cases.filter(c => !c.ready).length, u = S.about.user;
  $('#country').innerHTML = [['india', 'India'], ['us', 'United States'], ...(S.data.mine ? [['mine', 'Your files']] : [])].map(([k, n]) => `<button data-country="${k}" aria-pressed="${S.country === k}">${n}</button>`).join('');
  $('#status').innerHTML = `<b><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h10v8H3zM5 7V4.5a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>${S.about.live ? 'Runs on this computer only' : S.about.sample ? 'Demo with sample data' : 'Public demo with saved results'}</b>${u ? `<span>${esc(u.name)}</span><button data-act="out">Sign out</button>` : ''}`;
  $('#tabs').innerHTML = TABS.filter(([k]) => (k !== 'log' || !u || u.role !== 'clerk') && !(S.about.sample && (k === 'cheat' || k === 'tests'))).map(([k, n]) => `<a href="#${k}"${S.tab === k ? ' aria-current="page"' : ''}>${n}${k === 'fix' ? `<i>${fixes}</i>` : ''}</a>`).join('');
  const nav = $('#tabs'), here = $('#tabs [aria-current]'); if (here && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = here.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
  $('#foot').innerHTML = `<p>${S.about.sample ? '<b>Sample data: these answers come from our answer sheet, not from the AI. The AI results are not in this copy yet.</b> ' : ''}<b>Every case file here is made up.</b> Only the page Real cases uses real dates, without names. Sunwai suggests an order and shows its proof. The judge decides. It never suggests bail, a punishment or a winner, and no person ever gets a score. <a href="./">Opening page</a>${S.about.live ? '' : ` This public page has no server${S.about.sample ? '' : ': the files were read by the AI on a laptop beforehand'}, and nothing you put in here is sent anywhere.`}</p>`;
}
function draw(moveFocus) {
  if (!court()) return;
  const was = S.tab === 'tomorrow' ? new Map($$('#ledger .row').map(r => [r.dataset.case, r.getBoundingClientRect().top])) : null, keep = document.activeElement?.id;
  if (!S.sel || !caseOf(S.sel)) S.sel = planBase().list[0]?.id || court().cases[0].id;
  frame(); $('#main').innerHTML = (views[S.tab] || views.tomorrow)(); after[S.tab]?.();
  if (S.tab === 'tomorrow') {
    toLine(); payBar();
    if (was?.size && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (const r of $$('#ledger .row')) {        // rows glide to their new place
      const y = was.get(r.dataset.case), now = r.getBoundingClientRect().top;
      if (y == null) r.animate([{ opacity: 0, transform: 'translateX(46px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' });
      else if (Math.abs(y - now) > 2) r.animate([{ transform: `translateY(${y - now}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  } else $('#bar').hidden = true;
  if (keep && document.getElementById(keep)) document.getElementById(keep).focus({ preventScroll: true });
  if (moveFocus) { $('#main').focus({ preventScroll: true }); scrollTo(0, 0); }
}
const after = {};

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-case],[data-do],[data-view],[data-country],[data-look],[data-page],[data-act]'); if (!t) return;
  const d = t.dataset;
  if (d.country) { S.country = d.country; S.sel = null; S.page = S.focus = S.last = null; await load(d.country); draw(); }
  else if (d.view) { S.view = d.view; S.sel = d.view === 'old' ? S.sel : S.sel; draw(); }
  else if (d.do) tap(d.do);
  else if (d.look) { const [k, i] = d.look.split(':'), c = caseOf(S.sel); S.focus = { fact: c.facts, set: c.aside, trick: c.tricks }[k][i]; S.page = S.focus.page; draw(); $('#sheet')?.scrollIntoView({ block: 'nearest' }); }
  else if (d.page) { S.page = +d.page; S.focus = null; draw(); }
  else if (d.case) { if (S.tab !== 'tomorrow') { S.tab = 'tomorrow'; history.pushState(null, '', '#tomorrow'); select(d.case); scrollTo(0, 0); } else select(d.case); }
  else if (d.act === 'approve') approve();
  else if (d.act === 'print') print();
  else if (d.act === 'shut') { S.up = false; draw(); }
  else if (d.act === 'eyes') $('#eyes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (d.act === 'peek') { select(d.id); if (d.i !== '') { S.focus = caseOf(d.id).aside[+d.i]; S.page = S.focus.page; draw(); } if (!S.up) $('#proof')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  else if (d.act === 'mark') { S.sel = d.id; S.page = S.focus = null; tap('on'); }
  else if (d.act === 'undo') { S.taps[S.country].pop(); S.last = null; draw(); }
  else if (d.act === 'reset') { S.taps[S.country] = []; S.last = null; draw(); }
  else if (d.act === 'out') { await post('api/sign-out', {}); location.reload(); }
  else after.act?.(d.act, t);
});
document.addEventListener('keydown', e => {
  if (S.tab !== 'tomorrow' || !['ArrowDown', 'ArrowUp'].includes(e.key) || !document.activeElement?.classList.contains('row')) return;
  const rows = $$('#ledger .row'), i = rows.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
  if (rows[i]) { e.preventDefault(); const id = rows[i].id; select(rows[i].dataset.case, true); document.getElementById(id)?.focus(); }
});
addEventListener('hashchange', async () => { const h = location.hash.slice(1); if (TABS.some(([k]) => k === h) && h !== S.tab) { S.tab = h; await before(h); draw(true); } });

async function load(country) { S.data[country] ??= await get(`data/${country}.json`); }
async function before(tab) { if (tab === 'demo') return demoOpen(); for (const n of { cheat: ['cheats'], real: ['real', 'newyork'], year: ['year', 'bail'], tests: ['tests', 'compare', 'cheats'], log: ['diary'] }[tab] || []) if (n === 'diary' && !S.about.live) S.extra.diary ??= { entries: [], broken: null }; else if (!S.extra[n] || n === 'diary') S.extra[n] = await get(`data/${n}.json`).catch(e => ({ failed: e.status })); }
function signIn(err) {
  document.body.classList.add('door');
  $('#main').innerHTML = `<form class="sign"><h2>Sign in</h2><p>This screen is only for the judge and named court staff.</p><label>Name<input name="name" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>${err ? `<p class="err">${esc(err)}</p>` : ''}<button class="btn main">Sign in</button><p class="hint">Demo sign-in: name <b>judge</b>, password <b>gavel-demo</b>.</p></form>`;
  $('.sign').addEventListener('submit', async e => { e.preventDefault(); const f = new FormData(e.target); try { S.about.user = await post('api/sign-in', { name: f.get('name'), password: f.get('password') }); document.body.classList.remove('door'); begin(); } catch (x) { signIn(x.message); } });
  $('.sign input').focus();
}
async function begin() {
  const h = location.hash.slice(1), q = new URLSearchParams(location.search); if (TABS.some(([k]) => k === h)) S.tab = h; else if (q.get('case')) S.tab = 'tomorrow';
  if (q.get('country') === 'us') S.country = 'us';
  await load(S.country); await before(S.tab); if (q.get('case')) S.sel = q.get('case'); draw();
}
(async () => {
  try { S.about = await get('data/about.json'); if (S.about.live && !S.about.user) return signIn(); await begin(); }
  catch (e) { $('#main').innerHTML = `<div class="loading"><p>${e.status === 404 ? 'The AI has not read the files on this computer yet. Run <b>python3 engine/night.py</b>, then open this page again.' : 'The files could not be opened. Check that the Sunwai server is running, then try again.'}</p><p><a class="btn" href="court.html">Try again</a> <a class="btn" href="./">Opening page</a></p></div>`; }
})();
