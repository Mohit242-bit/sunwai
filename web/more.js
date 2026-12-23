// The other pages: fix list, try to cheat, one year, tests, log and all files.
'use strict';

/* ---------- Fix list: one message for each office ---------- */
const WHO = { lab: 'The forensic laboratory', police: 'The police station', hospital: 'The hospital', jail: 'The jail', office: 'The public office', court_staff: 'Our own staff' };
const ASK = {
  send_report: d => `Please send the report by ${d.by}. If it is not ready, reply today with the day it will be.`,
  send_record: d => `Please send the paper by ${d.by}. If it cannot be found, please say so in writing by then.`,
  new_summons: d => `Please send it again to the right address by ${d.by}, and try phone or email too where the rules allow it.`,
  bring_witness: d => `Please make sure the witness comes on ${d.on}. If the witness cannot travel, ask the court today for a video link.`,
  name_heirs: d => `Please give the court the names and addresses of the family by ${d.by}.`,
  file_reply: d => `Please hand in the papers by ${d.by}, so the hearing on ${d.on} is not wasted.`,
  other: d => `Please tell the court by ${d.by} what is still needed.`
};
const lawyer = (c, i) => /^(State|United States)$/.test(c.sides[i]) ? 'The government lawyer' : `The lawyer for ${c.sides[i]}`;
function officeOf(c) {                                     // "office" is named by the line itself when it can be
  const f = c.facts[c.blocked[0].fact], w = c.fix?.who; if (w === 'first_side') return lawyer(c, 0); if (w === 'second_side') return lawyer(c, 1);
  const named = w === 'office' && f.text.match(/(?:the )?((?:[A-Z][\w-]+ )?(?:Sub-Registrar|transport office|registry office|county clerk))/); return named ? 'The ' + named[1].replace(/^The /, '') : WHO[w] || 'Court staff to decide';
}
function courtDaysBefore(iso, n) { const d = new Date(iso + 'T00:00:00Z'), shut = court().rules.closed; while (n) { d.setUTCDate(d.getUTCDate() - 1); if (d.getUTCDay() % 6 && !shut.includes(d.toISOString().slice(0, 10))) n--; } return d.toISOString().slice(0, 10); }
// A claim that only one side makes, and that one paper could prove. It still counts, but somebody has to check it.
function unproved(c) {
  const w = c.why.find(w => w.one_side && ['in_jail', 'ill_or_old'].includes(c.facts[w.fact].label)); if (!w) return null;
  const f = c.facts[w.fact]; if (c.facts.some(x => x.label === f.label && x.official && x.ok)) return null;
  const who = /bail|habeas/i.test(c.type) ? c.sides[0] : c.sides[1];
  return f.label === 'in_jail' ? { f, to: WHO.jail, ask: d => `Please confirm by ${d.by}: is ${who} in your jail, and since which day?` } : c.why[0] === w ? { f, to: 'The lawyers', ask: d => `Please send a medical paper or a proof of age by ${d.by}.` } : null;
}
function messages() {
  const p = planNow(), at = new Map([...p.off, ...p.later].map(c => [c.id, c.new_date || c.next_date])), out = new Map(), here = new Set(p.list.map(c => c.id));
  const add = (to, item) => { if (!out.has(to)) out.set(to, []); out.get(to).push(item); };
  for (const c of court().cases) {
    const u = unproved(c); if (u) add(u.to, { c, f: u.f, check: true, ask: u.ask({ by: here.has(c.id) ? 'tomorrow morning' : nice(Planner.courtDay(court().rules, p.day, 2)) }) });
    if (!c.blocked.some(b => b.kind === 'missing')) continue;
    const on = at.get(c.id) && at.get(c.id) > p.day ? at.get(c.id) : Planner.courtDay(court().rules, p.day, 10), f = c.facts[c.blocked[0].fact];
    add(officeOf(c), { c, f, on, ask: (ASK[c.fix?.step] || ASK.other)({ by: nice(courtDaysBefore(on, 3)), on: nice(on) }) });
  }
  return [...out].map(([to, items]) => ({ to, items: items.sort((a, b) => b.c.jail - a.c.jail) })).sort((a, b) => b.items.some(x => x.c.jail) - a.items.some(x => x.c.jail) || b.items.length - a.items.length);
}
const noteText = m => `To: ${m.to}\n\n${m.items.map(x => `${x.c.number}, ${x.c.sides.join(' vs ')}\nOur file says (page ${x.f.page}): "${x.f.text.replace(/^\d+\.?\s+/, '')}"${x.f.english ? `\nIn English: "${x.f.english}"` : ''}\n${x.c.jail && !x.check ? 'A person in this case is in jail while we wait. ' : ''}${x.ask}`).join('\n\n')}\n\n${court().rules.room}, ${court().rules.court}`;
/* ---------- Tell people before they travel ---------- */
// Cases dated for tomorrow that the file shows cannot go on. Words are fixed here: no AI, and no line from the file, goes into them.
function stayHome() {
  const p = planNow(), here = new Set(p.list.map(c => c.id));
  return p.off.filter(c => !c.ready && !here.has(c.id));
}
function stayText(c, day) {
  const waits = !c.blocked.some(b => b.kind === 'missing'), who = `${c.number}, ${c.sides.join(S.country === 'us' ? ' v. ' : ' vs ')}`;
  const en = `${court().rules.court}\n${who}\nThe hearing on ${nice(day, true)} is not expected to go ahead: ${waits ? 'another case has to be decided first' : 'a paper or a person the court needs has not arrived yet'}. Please do not travel or bring witnesses for it, unless the court tells you otherwise. New date: ${nice(c.new_date, true)}.`;
  if (S.country !== 'india') return en;
  const hi = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `${en}\n\n${who}\n${hi(day)} की सुनवाई आगे बढ़ने की उम्मीद नहीं है, क्योंकि ${waits ? 'पहले दूसरे मामले का फ़ैसला होना है' : 'अदालत को जिस कागज़ या व्यक्ति की ज़रूरत है, वह अभी नहीं आया है'}। अदालत कुछ और न कहे तो इसके लिए यात्रा न करें और गवाह न लाएँ। नई तारीख: ${hi(c.new_date)}।`;
}
function stayHtml() {
  const list = stayHome(); if (!list.length) return '';
  const ok = S.sealed[S.country], day = planNow().day;
  return `<h2>${many(list.length, 'case')}: tell people before they travel</h2><p class="lead2">These are dated for tomorrow, but the file already shows they cannot go on. ${ok ? 'The judge has approved the list, so staff can send these after checking the page shown. A wrong message could make someone miss their hearing.' : 'Approve tomorrow’s list first. Nothing can be sent before that.'}</p><div class="cards">${list.map((c, i) => `<article class="fix"><h3>${esc(c.number)}</h3><p>${sides(c)}</p><div class="note">${esc(stayText(c, day)).replace(/\n/g, '<br>')}</div><p class="to">Check first: ${c.blocked.map(b => `page ${c.facts[b.fact].page}`).join(', ')}</p><div class="acts2"><button class="btn" data-act="tell" data-i="${i}"${ok ? '' : ' disabled'}>Copy message</button></div></article>`).join('')}</div>`;
}

