// Start here: hand in a court's case files and get tomorrow's list.
// On the court's own computer the AI reads them. The public website has no AI: it knows our demo files by their
// fingerprints and replays what the AI answered for exactly those files, and it says so on the screen.
'use strict';

const demo = { stage: 'pick', again: false, error: '', st: null, timer: null };
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- what the page shows ---------- */
views.demo = () => `<div class="page demo"><h1>A court’s files go in. Tomorrow’s list comes out.</h1>
  <p class="lead">Sunwai reads every page of every waiting case, finds the line that cannot wait, and plans the judge’s day. Try it with the demo court.</p>
  <ol class="try">
    <li><h2>Download the case files</h2><p>A made-up court: each case as a PDF, and the list a court already keeps.</p>
      <div class="acts2"><a class="btn main" href="demo/sunwai-court-40-cases.zip" download>The whole court: 40 cases (3 MB)</a><a class="btn" href="demo/sunwai-5-cases.zip" download>A short file: 5 cases (0.2 MB)</a></div></li>
    <li><h2>Drop the ZIP here</h2>
      <label class="drop" id="drop"><input type="file" id="pick" accept=".zip,.pdf,.csv" multiple><b>Drop the file here</b><span>or press to choose it</span></label>
      ${S.about.live ? `<label class="again"><input type="checkbox" id="again"${demo.again ? ' checked' : ''}>Read every page again, to watch the AI work (about 13 seconds a page)</label><p class="small">Everything stays on this computer. You can also drop your own PDFs.</p>`
        : '<p class="small">This website recognises the demo files by their fingerprints and replays the reading our AI did of them on a laptop. Your files never leave your browser. Run Sunwai on your own computer to have the AI read any file.</p>'}</li>
    <li><h2>Get the order</h2><p>Who is heard first, the page that proves it, which hearings would be wasted, and where the judge should look.</p>
      <div class="acts2"><p class="small">In a hurry? One press does steps 1 and 2.</p><button class="btn go" data-act="handin">Put in the 40 cases for me</button></div></li>
  </ol>
  <div id="run" aria-live="polite">${demoRun()}</div>
  <h2>What changes for a court</h2>
  <div class="roles">
    <section><h3>The judge</h3><p>Tomorrow’s list, with the most urgent first and the page that proves each one. Nobody has to find page 37 of 41 at night.</p></section>
    <section><h3>The court clerk</h3><p>A ready message to each office, such as the jail or the laboratory, before a hearing is wasted.</p></section>
    <section><h3>The registrar</h3><p>Hidden text and orders written to the AI are caught and shown. Every change is sealed in a log.</p></section>
    <section><h3>The person waiting</h3><p>Heard sooner: in our one-year simulation, 85 days instead of 299 for a person in jail, even when the AI misses 3 in 10. And told not to travel for a hearing that cannot go on.</p></section>
  </div>
  <h2>How it works</h2>
  <ol class="how"><li><b>The AI reads</b> every page, in Hindi and English.</li><li><b>A second AI step argues back</b> against every line it finds.</li><li><b>Plain code checks</b> the dates and the time limits written in law.</li><li><b>The judge decides.</b> Nothing happens without approval.</li></ol>
  <p><a href="#tomorrow">Skip the files and open the ready-made court</a></p></div>`;

function demoRun() {
  if (demo.error) return `<div class="run bad"><h2>That did not work</h2><p>${esc(demo.error)}</p></div>`;
  const st = demo.st; if (!st) return '';
  if (demo.stage === 'run') {
    const part = st.pages ? st.done / st.pages : 0;
    return `<div class="run"><h2>Sunwai is reading</h2><p>${esc(st.now)}</p>
      <div class="meter" role="progressbar" aria-valuenow="${Math.round(part * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${part * 100}%"></i></div>
      <p class="small">${st.done} of ${st.pages || '…'} pages · ${many(st.cases, 'case')}${S.about.live ? st.fresh ? ` · the AI has been asked ${many(st.fresh, 'question')}` : ' · pages read before use the saved answer' : ' · replay'}</p>
      <ul class="feed">${st.found.slice(-6).reverse().map(f => `<li><b>${esc(f.number)}, page ${f.page}: ${esc(f.name)}</b><span class="q">${esc(gist(f.text, 120))}</span></li>`).join('')}</ul></div>`;
  }
  return demoResult();
}

