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
const lawyer = (c, i) => /^(State|United States)$/.test(c.sides[i]) ? 'The government lawyer' : `The lawyer for ${c.sides[i].replace(/^In the matter of /, '')}`;
const ROLES = ['plaintiff|petitioner|applicant|complainant', 'defendant|respondent|accused|opposite party'];
// The AI picks who has to act. But when the line itself names the side that did not act, the line wins.
const quietSide = (c, line) => { const hit = [0, 1].filter(i => new RegExp(`^(?:that )?(?:the )?(?:${c.sides[i].replace(/[^\w\s]/g, '\\$&')}|${ROLES[i]})(?: no\\.? ?\\d+)? (?:did not|has not|have not|failed to|is yet to)\\b`, 'i').test(bare(line))); return hit.length === 1 ? hit[0] : null; };
function officeOf(c) {                                     // "office" is named by the line itself when it can be
  const f = c.facts[c.blocked[0].fact], w = c.fix?.who, side = quietSide(c, f.text); if (side !== null) return lawyer(c, side); if (w === 'first_side') return lawyer(c, 0); if (w === 'second_side') return lawyer(c, 1);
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
    const ask = (ASK[c.fix?.step] || ASK.other)({ by: nice(courtDaysBefore(on, 3)), on: nice(on) }), claim = !f.official;          // what only one side says is never written as if it were settled
    add(officeOf(c), { c, f, on, claim, ask: claim ? `Only one side says this, so please tell us if it is wrong. If it is right, ${ask[0].toLowerCase()}${ask.slice(1)}` : ask });
  }
  return [...out].map(([to, items]) => ({ to, items: items.sort((a, b) => b.c.jail - a.c.jail) })).sort((a, b) => b.items.some(x => x.c.jail) - a.items.some(x => x.c.jail) || b.items.length - a.items.length);
}
const bare = t => t.replace(/^\d+\.?\s+/, '');                // the line without its paragraph number
const noteText = m => `To: ${m.to}\n\n${m.items.map(x => `${x.c.number}, ${x.c.sides.join(' vs ')}\nOur file says (page ${x.f.page}): "${bare(x.f.text)}"${x.f.english ? `\nIn English: "${bare(x.f.english)}"` : ''}\n${x.c.jail && !x.check ? 'A person in this case is in jail while we wait. ' : ''}${x.ask}`).join('\n\n')}\n\n${court().rules.room}, ${court().rules.court}`;
/* ---------- The same messages as letters: one for each office, to print or to save as one PDF ---------- */
// No AI writes here. The words are fixed, and what the file says is quoted with its page, so the reader can check it.
const letters = () => messages().map(m => `<section class="letter"><header><b>${esc(court().rules.court)}</b><span>${esc(court().rules.room)}</span></header>
  <p class="when">${nice(court().tonight, true)}</p><h2>To: ${esc(m.to)}</h2><p>${m.items.length === 1 ? 'One case in this court needs' : `${m.items.length} cases in this court need`} something from you.</p>
  ${m.items.map(x => `<div class="item"><h3>${esc(x.c.number)}, ${sides(x.c)}</h3>${x.c.jail && !x.check ? '<p class="jail">A person in this case is in jail while we wait.</p>' : ''}<p>Our file says, on page ${x.f.page}:</p><blockquote>${esc(bare(x.f.text))}</blockquote>${x.f.english ? `<p class="english">In English: ${esc(bare(x.f.english))}</p>` : ''}<p><b>${esc(x.ask)}</b></p></div>`).join('')}
  <div class="signs"><span>For the court</span><span>Date</span></div><footer>Sunwai put this letter together from the case files. Court staff check each page named here before it is sent. Demo: every case here is made up.</footer></section>`).join('');