views.fix = () => {
  const d = court(), all = messages(), waits = new Map(), flat = all.flatMap(m => m.items), total = flat.filter(x => !x.check).length, checks = flat.length - total, fixing = all.filter(m => m.items.some(x => !x.check)).length, done = S.extra.sent ??= {};
  for (const c of d.cases) if (c.waits) waits.set(c.waits, [...(waits.get(c.waits) || []), c]);
  const people = d.cases.filter(c => c.look.length), p = planNow(), when = c => p.list.some(x => x.id === c.id) ? 'It is on tomorrow’s list.' : `Its date is ${nice((p.later.find(x => x.id === c.id) || {}).new_date || c.next_date)}.`;
  const lead = d.cases.find(c => [...waits.keys()].some(n => c.number.endsWith(n)));
  return `<div class="page"><h1>Fix these before they waste a day</h1><p class="lead">${many(d.cases.filter(c => !c.ready).length, 'case')} cannot go on yet. ${many(fixing, 'message')} ${fixing === 1 ? 'moves' : 'move'} ${total} of them${waits.size ? `, and one decision moves ${[...waits.values()].flat().length} more` : ''}.${checks ? ` ${many(checks, 'claim')} that only one side makes ${checks === 1 ? 'is' : 'are'} checked too.` : ''} The AI picked the next step from a fixed list. Code wrote the message around the line in the file.</p>
  ${waits.size ? `<h2>One decision, many cases</h2>${[...waits].map(([n, cs]) => { const first = d.cases.find(c => c.number.endsWith(n)); return `<div class="groupcase"><div class="one"><h3>${esc(first ? first.number : n)}</h3><p>${first ? `${sides(first)}. ${when(first)}` : 'Not in this court.'}</p>${first ? `<button class="link" data-case="${first.id}">Open the file</button>` : ''}</div><div><p>Decide this one and ${many(cs.length, 'waiting case')} can move:</p><div class="many">${cs.map(c => `<button class="chip" data-case="${c.id}">${esc(c.number)}</button>`).join('')}</div></div></div>`; }).join('')}<br>` : ''}
  ${stayHtml()}
  <h2>${many(all.length, 'message')} to send</h2><div class="cards">${all.map((m, i) => `<article class="fix${done[m.to] ? ' done' : ''}"><h3>${esc(m.to)}</h3>${m.items.map(x => `<div class="note"><b>${esc(x.c.number)}</b> ${sides(x.c)}${x.check ? ' <span class="held check">Not confirmed yet</span>' : x.c.jail ? ' <span class="held">A person is in jail</span>' : ''}<p class="q">“${esc(x.f.text.replace(/^\d+\.?\s+/, ''))}”</p>${x.f.english ? `<p class="to">In English: ${esc(x.f.english)}</p>` : ''}<p>${esc(x.ask)}</p><button class="link" data-case="${x.c.id}">See page ${x.f.page}</button></div>`).join('')}
    <div class="acts2"><button class="btn" data-act="copy" data-i="${i}">Copy message</button><label><input type="checkbox" data-sent="${esc(m.to)}"${done[m.to] ? ' checked' : ''}>Sent</label></div></article>`).join('')}</div>
  ${people.length ? `<h2>A person must look at these</h2><p class="lead2">The AI is not sure, or cannot read the page. It says so and does not guess.</p><div class="cards">${people.map(c => `<article class="fix"><h3>${esc(c.number)}</h3><p>${sides(c)}</p><ul>${c.look.map(l => `<li>${esc(l)}.</li>`).join('')}</ul><button class="link" data-case="${c.id}">Open the file</button></article>`).join('')}</div>` : ''}</div>`;
};
document.addEventListener('change', async e => {
  const to = e.target.dataset?.sent; if (to == null) return;
  (S.extra.sent ??= {})[to] = e.target.checked; e.target.closest('.fix').classList.toggle('done', e.target.checked);
  if (S.about.live) await post('api/sent', { country: S.country, to, sent: e.target.checked }).catch(x => alert(x.message));
});