function demoResult() {
  const d = S.data.mine; if (!d) return '';
  const p = Planner.plan(d.cases, d.rules, d.tonight), old = Planner.oldWay(d.cases, p.day), on = new Set(p.list.map(c => c.id)), urgent = d.cases.filter(c => c.level === 'right');
  const pages = d.cases.reduce((n, c) => n + c.pages, 0), wasted = old.filter(c => !c.ready).length, eyes = d.cases.filter(c => c.look.length).length;
  const listed = new Set(old.map(c => c.id)), missed = p.list.filter(c => c.level === 'right' && !listed.has(c.id)), first = missed[0];
  const forgotten = !first ? '' : `<div class="forgot"><p class="big">${missed.length} of the ${urgent.length} urgent cases ${missed.length === 1 ? 'was' : 'were'} not on today’s list at all.</p><p><b>${esc(first.number)}</b>: ${esc(reason(first))} ${first.next_date ? `The date it had been given: <b>${nice(first.next_date, true)}</b>.` : 'It had been given no date.'}</p></div>`;
  const column = (title, list, say) => `<section><h3>${title}</h3>${list.length ? '' : '<p class="small">None of these cases had a date tomorrow.</p>'}<ol>${list.slice(0, 8).map(c => `<li class="${say(c)[0]}"><b>${esc(c.number)}</b><span>${say(c)[1]}</span></li>`).join('')}</ol>${list.length > 8 ? `<p class="small">and ${list.length - 8} more</p>` : ''}</section>`;
  return `<div class="run done"><h2>Tomorrow’s list is ready</h2><p>${many(d.cases.length, 'case')}, ${many(pages, 'page')}.</p>
    <div class="score four"><div><b>${p.list.length}</b><span>${p.list.length === 1 ? 'case' : 'cases'} to call</span></div><div><b>${urgent.filter(c => on.has(c.id)).length}<small>of ${urgent.length}</small></b><span>urgent cases proved by a line are on it</span></div>
      <div><b>${p.off.length}</b><span>wasted ${p.off.length === 1 ? 'hearing' : 'hearings'} kept off</span></div><div><b>${eyes}</b><span>${eyes === 1 ? 'case' : 'cases'} for the judge’s own eyes</span></div></div>
    ${forgotten}
    <div class="two sides">${column('Today’s way: by date', old, c => c.ready ? ['', 'Its date was tomorrow'] : ['lost', `Wasted: ${missing(c)}`])}${column('Sunwai’s order', p.list, c => [c.level, c.push ? 'Short call: a person is in jail' : reason(c)])}</div>
    ${wasted ? `<p><b>${many(wasted, 'hearing')}</b> on the old list would have been wasted, and the file already showed it.</p>` : ''}
    <p><button class="btn main" data-act="openmine">Open the full list, with the proof</button></p></div>`;
}

const paintRun = () => { const at = $('#run'); if (at) at.innerHTML = demoRun(); };
const fail = message => { clearTimeout(demo.timer); demo.stage = 'pick'; demo.st = null; demo.error = message; paintRun(); };

function arrived(data) {                       // the new court replaces anything handed in before
  S.data.mine = data; delete S.plans.mine; S.taps.mine = []; S.sealed.mine = null; S.country = 'mine'; S.sel = S.page = S.focus = S.last = null; S.extra.sent = {};
  demo.stage = 'done'; if (S.tab === 'demo') draw(); $('#run')?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- on the court's own computer: the files go to the local server, and the AI reads them ---------- */
async function send(files) {
  await post('api/demo/clear', {});
  for (const f of files) {
    const r = await fetch('api/demo/file?name=' + encodeURIComponent(f.name), { method: 'POST', body: f });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || 'The file could not be sent');
  }
  await post('api/demo/start', { again: demo.again, country: S.country === 'us' ? 'us' : 'india' });
  follow();
}
async function follow() {
  try {
    const st = await get('api/demo/status'); demo.st = st;
    if (st.state === 'error') return fail(st.error);
    if (st.state === 'done') return arrived(await get('data/mine.json'));
    demo.stage = 'run'; paintRun(); demo.timer = setTimeout(follow, 700);
  } catch { fail('The Sunwai server stopped answering.'); }
}
async function demoOpen() {                    // coming back to this page while, or after, the AI was reading
  if (!S.about.live || S.data.mine || demo.stage === 'run') return;
  const st = await get('api/demo/status').catch(() => null);
  if (st?.state === 'reading') { demo.st = st; demo.stage = 'run'; demo.timer = setTimeout(follow, 700); }
  else if (st?.state === 'done') { demo.st = st; demo.stage = 'done'; S.data.mine = await get('data/mine.json'); }
}