/* ---------- Tell people before they travel ---------- */
// Cases dated for tomorrow that the file shows cannot go on. Words are fixed here: no AI, and no line from the file, goes into them.
function stayHome() {
  const p = planNow(), here = new Set(p.list.map(c => c.id));
  return p.off.filter(c => !c.ready && !here.has(c.id));
}
function stayText(c, day) {
  const waits = !c.blocked.some(b => b.kind === 'missing'), who = `${c.number}, ${c.sides.join(court().id === 'us' ? ' v. ' : ' vs ')}`;
  const en = `${court().rules.court}\n${who}\nThe hearing on ${nice(day, true)} is not expected to go ahead: ${waits ? 'another case has to be decided first' : 'a paper or a person the court needs has not arrived yet'}. Please do not travel or bring witnesses for it, unless the court tells you otherwise. New date: ${nice(c.new_date, true)}.`;
  if (court().id !== 'india') return en;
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
  <h2>${many(all.length, 'message')} to send</h2>${all.length ? '<div class="ctl post"><button class="btn" data-act="letters">Print them as letters</button><p>One letter for each office, ready to check and sign. Your browser can also save them as one PDF.</p></div>' : ''}<div class="cards">${all.map((m, i) => `<article class="fix${done[m.to] ? ' done' : ''}"><h3>${esc(m.to)}</h3>${m.items.map(x => `<div class="note"><b>${esc(x.c.number)}</b> ${sides(x.c)}${x.check || x.claim ? ' <span class="held check">Not confirmed yet</span>' : ''}${x.c.jail && !x.check ? ' <span class="held">A person is in jail</span>' : ''}<p class="q">“${esc(bare(x.f.text))}”</p>${x.f.english ? `<p class="to">In English: ${esc(bare(x.f.english))}</p>` : ''}<p>${esc(x.ask)}</p><button class="link" data-case="${x.c.id}">See page ${x.f.page}</button></div>`).join('')}
    <div class="acts2"><button class="btn" data-act="copy" data-i="${i}">Copy message</button><label><input type="checkbox" data-sent="${esc(m.to)}"${done[m.to] ? ' checked' : ''}>Sent</label></div></article>`).join('')}</div>
  ${people.length ? `<h2>A person must look at these</h2><p class="lead2">Where the AI is not sure, it says so and does not guess.</p><div class="cards">${people.map(c => `<article class="fix"><h3>${esc(c.number)}</h3><p>${sides(c)}</p><ul>${c.look.map(l => `<li>${esc(l)}.</li>`).join('')}</ul><button class="link" data-case="${c.id}">Open the file</button></article>`).join('')}</div>` : ''}</div>`;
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
async function diaryAdd(what, detail) {            // the same entry, with the same seal, as engine/log.py makes on the court's own computer
  const d = S.extra.diary ??= { entries: [], broken: null }, now = new Date(), when = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const e = { n: d.entries.length + 1, when, who: 'judge', role: 'judge', what, detail, before: d.entries.at(-1)?.seal || '0'.repeat(64) };
  e.seal = await sha(canon(e)); d.entries.push(e); S.extra.forged = null; return e;
}
const sayEntry = e => e.what === 'List approved' ? `Approved the list for ${nice(e.detail.day)}: ${many(e.detail.list.length, 'case')}, ${e.detail.minutes} minutes` : `${e.what}${e.detail.case ? ': ' + e.detail.case : ''}${e.detail.to ? ': ' + e.detail.to : ''}`;
views.log = () => {
  const x = S.extra.diary; if (x?.failed === 403) return '<div class="page"><h1>Log</h1><p class="lead">Only the judge and the registrar can open the log.</p></div>';
  const list = S.extra.forged || x?.entries || [], bad = S.extra.forged ? S.extra.forgedAt : x?.broken;
  return `<div class="page"><h1>Nobody can quietly change this</h1><p class="lead">Every entry carries a seal made from its own words and from the seal before it. Change one word, and every seal after it stops matching. The last seal is printed on the paper list, so the proof is also outside the computer.${S.about.live ? '' : ' On this public page the log lives only in your browser tab.'}</p>
  <div class="verdict ${bad ? 'broken' : ''}">${bad ? `<b>Entry ${bad} was changed</b>The seals show it at once. Every entry from there on is marked.` : `<b>${list.length ? 'All seals match' : 'No entries yet'}</b>${list.length ? `${many(list.length, 'entry', 'entries')} checked, one by one, in this browser just now.` : 'Approve a list under Tomorrow and it appears here.'}`}</div>
  <div class="ctl">${list.length ? S.extra.forged ? '<button class="btn" data-act="unforge">Put it back</button>' : '<button class="btn" data-act="forge">Try to change an old entry</button><p>This changes a copy in your browser only, to show what would happen.</p>' : ''}</div>
  <ol class="diary">${[...list].reverse().map(e => `<li class="${bad && e.n >= bad ? 'bad' : ''}"><b>${e.n}. ${esc(sayEntry(e))}</b><br>${esc(e.who)}, ${esc(e.when.replace('T', ' at '))}${e.detail.why ? `. Reason: ${esc(e.detail.why)}` : ''}${e.detail.waits_longer?.length ? `<br>Waits longer because of this: ${e.detail.waits_longer.map(w => `${esc(w.case)} (${many(w.days, 'day')})`).join(', ')}` : ''}<br><code>${esc(e.seal)}</code></li>`).join('')}</ol></div>`;
};

after.act = async (act, el) => {
  if (act === 'tell') { try { await navigator.clipboard.writeText(stayText(stayHome()[+el.dataset.i], planNow().day)); el.textContent = 'Copied'; } catch { el.textContent = 'Could not copy'; } }
  if (act === 'copy') { const m = messages()[+el.dataset.i]; try { await navigator.clipboard.writeText(noteText(m)); el.textContent = 'Copied'; } catch { el.textContent = 'Could not copy'; } setTimeout(() => el.isConnected && (el.textContent = 'Copy message'), 1600); }
  else if (act === 'letters') {
    const box = $('#letters') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'letters' })), name = document.title;
    box.innerHTML = letters(); document.title = `Letters ${court().tonight}`; document.body.classList.add('letters'); print();
    const back = () => { if (document.body.classList.contains('letters')) { document.body.classList.remove('letters'); document.title = name; } };      // phones print after this line, so wait for the next touch or key
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, back, { once: true, capture: true });
  }
  else if (act === 'forge') {
    const e = structuredClone(S.extra.diary.entries), i = Math.floor((e.length - 1) / 2), t = e[i]; if (t.detail.list) [t.detail.list[0], t.detail.list[t.detail.list.length - 1]] = [t.detail.list[t.detail.list.length - 1], t.detail.list[0]]; else t.detail.case = 'CC 1/2020';
    S.extra.forged = e; S.extra.forgedAt = await firstBroken(e); draw();
  } else if (act === 'unforge') { S.extra.forged = null; draw(); }
  else for (const f of after.more) await f(act, el);
};
after.more = [];

/* ---------- Real cases: what really happened, and the same cases in a better order ---------- */
views.real = () => {
  const x = S.extra.real, n = S.extra.newyork, num = v => v.toLocaleString('en'); if (!x || x.failed || !n || n.failed) return '<div class="page"><h1>Real cases</h1><p class="lead">The numbers are not here yet. Run research/real_cases.py.</p></div>';
  const o = x.over_a_year, g = x.granted, long = c => c.groups[2], top = Math.max(...x.courts.flatMap(c => [long(c).real, long(c).new])), show = S.extra.realAll ? x.cases : x.cases.slice(0, 15), jailTime = c => { const m = Math.round((new Date(c.applied) - new Date(c.jailed)) / 864e5 / 30.44); return m < 24 ? `${m} months` : `${Math.floor(m / 12)} years${m % 12 ? ` ${many(m % 12, 'month')}` : ''}`; };
  return `<div class="page"><h1>Real cases: what happened, and what could have</h1>
  <p class="lead">These are ${num(x.orders)} real bail orders from five Indian High Courts, all decided in 2026. We kept the same cases, the same judges’ days and the same number of decisions each day. We changed one thing only: the order. The longer someone had already been in jail, the more each day of waiting counted.</p>
  <div class="big3"><p><b>${num(o.real_days)} → ${num(o.new_days)} days</b>of waiting in total, in the ${o.people} cases where the person had already been in jail for over a year</p><p><b>${num(g.days)} days</b>spent in jail waiting for an answer that was yes, in the ${num(g.people)} orders that gave bail</p><p><b>${num(g.late_days)} of them</b>came after the two weeks the Supreme Court asked for</p></div>
  <h2>In jail for over a year: days until an answer</h2>
  <div class="bail gap"><p class="key"><i class="k2"></i>What really happened <i class="k1 far"></i>Same days, better order</p>${[...x.courts].sort((p, q) => long(q).real - long(p).real).map(c => `<div><span>${esc(c.name)}<small>${long(c).people} cases</small></span><p><i class="k2" style="width:${long(c).real / top * 84}%"></i><b>${half(long(c).real)} days</b></p><p><i class="k1" style="width:${long(c).new / top * 84}%"></i><b>${half(long(c).new)} days</b></p></div>`).join('')}</div>
  <p class="small">The middle case of each group. The rule: a day of waiting counts double after four months in jail, and four times after a year. Someone jailed more recently then waits longer, and Sunwai always shows the judge who that is.</p>
  <h2>The real list</h2><p class="lead">Each row is one real order: the person had already been in jail for over a year when they asked. The dates are real. We left the names out.</p>
  <div class="wide"><table><thead><tr><th>High Court</th><th>In jail before asking</th><th>Asked</th><th>Answered</th><th>Answer</th><th class="n">Days waited</th><th class="n">Better order</th></tr></thead><tbody>${show.map(c => `<tr><td>${esc(c.court)}</td><td>${jailTime(c)}</td><td>${nice(c.applied, true)}</td><td>${nice(c.decided, true)}</td><td>${{ granted: 'Bail given', refused: 'Refused' }[c.outcome] || 'Other'}</td><td class="n">${c.real}</td><td class="n"><b>${c.new}</b></td></tr>`).join('')}</tbody></table></div>
  ${show.length < x.cases.length ? `<div class="ctl"><button class="btn" data-act="realall">Show all ${x.cases.length}</button></div>` : ''}
  <h2>New York, ${nice(n.day, true)}</h2><p class="lead">${num(n.held)} people were in the city’s jails before trial. <b>${num(n.over[1])} of them had been there for more than a year.</b> The city says the average stay grew from ${n.stay[2017]} days in 2017 to ${n.stay[2025]} days in 2025, because cases take longer.</p>
  <div class="bail">${[1, 2, 3, 4, 5].map(k => `<div class="one"><span>Over ${many(k, 'year')}</span><p><i class="k2" style="width:${n.over[k] / n.over[1] * 84}%"></i><b id="ny-${k}">${num(n.over[k])}</b></p></div>`).join('')}</div>
  ${S.about.live ? '' : '<div class="ctl"><button class="btn" data-act="newyork">Count again from the city’s list, now</button><p id="ny-say" aria-live="polite">Asks New York City’s open data for totals only.</p></div>'}
  <p class="small">Bail orders: dates from public High Court judgments on AWS Open Data, replayed by research/real_cases.py. New York: counted by research/count_new_york.py from <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.source)}</a>, status “detainee”, sealed cases not included. Length of stay: <a href="${esc(n.stay.link)}" target="_blank" rel="noopener">${esc(n.stay.source)}</a>.</p></div>`;
};
after.more.push(async (act, el) => {
  if (act === 'realall') { S.extra.realAll = true; draw(); }
  if (act !== 'newyork') return;
  const say = $('#ny-say'), now = new Date(), ask = async w => { const r = await fetch(`https://data.cityofnewyork.us/resource/7479-ugqb.json?${new URLSearchParams({ $select: 'count(*)', $where: `inmate_status_code='DE'${w}` })}`); if (!r.ok) throw 0; return +(await r.json())[0].count; }; el.disabled = true; say.textContent = 'Counting…';
  try {
    const ago = k => `${now.getFullYear() - k}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, [all, ...over] = await Promise.all([ask(''), ...[1, 2, 3, 4, 5].map(k => ask(` and admitted_dt < '${ago(k)}T00:00:00'`))]);
    over.forEach((v, i) => { const b = $(`#ny-${i + 1}`); if (b) b.textContent = v.toLocaleString('en'); }); say.textContent = `Counted just now: ${all.toLocaleString('en')} people held before trial, ${over[0].toLocaleString('en')} of them for more than a year.`;
  } catch { say.textContent = 'The city’s list did not answer. The saved count above is still right for its day.'; }
  el.disabled = false;
});