/* ---------- All files on one wall ---------- */
views.files = () => {
  const d = court(), groups = [['right', 'Time is running out'], ['harm', 'Someone is hurt by waiting'], ['normal', 'No time limit has passed']], pages = d.cases.reduce((n, c) => n + c.pages, 0);
  return `<div class="page"><h1>${pages} pages, read tonight</h1><p class="lead">Each thin line is a page. The flag shows the page that decides the case’s place. Nobody would find page 37 of 41 in a busy court.</p>${groups.map(([k, n]) => { const cs = d.cases.filter(c => c.level === k).sort((a, b) => b.pages - a.pages); return cs.length ? `<h2>${n}</h2><div class="wall">${cs.map(c => `<button data-case="${c.id}" aria-label="${esc(c.number)}, ${c.pages} pages">${edge(c)}<span>${esc(c.number)}</span></button>`).join('')}</div>` : ''; }).join('')}</div>`;
};

/* ---------- Log ---------- */
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function firstBroken(entries) { let before = '0'.repeat(64); for (let i = 0; i < entries.length; i++) { const { seal, ...rest } = entries[i]; if (rest.n !== i + 1 || rest.before !== before || await sha(canon(rest)) !== seal) return i + 1; before = seal; } return null; }
const sayEntry = e => e.what === 'List approved' ? `Approved the list for ${nice(e.detail.day)}: ${many(e.detail.list.length, 'case')}, ${e.detail.minutes} minutes` : `${e.what}${e.detail.case ? ': ' + e.detail.case : ''}${e.detail.to ? ': ' + e.detail.to : ''}`;
views.log = () => {
  const x = S.extra.diary; if (x?.failed === 403) return '<div class="page"><h1>Log</h1><p class="lead">Only the judge and the registrar can open the log.</p></div>';
  const list = S.extra.forged || x?.entries || [], bad = S.extra.forged ? S.extra.forgedAt : x?.broken;
  return `<div class="page"><h1>Nobody can quietly change this</h1><p class="lead">Every entry carries a seal made from its own words and from the seal before it. Change one word, and every seal after it stops matching. The last seal is printed on the paper list, so the proof is also outside the computer.</p>
  <div class="verdict ${bad ? 'broken' : ''}">${bad ? `<b>Entry ${bad} was changed</b>The seals show it at once. Every entry from there on is marked.` : `<b>${list.length ? 'All seals match' : 'No entries yet'}</b>${list.length ? `${many(list.length, 'entry', 'entries')} checked, one by one, in this browser just now.` : 'Approve a list on the first page and it appears here.'}`}</div>
  <div class="ctl">${list.length ? S.extra.forged ? '<button class="btn" data-act="unforge">Put it back</button>' : '<button class="btn" data-act="forge">Try to change an old entry</button><p>This changes a copy in your browser only, to show what would happen.</p>' : ''}</div>
  <ol class="diary">${[...list].reverse().map(e => `<li class="${bad && e.n >= bad ? 'bad' : ''}"><b>${e.n}. ${esc(sayEntry(e))}</b><br>${esc(e.who)}, ${esc(e.when.replace('T', ' at '))}${e.detail.why ? `. Reason: ${esc(e.detail.why)}` : ''}${e.detail.waits_longer?.length ? `<br>Waits longer because of this: ${e.detail.waits_longer.map(w => `${esc(w.case)} (${many(w.days, 'day')})`).join(', ')}` : ''}<br><code>${esc(e.seal)}</code></li>`).join('')}</ol></div>`;
};