/* ---------- on the public website: no AI, so the files are recognised and the saved reading is replayed ---------- */
async function unzip(buffer) {
  const v = new DataView(buffer), bytes = new Uint8Array(buffer), out = []; let end = buffer.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('That ZIP could not be opened');
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), long = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + long)), from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), packed = bytes.slice(from, from + size);
    if (name.toLowerCase().endsWith('.pdf') && (method === 0 || method === 8)) out.push(method ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : packed.buffer);
    at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}
async function replay(files) {
  const known = await get('demo/manifest.json'), pdfs = [];
  for (const f of files) { if (f.size > 60e6) throw new Error('That file is too big'); if (/\.zip$/i.test(f.name)) pdfs.push(...await unzip(await f.arrayBuffer())); else if (/\.pdf$/i.test(f.name)) pdfs.push(await f.arrayBuffer()); }
  const ids = new Set(); let strange = 0;
  for (const data of pdfs) { const id = known[[...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('')]; if (id) ids.add(id); else strange++; }
  if (!ids.size) throw new Error(pdfs.length ? 'This website replays the demo files only. To have the AI read your own files, run Sunwai on your computer: the steps are on GitHub, and no file ever leaves it.' : 'No PDF was found in that file.');
  await load('india');
  const cases = S.data.india.cases.filter(c => ids.has(c.id)), pages = cases.reduce((n, c) => n + c.pages, 0);
  const found = cases.flatMap(c => c.facts.map(f => ({ number: c.number, page: f.page, name: f.name, text: f.english || f.text })));
  demo.stage = 'run';
  const steps = still() ? 0 : 45;
  for (let i = 1; i <= steps; i++) {
    const part = i / steps;
    demo.st = { cases: cases.length, pages, done: Math.round(pages * part), found: found.slice(0, Math.ceil(found.length * part)), now: part < 1 ? `Reading ${cases[Math.min(cases.length - 1, Math.floor(cases.length * part))].number}` : 'Checking the dates and the law' };
    paintRun(); await sleep(140);
  }
  demo.st = { cases: cases.length, pages, done: pages, found: [], now: '' };
  if (strange) demo.st.note = strange;
  arrived({ ...S.data.india, cases, mine: true });
}

async function take(list) {
  const files = [...list]; if (!files.length || demo.stage === 'run') return;
  demo.error = ''; demo.st = { cases: 0, pages: 0, done: 0, found: [], now: 'Opening the files' }; demo.stage = 'run'; paintRun();
  try { if (S.about.live) await send(files); else { demo.stage = 'pick'; await replay(files); } }
  catch (e) { fail(e.message); }
}

document.addEventListener('change', e => { if (e.target.id === 'again') demo.again = e.target.checked; if (e.target.id === 'pick') { take(e.target.files); e.target.value = ''; } });
for (const type of ['dragover', 'drop']) document.addEventListener(type, e => {
  if (S.tab !== 'demo') return; e.preventDefault();             // a file dropped anywhere on this page must not replace it
  const box = $('#drop'); box?.classList.toggle('over', type === 'dragover' && box.contains(e.target));
  if (type === 'drop') take(e.dataTransfer.files);
});
after.more.push(async act => {
  if (act !== 'handin') return;
  try { take([new File([await (await fetch('demo/sunwai-court-40-cases.zip')).blob()], 'sunwai-court-40-cases.zip')]); } catch { fail('The case files could not be opened. Please try again.'); }
});
after.more.push(async act => { if (act === 'openmine') { S.country = 'mine'; S.sel = null; S.tab = 'tomorrow'; S.view = 'new'; history.pushState(null, '', '#tomorrow'); draw(true); } });
