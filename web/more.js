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
function messages() {
  const p = planNow(), at = new Map([...p.off, ...p.later].map(c => [c.id, c.new_date || c.next_date])), out = new Map();
  for (const c of court().cases) if (c.blocked.some(b => b.kind === 'missing')) {
    const to = officeOf(c), on = at.get(c.id) && at.get(c.id) > p.day ? at.get(c.id) : Planner.courtDay(court().rules, p.day, 10), f = c.facts[c.blocked[0].fact];
    if (!out.has(to)) out.set(to, []);
    out.get(to).push({ c, f, on, ask: (ASK[c.fix?.step] || ASK.other)({ by: nice(courtDaysBefore(on, 3)), on: nice(on) }) });
  }
  return [...out].map(([to, items]) => ({ to, items: items.sort((a, b) => b.c.jail - a.c.jail) })).sort((a, b) => b.items.some(x => x.c.jail) - a.items.some(x => x.c.jail) || b.items.length - a.items.length);
}
const noteText = m => `To: ${m.to}\n\n${m.items.map(x => `${x.c.number}, ${x.c.sides.join(' vs ')}\nOur file says (page ${x.f.page}): "${x.f.text.replace(/^\d+\s+/, '')}"${x.f.english ? `\nIn English: "${x.f.english}"` : ''}\n${x.c.jail ? 'A person in this case is in jail while we wait. ' : ''}${x.ask}`).join('\n\n')}\n\n${court().rules.room}, ${court().rules.court}`;
views.fix = () => {
  const d = court(), all = messages(), waits = new Map(), total = all.reduce((n, m) => n + m.items.length, 0), done = S.extra.sent ??= {};
  for (const c of d.cases) if (c.waits) waits.set(c.waits, [...(waits.get(c.waits) || []), c]);
  const people = d.cases.filter(c => c.look.length), p = planNow(), when = c => p.list.some(x => x.id === c.id) ? 'It is on tomorrow’s list.' : `Its date is ${nice((p.later.find(x => x.id === c.id) || {}).new_date || c.next_date)}.`;
  const lead = d.cases.find(c => [...waits.keys()].some(n => c.number.endsWith(n)));
  return `<div class="page"><h1>Fix these before they waste a day</h1><p class="lead">${many(d.cases.filter(c => !c.ready).length, 'case')} cannot go on yet. ${many(all.length, 'message')} ${all.length === 1 ? 'moves' : 'move'} ${total} of them${waits.size ? `, and one decision moves ${[...waits.values()].flat().length} more` : ''}. The AI picked the next step from a fixed list. Code wrote the message around the line in the file.</p>
  ${waits.size ? `<h2>One decision, many cases</h2>${[...waits].map(([n, cs]) => { const first = d.cases.find(c => c.number.endsWith(n)); return `<div class="groupcase"><div class="one"><h3>${esc(first ? first.number : n)}</h3><p>${first ? `${sides(first)}. ${when(first)}` : 'Not in this court.'}</p>${first ? `<button class="link" data-case="${first.id}">Open the file</button>` : ''}</div><div><p>Decide this one and ${many(cs.length, 'waiting case')} can move:</p><div class="many">${cs.map(c => `<button class="chip" data-case="${c.id}">${esc(c.number)}</button>`).join('')}</div></div></div>`; }).join('')}<br>` : ''}
  <h2>${many(all.length, 'message')} to send</h2><div class="cards">${all.map((m, i) => `<article class="fix${done[m.to] ? ' done' : ''}"><h3>${esc(m.to)}</h3>${m.items.map(x => `<div class="note"><b>${esc(x.c.number)}</b> ${sides(x.c)}${x.c.jail ? ' <span class="held">A person is in jail</span>' : ''}<p class="q">“${esc(x.f.text.replace(/^\d+\s+/, ''))}”</p>${x.f.english ? `<p class="to">In English: ${esc(x.f.english)}</p>` : ''}<p>${esc(x.ask)}</p><button class="link" data-case="${x.c.id}">See page ${x.f.page}</button></div>`).join('')}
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
  if (act === 'copy') { const m = messages()[+el.dataset.i]; try { await navigator.clipboard.writeText(noteText(m)); el.textContent = 'Copied'; } catch { el.textContent = 'Could not copy'; } setTimeout(() => el.isConnected && (el.textContent = 'Copy message'), 1600); }
  else if (act === 'forge') {
    const e = structuredClone(S.extra.diary.entries), i = Math.floor((e.length - 1) / 2), t = e[i]; if (t.detail.list) [t.detail.list[0], t.detail.list[t.detail.list.length - 1]] = [t.detail.list[t.detail.list.length - 1], t.detail.list[0]]; else t.detail.case = 'CC 1/2020';
    S.extra.forged = e; S.extra.forgedAt = await firstBroken(e); draw();
  } else if (act === 'unforge') { S.extra.forged = null; draw(); }
  else for (const f of after.more) await f(act, el);
};
after.more = [];

/* ---------- Not built yet ---------- */
for (const [k, n] of [['cheat', 'Try to cheat'], ['year', 'One year'], ['tests', 'Tests']]) views[k] ??= () => `<div class="page"><h1>${n}</h1><p class="lead">This page is not built yet.</p></div>`;