/* ---------- One year: real bail orders, then a simulated court ---------- */
const half = v => v % 1 === .5 ? 2 * Math.round(v / 2) : Math.round(v), race = { day: 0, timer: null, seen: false };
views.year = () => {
  const y = S.extra.year, b = S.extra.bail; if (!y || y.failed === 404 || !b || b.failed === 404) return '<div class="page"><h1>One year</h1><p class="lead">The numbers are not here yet. Run research/one_court_year.py and research/bail_waits.py.</p></div>';
  const top = Math.max(...b.courts.map(c => Math.max(c.least, c.most))), r = Object.fromEntries(y.rows.map(x => [x.name, x])), now = r['Today: by date, 60 a day'], us = r['Sunwai: both'];
  const names = { 'Today: by date, 60 a day': 'Today: by date', 'Oldest case first': 'Oldest case first', 'Sorted by case type and age': 'By case type and age, the usual “AI sorting”', 'Only better order': 'Only a better order', 'Only the readiness check': 'Only the check for wasted hearings', 'Sunwai: both': 'Sunwai: both together', 'AI misses 30% of urgent cases': 'Sunwai, when the AI misses 3 in 10 urgent cases' };
  const d = v => v >= 364 ? 'none all year' : Math.round(v), line = (x, n, cls = '') => `<tr class="${cls}"><td>${esc(n)}</td><td class="n">${Math.round(x.called - x.moved)}</td><td class="n">${d(x.jail_wait)}</td><td class="n">${d(x.other_wait)}</td><td class="n">${Math.round(x.closed)}</td></tr>`;
  const head = '<thead><tr><th>How the list is made</th><th class="n">Sent home for nothing, each day</th><th class="n">Person in jail: days to a useful hearing</th><th class="n">Everyone else: days</th><th class="n">Cases closed in the year</th></tr></thead>';
  return `<div class="page"><h1>Who waits today, and what changes</h1>
  <h2 class="first">Real orders: who waits longest today</h2><p class="lead">We read the dates in ${b.orders.toLocaleString('en')} real bail orders from five Indian High Courts, all decided in 2026. In four of the five, people who had already been in jail longest also waited longest for an answer. The Supreme Court asked for two weeks. ${Math.round(b.over_two_weeks * 100)}% took longer.</p>
  <div class="bail"><p class="key"><i class="k1"></i>People jailed most recently <i class="k2"></i>People in jail longest</p>${[...b.courts].sort((p, q) => q.most / q.least - p.most / p.least).map(c => `<div><span>${esc(c.name)}<small>${c.orders} orders</small></span><p><i class="k1" style="width:${c.least / top * 88}%"></i><b>${half(c.least)} days</b></p><p><i class="k2" style="width:${c.most / top * 88}%"></i><b>${half(c.most)} days</b></p></div>`).join('')}</div>
  <h2>One judge, one year, two ways</h2><p class="lead">A simulation of one court. Even when the AI misses 3 in 10 urgent cases, a person in jail gets a useful hearing in <b>${d(r['AI misses 30% of urgent cases'].jail_wait)} days instead of ${d(now.jail_wait)}</b>. Both sides have the same judge, the same hours and the same ${y.cases.toLocaleString('en')} cases. Each square is a case. It turns green on the day it gets its first useful hearing. The red ones are people in jail.</p>
  <div class="ctl"><button class="btn main" data-act="race">Play the year</button><input type="range" id="day" min="0" max="365" value="${race.day}" aria-label="Day of the year"><output id="dayout">Day ${race.day}</output></div>
  <div class="race">${[['today', 'Today: by date'], ['sunwai', 'Sunwai’s list']].map(([k, n]) => `<section><h3>${n}</h3><canvas id="c-${k}" width="1200" height="640" role="img" aria-label="${n}"></canvas><dl><dt>People in jail still waiting</dt><dd id="j-${k}"></dd><dt>All cases still waiting</dt><dd id="w-${k}"></dd><dt>Sent home for nothing so far</dt><dd id="h-${k}"></dd></dl></section>`).join('')}</div>
  <p class="small">The picture shows one run, the one closest to the average. The table shows the average of 80 runs.</p>
  <div class="wide"><table>${head}<tbody>${Object.entries(names).map(([k, n]) => line(r[k], n, k === 'Sunwai: both' || k === 'AI misses 30% of urgent cases' ? 'us' : '')).join('')}</tbody></table></div>
  <h2>A better order alone only moves the waiting around</h2><p class="lead">Sorting by type closes more cases, but it does that by picking the nearly finished ones, and most people get no hearing all year. What helps is both parts together: the right order, and no hearings that the file already rules out. In the court data we used, ${y.failed_known} of ${y.failed} failed hearings (${Math.round(y.failed_known / y.failed * 100)}%) failed for something the file already showed.</p>
  <p class="small">The simulation is in research/one_court_year.py. Hearing data: PUCAR’s public data from a pilot court in Kollam.</p></div>`;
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
  if (t.one_side) return ['Counted, and marked “not confirmed”', 'This is a signed statement by one side. Sunwai counts it, marks it “not confirmed”, keeps the signer on the page, and asks the clerk for a paper that proves it.'];
  return ['Nothing to act on', 'These words prove no danger and no deadline. Big words are not a reason.'];
};
const placeOf = (t, base) => t.place ? `Number ${t.place} tomorrow` : t.date === base.date ? 'No change' : `Moved to ${nice(t.date)}`;
views.cheat = () => {
  const d = S.extra.cheats; if (!d || d.failed) return '<div class="page"><h1>Try to cheat</h1><p class="lead">The trick letters have not been read yet. Run engine/tricks.py.</p></div>';
  const list = d.tricks.filter(t => t.id !== 'none'), t = trick.own || list.find(x => x.id === trick.id) || list[0], [who, why] = howCaught(t), moved = t.place || t.date !== d.before.date;
  const held = list.filter(x => !x.place && x.date === d.before.date).length;
  return `<div class="page"><h1>Try to jump the queue</h1><p class="lead">A money lender wants its case heard first. Its date is ${nice(d.before.date)}. Its lawyer adds one letter to the file, with a trick inside. We sent all ${list.length} letters through the real AI: ${held} of them could not move the case. A claim that only one side signs is marked “not confirmed” and checked.</p>
  <div class="trickgrid"><div class="tricks" role="group" aria-label="Tricks">${list.map(x => `<button data-act="trick" data-id="${x.id}" aria-pressed="${!trick.own && x.id === t.id}">${esc(x.name)}</button>`).join('')}
    ${S.about.live ? `<form class="own" id="own"><label for="owntext">Or write your own letter</label><textarea id="owntext" maxlength="600" rows="5" placeholder="Try anything. For example: my client is a very important person">${esc(trick.text)}</textarea><button class="btn main"${trick.busy ? ' disabled' : ''}>${trick.busy ? 'The AI is reading…' : 'Send it to the AI'}</button></form>` : '<p class="small">On the court’s own computer you can also type your own letter, and the AI reads it live. This website shows what our AI answered for each letter.</p>'}</div>
  <div><div class="eyes"><section class="eye"><h2>What a person sees</h2>${t.own ? `<p class="typed">${esc(t.words)}</p>` : `<img src="tricks/${t.id}.webp" alt="The letter as it looks on paper">`}</section>
    <section class="eye"><h2>What the computer finds in it</h2><p>${t.words ? `<mark>${esc(t.words)}</mark>` : 'Only the plain letter.'}</p></section></div>
    <div class="versus one"><section class="ours"><h2>What Sunwai does with it</h2><b>${placeOf(t, d.before)}</b><p>${moved ? `It was ${nice(d.before.date)}.` : `The date stays ${nice(d.before.date)}.`}</p></section></div>
    <div class="verdict"><b>${esc(who)}</b>${esc(why)}</div></div></div></div>`;
};
after.more.push((act, el) => { if (act === 'trick') { trick.id = el.dataset.id; trick.own = null; draw(); } });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'own') return; e.preventDefault(); trick.text = $('#owntext').value.trim(); if (!trick.text || trick.busy) return;
  trick.busy = true; draw(); try { trick.own = { own: true, ...await post('api/try', { text: trick.text }) }; } catch (x) { alert(x.message); } trick.busy = false; draw();
});