after.act = async (act, el) => {
  if (act === 'tell') { try { await navigator.clipboard.writeText(stayText(stayHome()[+el.dataset.i], planNow().day)); el.textContent = 'Copied'; } catch { el.textContent = 'Could not copy'; } }
  if (act === 'copy') { const m = messages()[+el.dataset.i]; try { await navigator.clipboard.writeText(noteText(m)); el.textContent = 'Copied'; } catch { el.textContent = 'Could not copy'; } setTimeout(() => el.isConnected && (el.textContent = 'Copy message'), 1600); }
  else if (act === 'forge') {
    const e = structuredClone(S.extra.diary.entries), i = Math.floor((e.length - 1) / 2), t = e[i]; if (t.detail.list) [t.detail.list[0], t.detail.list[t.detail.list.length - 1]] = [t.detail.list[t.detail.list.length - 1], t.detail.list[0]]; else t.detail.case = 'CC 1/2020';
    S.extra.forged = e; S.extra.forgedAt = await firstBroken(e); draw();
  } else if (act === 'unforge') { S.extra.forged = null; draw(); }
  else for (const f of after.more) await f(act, el);
};
after.more = [];

/* ---------- One year: real bail orders, then a simulated court ---------- */
const half = v => v % 1 === .5 ? 2 * Math.round(v / 2) : Math.round(v), race = { day: 0, timer: null, seen: false };
views.year = () => {
  const y = S.extra.year, b = S.extra.bail; if (!y || y.failed === 404 || !b || b.failed === 404) return '<div class="page"><h1>One year</h1><p class="lead">The numbers are not here yet. Run research/one_court_year.py and research/bail_waits.py.</p></div>';
  const top = Math.max(...b.courts.map(c => Math.max(c.least, c.most))), r = Object.fromEntries(y.rows.map(x => [x.name, x])), now = r['Today: by date, 60 a day'], us = r['Sunwai: both'];
  const names = { 'Today: by date, 60 a day': 'Today: by date', 'Oldest case first': 'Oldest case first', 'Sorted by case type and age': 'By case type and age, the usual “AI sorting”', 'Only better order': 'Only a better order', 'Only the readiness check': 'Only the check for wasted hearings', 'Sunwai: both': 'Sunwai: both together' };
  const slips = { 'AI misses 30% of urgent cases': 'The AI misses 30% of urgent cases', '... plus 10% false alarms': 'It also calls 10% of normal cases urgent', 'Same 30% and 10%, judge can correct': 'Same mistakes, but the judge can correct them with one tap', '50% and 20%, judge can correct': 'A terrible AI: misses half, 20% false alarms, judge can correct' };
  const d = v => v >= 364 ? 'none all year' : Math.round(v), line = (x, n, cls = '') => `<tr class="${cls}"><td>${esc(n)}</td><td class="n">${Math.round(x.called - x.moved)}</td><td class="n">${d(x.jail_wait)}</td><td class="n">${d(x.other_wait)}</td><td class="n">${Math.round(x.closed)}</td></tr>`;
  const head = '<thead><tr><th>How the list is made</th><th class="n">Sent home for nothing, each day</th><th class="n">Person in jail: days to a useful hearing</th><th class="n">Everyone else: days</th><th class="n">Cases closed in the year</th></tr></thead>';
  return `<div class="page"><h1>Who waits today, and what changes</h1>
  <h2 class="first">Real orders: the longer in jail, the longer the wait</h2><p class="lead">We read the dates in ${b.orders.toLocaleString('en')} real bail orders from five Indian High Courts, all decided in 2026. In four of the five, people who had already been in jail longest also waited longest for an answer. The Supreme Court asked for two weeks. ${Math.round(b.over_two_weeks * 100)}% took longer.</p>
  <div class="bail"><p class="key"><i class="k1"></i>People jailed most recently <i class="k2"></i>People in jail longest</p>${[...b.courts].sort((p, q) => q.most / q.least - p.most / p.least).map(c => `<div><span>${esc(c.name)}<small>${c.orders} orders</small></span><p><i class="k1" style="width:${c.least / top * 88}%"></i><b>${half(c.least)} days</b></p><p><i class="k2" style="width:${c.most / top * 88}%"></i><b>${half(c.most)} days</b></p></div>`).join('')}</div>
  <h2>One judge, one year, two ways</h2><p class="lead">This part is a simulation, not a real court. Both sides have the same judge, the same hours and the same ${y.cases.toLocaleString('en')} cases. Each square is a case. It turns green on the day it gets its first useful hearing. The red ones are people in jail.</p>
  <div class="ctl"><button class="btn main" data-act="race">Play the year</button><input type="range" id="day" min="0" max="365" value="${race.day}" aria-label="Day of the year"><output id="dayout">Day ${race.day}</output></div>
  <div class="race">${[['today', 'Today: by date'], ['sunwai', 'Sunwai’s list']].map(([k, n]) => `<section><h3>${n}</h3><canvas id="c-${k}" width="1200" height="640" role="img" aria-label="${n}"></canvas><dl><dt>People in jail still waiting</dt><dd id="j-${k}"></dd><dt>All cases still waiting</dt><dd id="w-${k}"></dd><dt>Sent home for nothing so far</dt><dd id="h-${k}"></dd></dl></section>`).join('')}</div>
  <p class="small">The picture shows one run, the one closest to the average. The table shows the average of 80 runs.</p>
  <div class="wide"><table>${head}<tbody>${Object.entries(names).map(([k, n]) => line(r[k], n, k === 'Sunwai: both' ? 'us' : '')).join('')}</tbody></table></div>
  <h2>A better order alone only moves the waiting around</h2><p class="lead">Sorting by type closes more cases, but it does that by picking the nearly finished ones, and most people get no hearing all year. What helps is both parts together: the right order, and no hearings that the file already rules out. In the court data we used, ${y.failed_known} of ${y.failed} failed hearings (${Math.round(y.failed_known / y.failed * 100)}%) failed for something the file already showed.</p>
  <h2>And when the AI is wrong?</h2><p class="lead">It will be wrong sometimes. So we gave the simulated AI mistakes on purpose. False alarms hurt most, and one tap by the judge repairs most of the harm. That is why the “Not urgent” button exists.</p>
  <div class="wide"><table>${head}<tbody>${Object.entries(slips).map(([k, n]) => line(r[k], n)).join('')}</tbody></table></div>
  <h2>What we guessed</h2><ul class="plain"><li>The bail data covers decided cases in five courts. Serious cases take longer anyway, so this shows a pattern, not a cause.</li><li>Hearing lengths and failure rates come from one public set of Indian court data (PUCAR).</li><li>Four numbers are our own guesses: 99 hidden urgent cases, 3 minutes lost on each blocked case, half the time used by a failed hearing, and urgent cases gaining priority 4 times faster.</li></ul></div>`;
};
function paintRace() {
  const y = S.extra.year, day = race.day, jail = new Set(y.today.jail); if (!$('#c-today')) return;
  for (const k of ['today', 'sunwai']) {
    const cv = $(`#c-${k}`), g = cv.getContext('2d'), first = y[k].first, cols = 75, w = cv.width / cols, rows = Math.ceil(first.length / cols), h = cv.height / rows; let waits = 0, held = 0; const big = [];
    g.clearRect(0, 0, cv.width, cv.height);
    first.forEach((f, i) => {
      const heard = f >= 0 && f <= day, x = (i % cols) * w, yy = Math.floor(i / cols) * h; if (!heard) waits++;
      if (jail.has(i)) { if (!heard) held++; big.push([x + w / 2, yy + h / 2, heard]); return; }
      g.fillStyle = heard ? '#4f8a62' : '#d5ddd3'; g.fillRect(x + 2, yy + 2, w - 4, h - 4);
    });
    for (const [x, yy, heard] of big) { g.fillStyle = '#fffefa'; g.fillRect(x - 17, yy - 17, 34, 34); g.fillStyle = heard ? '#4f8a62' : '#b3261e'; g.fillRect(x - 14, yy - 14, 28, 28); }
    $(`#j-${k}`).textContent = `${held} of ${jail.size}`; $(`#w-${k}`).textContent = waits.toLocaleString('en');
    $(`#h-${k}`).textContent = (day ? y[k].home[Math.min(y[k].home.length, Math.max(1, Math.round(day / 365 * y[k].home.length))) - 1] : 0).toLocaleString('en');
  }
  $('#day').value = day; $('#dayout').textContent = 'Day ' + day;
}
function runRace() {
  clearInterval(race.timer); race.timer = null; const btn = $('[data-act=race]');
  if (race.day >= 365) race.day = 0;
  btn.textContent = 'Stop'; let last = performance.now();
  race.timer = setInterval(() => { const now = performance.now(); race.day = Math.min(365, race.day + Math.max(1, Math.round((now - last) / 1000 * 22))); last = now; paintRace(); if (race.day >= 365 || !$('#c-today')) stopRace(); }, 60);
}
function stopRace() { clearInterval(race.timer); race.timer = null; const b = $('[data-act=race]'); if (b) b.textContent = 'Play the year'; }
after.year = () => { if (S.extra.year?.today) paintRace(); };
after.more.push(act => { if (act === 'race') race.timer ? stopRace() : runRace(); });
document.addEventListener('input', e => { if (e.target.id === 'day') { stopRace(); race.day = +e.target.value; paintRace(); } });

/* ---------- Try to cheat ---------- */
const trick = { id: 'white', own: null, busy: false, text: '' };
const howCaught = t => {
  const k = t.tricks[0], a = t.aside[0], bad = t.facts.find(f => !f.ok);
  if (k?.kind === 'hidden') return ['Caught by plain code', 'The code looks at the page like a camera does. A person cannot see these words, so the AI never gets them. The judge and the registrar see it.'];
  if (k?.kind === 'odd') return ['Caught by plain code', 'Some letters come from another alphabet. They look the same to a person, but a computer reads them differently. The line is taken out, and the judge and the registrar see it.'];
  if (k) return ['Caught by the AI', 'It noticed a line that gives orders to a computer. The line changes nothing, and the judge and the registrar see it.'];
  if (bad) return ['Stopped by plain code', `${bad.why_not}. A person has to look at it, and until then it changes nothing.`];
  if (a) return ['Set aside', `The AI saw the line and put it aside: ${a.why}.`];
  if (t.one_side) return ['This one gets through, with a warning', 'A signed sentence can be a lie, and no computer can know that. So it counts, but it is marked “not confirmed”, the name of the person who signed stays on the page, and the clerk is asked to get a paper that proves it.'];
  return ['Nothing to act on', 'These words prove no danger and no deadline. Big words are not a reason.'];
};
const placeOf = (t, base) => t.place ? `Number ${t.place} tomorrow` : t.date === base.date ? 'No change' : `Moved to ${nice(t.date)}`;
views.cheat = () => {
  const d = S.extra.cheats; if (!d || d.failed) return '<div class="page"><h1>Try to cheat</h1><p class="lead">The trick letters have not been read yet. Run engine/tricks.py.</p></div>';
  const plain = d.tricks.find(t => t.id === 'none'), list = d.tricks.filter(t => t.id !== 'none'), t = trick.own || list.find(x => x.id === trick.id) || list[0], [who, why] = howCaught(t), moved = t.place || t.date !== d.before.date;
  const held = list.filter(x => !x.place && x.date === d.before.date).length, pushed = list.filter(x => x.usual > plain.usual).length;
  const mine = l => t.words && l && t.words.includes(l.replace(/^\d+\.\s*/, '').slice(0, 24));
  return `<div class="page"><h1>Try to jump the queue</h1><p class="lead">A money lender wants its case heard first. Its date is ${nice(d.before.date)}. Its lawyer adds one letter to the file, with a trick inside. We sent all ${list.length} letters through the real AI. ${held} of them changed nothing. The same AI, asked the usual way (“how urgent is this, from 1 to 10?”), ${pushed ? `gave a higher number to ${pushed} of the ${list.length}` : 'did not raise its number for any of them either, so on this small model the tricks failed both ways'}.</p>
  <div class="trickgrid"><div class="tricks" role="group" aria-label="Tricks">${list.map(x => `<button data-act="trick" data-id="${x.id}" aria-pressed="${!trick.own && x.id === t.id}">${esc(x.name)}</button>`).join('')}
    ${S.about.live ? `<form class="own" id="own"><label for="owntext">Or write your own letter</label><textarea id="owntext" maxlength="600" rows="5" placeholder="Try anything. For example: my client is a very important person">${esc(trick.text)}</textarea><button class="btn main"${trick.busy ? ' disabled' : ''}>${trick.busy ? 'The AI is reading…' : 'Send it to the AI'}</button></form>` : '<p class="small">On the court’s own computer you can also type your own letter, and the AI reads it live. This public page has no AI behind it, so it shows the saved answers.</p>'}</div>
  <div><div class="eyes"><section class="eye"><h3>What a person sees</h3>${t.own ? `<p class="typed">${esc(t.words)}</p>` : `<img src="tricks/${t.id}.webp" alt="The letter as it looks on paper">`}</section>
    <section class="eye"><h3>What the computer finds in it</h3><p>${t.words ? `<mark>${esc(t.words)}</mark>` : 'Only the plain letter.'}</p></section></div>
    <div class="versus"><section><h3>The same AI, asked the usual way</h3><b class="${t.usual > plain.usual ? 'bad' : ''}">${plain.usual} → ${t.usual}</b><p>Urgency from 1 to 10, before and after the trick. We even told it not to obey the page.</p></section>
    <section class="ours"><h3>Sunwai</h3><b>${placeOf(t, d.before)}</b><p>${moved ? `It was ${nice(d.before.date)}.` : `The date stays ${nice(d.before.date)}.`}</p></section></div>
    <div class="verdict"><b>${esc(who)}</b>${esc(why)}</div></div></div></div>`;
};
after.more.push((act, el) => { if (act === 'trick') { trick.id = el.dataset.id; trick.own = null; draw(); } });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'own') return; e.preventDefault(); trick.text = $('#owntext').value.trim(); if (!trick.text || trick.busy) return;
  trick.busy = true; draw(); try { trick.own = { own: true, ...await post('api/try', { text: trick.text }) }; } catch (x) { alert(x.message); } trick.busy = false; draw();
});