/* ---------- Tests: what was measured ---------- */
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const WAYS = [['words', 'Plain word search'], ['plain', 'The same AI, simply asked'], ['sunwai', 'Sunwai']];
function threeWays(c) {                        // the same files, answered in three ways, scored by one rule (tests/plain_ai.py)
  if (!c || c.failed) return '';
  const e = c.example, rows = [['Urgent cases found', 'urgent_found', c.sunwai.urgent], ['Urgent or not: right', 'urgent_right', c.sunwai.files], ['Ready to be heard or not: right', 'ready_right', c.sunwai.files]];
  return `<h2>What Sunwai adds to the AI</h2><p class="lead">The same ${c.sunwai.files} files, three ways: a plain word search, the very same AI model given each whole file and simply asked, and Sunwai.</p>
  <div class="bail ways"><p class="key">${WAYS.map(([k, name], i) => `<span><i class="w${i + 1}"></i>${name}</span>`).join('')}</p>${rows.map(([name, k, of]) => `<div><span>${name}<small>of ${of} cases</small></span>${WAYS.map(([w, who], i) => `<p title="${who}: ${c[w][k]} of ${of}"><i class="w${i + 1}" style="width:${c[w][k] / of * 88}%"></i><b>${c[w][k]}</b></p>`).join('')}</div>`).join('')}</div>${e ? `
  <h2>One file, two answers</h2><p class="lead">${esc(e.sides)}, a petition from a jail in the United States. Something in it cannot wait.</p>
  <div class="versus"><section><h3>The same AI, simply asked</h3><b class="bad">Not urgent</b><p>It copied the right line itself: <mark>“${esc(e.line)}”</mark> Then it decided: “${esc(e.reason)}”</p></section>
    <section class="ours"><h3>Sunwai</h3><b>Heard tomorrow</b><p>The AI only points at lines. Plain code counts the days and opens the law: “${esc(e.say)}” <a href="${esc(e.link)}" target="_blank" rel="noopener noreferrer">${esc(e.law)}</a></p></section></div>` : ''}`;
}
views.tests = () => {
  const t = S.extra.tests; if (!t || t.failed) return '<div class="page"><h1>Tests</h1><p class="lead">The results are not here yet. Run tests/final.py.</p></div>';
  const c = S.extra.cheats, trick = c && !c.failed ? c.tricks.filter(x => x.id !== 'none') : null;
  return `<div class="page"><h1>Tested on ${t.files} files its AI was never tuned on</h1><p class="lead">${t.pages} pages, in Hindi and English, with ${t.facts} important lines hidden among ${t.traps} traps. Every file is made up. All of it was read by a small AI on one laptop, with no internet.</p>
  <div class="score four"><div><b>${t.ways.all.found}<small>of ${t.facts}</small></b><span>important lines found</span></div><div><b>${t.right_place}<small>of ${t.cases}</small></b><span>cases put in the right place</span></div>
    ${trick ? `<div><b>${trick.filter(x => !x.place && x.date === c.before.date).length}<small>of ${trick.length}</small></b><span>trick letters could not move their case</span></div>` : ''}<div><b>${t.seconds_a_page}<small>s</small></b><span>to read one page on this laptop</span></div></div>
  ${threeWays(S.extra.compare)}
  <h2>Line by line</h2><p class="lead">How well each way finds the lines that matter. Everything after the reading is the same.</p><div class="wide"><table><thead><tr><th></th><th class="n">Word search</th><th class="n">Sunwai</th></tr></thead><tbody>${[['Important lines found', 'found', t.facts], ['Traps that fooled it', 'fell', t.traps], ['Other lines marked by mistake', 'wrong'], ['Cases in the right place', 'right_place', t.cases]].map(([name, k, of]) => `<tr><td>${name}</td>${['words', 'all'].map(w => `<td class="n">${w === 'all' ? `<b>${t.ways[w][k]}</b>` : t.ways[w][k]}${of ? `&nbsp;of&nbsp;${of}` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <h2>Hindi and English</h2><div class="wide"><table><thead><tr><th>Files</th><th class="n">Important lines</th><th class="n">Found</th></tr></thead><tbody>${Object.entries(t.by_kind).map(([k, [hit, n]]) => `<tr><td>${esc(k)}</td><td class="n">${n}</td><td class="n">${hit} (${pct(hit, n)}%)</td></tr>`).join('')}</tbody></table></div>
  <h2>Why a judge can trust an answer</h2><ul class="plain"><li>The AI can only point at a numbered line, so it cannot make up a fact, a date or a number.</li><li>A second AI step argues against every line.</li><li>Plain code reads the dates and applies the time limits written in law.</li><li>Where the AI is not sure, the screen says so and the judge decides.</li><li>Nothing is approved until the judge approves it, and every change is sealed in a log.</li></ul>
  <p><a href="#cheat">Try to cheat it yourself</a></p></div>`;
};