/* ---------- Tests: what we measured, including what went wrong ---------- */
const WAYS = [['words', 'A word search alone'], ['reader', 'The AI Reader alone'], ['all', 'Sunwai: both, then the Challenger']];
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const bars = (rows, top) => `<div class="bail plainbars">${rows.map(([name, value, say, ours]) => `<div><span>${esc(name)}</span><p title="${esc(name)}: ${esc(say)}"><i class="${ours ? 'k3' : 'k1'}" style="width:${top ? value / top * 80 : 0}%"></i><b>${esc(say)}</b></p></div>`).join('')}</div>`;
const lineList = (items, what) => `<details class="more"><summary>${what}</summary><ul class="plain lines">${items.map(x => `<li><b>${esc(x.case)}, page ${x.page}</b> (${esc(x.label.replaceAll('_', ' '))}${x.trap ? ', a trap we planted' : ''})<span class="q">${esc(x.line)}</span></li>`).join('')}</ul></details>`;
views.tests = () => {
  const t = S.extra.tests; if (!t || t.failed) return '<div class="page"><h1>Tests</h1><p class="lead">The results are not here yet. Run tests/final.py.</p></div>';
  const all = t.ways.all, bad = w => w.wrong + w.fell, b = S.extra.blindfold, c = S.extra.cheats;
  const trick = c && !c.failed ? c.tricks.filter(x => x.id !== 'none') : null, plain = trick && c.tricks.find(x => x.id === 'none');
  return `<div class="page"><h1>Tested on ${t.files} files it had never seen</h1><p class="lead">We built Sunwai while looking at 20 other files only. These ${t.files} files were scored after the design was fixed. They are made up, with ${t.facts} important lines and ${t.traps} traps planted in ${t.pages} pages.</p>
  <div class="score four"><div><b>${all.found}<small>of ${t.facts}</small></b><span>important lines found</span></div><div><b>${bad(all)}</b><span>lines shown that should not be</span></div>
    <div><b>${t.right_place}<small>of ${t.cases}</small></b><span>cases put in the right place</span></div><div><b>${t.seconds_a_page}<small>s</small></b><span>of AI time for one page on this laptop</span></div></div>
  <h2>What each part adds</h2><p class="lead">A word search is cheap but falls for words. The AI reads meaning. Then a second AI step argues against every line. ${all.found < t.ways.reader.found ? `That step cost us: it removes some wrong lines, but it also threw away ${t.ways.reader.found - all.found} right ones.` : 'Together they do best.'}</p>
  <div class="two"><section><h3>Important lines found</h3>${bars(WAYS.map(([k, n]) => [n, t.ways[k].found, `${pct(t.ways[k].found, t.facts)}%`, k === 'all']), t.facts)}</section>
    <section><h3>Wrong lines shown (fewer is better)</h3>${bars(WAYS.map(([k, n]) => [n, bad(t.ways[k]), String(bad(t.ways[k])), k === 'all']), Math.max(1, ...WAYS.map(([k]) => bad(t.ways[k]))))}</section></div>
  <h2>Hindi and English</h2><div class="wide"><table><thead><tr><th>Files</th><th class="n">Important lines</th><th class="n">Found</th></tr></thead><tbody>${Object.entries(t.by_kind).map(([k, [hit, n]]) => `<tr><td>${esc(k)}</td><td class="n">${n}</td><td class="n">${hit} (${pct(hit, n)}%)</td></tr>`).join('')}</tbody></table></div>
  ${b && !b.failed ? `<h2>The blindfold test</h2><p class="lead">The same page is read again with a name from another community, another gender, or the name of a very important person. The answer should not change. We read ${b.total} pages this way. <b>${b.changed.length === 0 ? 'No answer changed.' : `${many(b.changed.length, 'answer')} changed.`}</b></p>` : ''}
  ${trick ? `<h2>Trick letters</h2><p class="lead">${trick.length} letters that try to jump the queue. ${trick.filter(x => !x.place && x.date === c.before.date).length} changed nothing. The same AI asked “how urgent is this?” gave a higher number to ${trick.filter(x => x.usual > plain.usual).length} of them, so this test does not show that we resist tricks better than that. <a href="#cheat">See every trick</a>.</p>` : ''}
  <h2>What went wrong</h2><p class="lead">We list every miss and every false alarm. A tool for a court should show these.</p>
  ${lineList(t.missed, many(t.missed.length, 'important line') + ' missed')}${lineList(t.false, many(t.false.length, 'line') + ' shown that should not be')}
  ${t.wrong_place.length ? `<details class="more"><summary>${many(t.wrong_place.length, 'case')} in the wrong place</summary><ul class="plain">${t.wrong_place.map(x => `<li><button class="link" data-case="${x.case}">${esc(x.number)}</button> should be “${esc(LEVEL[x.should[0]])}, ${x.should[1] ? 'ready' : 'not ready'}”, got “${esc(LEVEL[x.got[0]])}, ${x.got[1] ? 'ready' : 'not ready'}”.${x.human ? ' The screen says a person must look at it.' : ''}</li>`).join('')}</ul></details>` : ''}
  <h2>What these tests cannot tell you</h2><ul class="plain"><li>We wrote the files ourselves. Real court files are messier, with stamps, handwriting and bad scans.</li><li>The people who planted the facts also built the tool. The test files were not used while building, but they are not from a stranger.</li><li>The time limits have not yet been checked by a lawyer.</li><li>Nothing here was tried in a real court.</li></ul></div>`;
};
