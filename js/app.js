import { makeRng } from './rng.js';
import { renderMarkdown } from './markdown.js';
import { CATEGORIES, EXAM_SECTIONS, LEVELS, buildExam, buildSet, mockPlan } from './generators/index.js';

const app = document.querySelector('#app');
const STORE = 'mensa-prep-v1';
const MOCK_MINUTES = 20;
const PAPERS = [
  { id: 'A', seed: 1946 },
  { id: 'B', seed: 2718 },
  { id: 'C', seed: 3141 },
  { id: 'D', seed: 4669 },
  { id: 'E', seed: 5772 },
];
const EXAMS = [
  { id: '1', seed: 6180 },
  { id: '2', seed: 1414 },
];
const EXAM_COUNT = EXAM_SECTIONS.reduce((n, s) => n + s.count, 0);
const EXAM_MINUTES = EXAM_SECTIONS.reduce((n, s) => n + s.minutes, 0);
const MOCK_COUNT = CATEGORIES.reduce((n, c) => n + c.mock, 0);
const catName = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.name]));

/* ---------- storage (per browser; fails quietly if unavailable) ---------- */
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || { cats: {}, mocks: [] };
  } catch {
    return { cats: {}, mocks: [] };
  }
}
function save(s) {
  try {
    localStorage.setItem(STORE, JSON.stringify(s));
  } catch {
    /* private mode etc. */
  }
}
function record(session) {
  const s = load();
  session.questions.forEach((q, i) => {
    if (session.answers[i] == null) return;
    const c = (s.cats[q.category] ||= { right: 0, total: 0 });
    c.total++;
    if (session.answers[i] === q.answerIndex) c.right++;
  });
  if (session.mode === 'practice') s.drills = (s.drills || 0) + 1;
  else {
    s.mocks.push({ when: Date.now(), kind: session.mode, label: session.label, score: score(session), of: session.questions.length });
    s.mocks = s.mocks.slice(-20);
  }
  save(s);
}

const getLevel = () => {
  const n = load().level;
  return LEVELS.some((l) => l.id === n) ? n : 2;
};
const levelTag = () => (getLevel() === 2 ? '' : ` (${LEVELS.find((l) => l.id === getLevel()).name.toLowerCase()})`);
const randomSeed = () => (Date.now() ^ (Math.random() * 2 ** 31)) >>> 0;

const score = (s) => s.questions.filter((q, i) => s.answers[i] === q.answerIndex).length;
const pct = (r, t) => (t ? `${Math.round((100 * r) / t)}%` : '—');
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`;

/* ---------- home ---------- */
let session = null;
let timer = null;

let tab = 'guide';
let doc = 'test-format';
const DOC_LIST = [['test-format', 'What to expect'], ['study-guide', 'Study plan'], ['sample-questions', 'Worked examples'], ['resources', 'Official resources']];
const docCache = {};
const DRILLS_GOAL = 3;
const isExam = (m) => m.kind === 'exam' || /exam/i.test(m.label);

// The guided path: each step is done from saved progress, and the first open one is "next".
function steps(s) {
  const papers = s.mocks.filter((m) => !isExam(m));
  const exams = s.mocks.filter(isExam);
  const drills = s.drills || 0;
  const tried = CATEGORIES.filter((c) => s.cats[c.id]?.total >= 3).sort((a, b) => s.cats[a.id].right / s.cats[a.id].total - s.cats[b.id].right / s.cats[b.id].total);
  const weak = (tried.length ? tried : CATEGORIES).slice(0, 3);
  const best = (list) => list.reduce((m, x) => Math.max(m, Math.round((100 * x.score) / x.of)), 0);
  return [
    {
      title: 'See what the test looks like',
      time: '3 min read',
      text: 'Seven short timed sections, 10 to 25 seconds a question. Know the format before you practise it.',
      done: !!s.read,
      doneNote: 'Read',
      actions: '<button class="primary" data-doc="test-format">Read the test format</button><button class="ghost" data-skipread>I already know it</button>',
    },
    {
      title: 'Take Paper A cold',
      time: `${MOCK_MINUTES} min`,
      text: `${MOCK_COUNT} mixed questions with no feedback until the end. This is your baseline and shows which question types cost you points.`,
      done: papers.length > 0,
      doneNote: `Best paper score ${best(papers)}%`,
      actions: '<button class="primary" data-paper="A">Start Paper A</button>',
    },
    {
      title: 'Drill your weakest question types',
      time: '5 min each',
      text: `Ten untimed questions with an explanation after each. ${tried.length ? 'These are your three lowest so far:' : 'Start with these:'}`,
      done: drills >= DRILLS_GOAL,
      progress: `${Math.min(drills, DRILLS_GOAL)} of ${DRILLS_GOAL} drills done`,
      doneNote: `${drills} drills done`,
      actions: weak.map((c, k) => `<button class="${k ? '' : 'primary'}" data-cat="${c.id}">${c.name}${s.cats[c.id] ? ` · ${pct(s.cats[c.id].right, s.cats[c.id].total)}` : ''}</button>`).join(''),
    },
    {
      title: 'Sit the seven-section exam',
      time: `${EXAM_MINUTES} min`,
      text: `${EXAM_COUNT} questions in seven separately timed sections, like the real thing. Skip and return inside a section; no going back to an earlier one.`,
      done: exams.length > 0,
      doneNote: `Best exam score ${best(exams)}%`,
      actions: '<button class="primary" data-exam="1">Start Exam 1</button>',
    },
    {
      title: 'Repeat until you finish in time',
      time: 'ongoing',
      text: 'Alternate drills with fresh papers and exams. Stop two days before the real test.',
      done: false,
      actions: '<button class="primary" data-exam="random">Random exam</button><button data-paper="random">Random paper</button>',
    },
  ];
}

function guideHtml(s) {
  const list = steps(s);
  const next = list.findIndex((x) => !x.done);
  const doneCount = list.filter((x) => x.done).length;
  const items = list
    .map((x, k) => {
      const state = x.done ? 'done' : k === next ? 'next' : 'later';
      return `<li class="step ${state}">
        <span class="dot">${x.done ? '✓' : k + 1}</span>
        <div class="body">
          <h3>${x.title} <span class="time">${x.done ? x.doneNote : x.time}</span></h3>
          ${state === 'done' ? '' : `<p>${x.text}</p>`}
          ${state === 'next' && x.progress ? `<p class="muted">${x.progress}</p>` : ''}
          ${state === 'next' ? `<div class="row">${x.actions}</div>` : ''}
        </div>
      </li>`;
    })
    .join('');
  return `
    <div class="pathhead">
      <h2>Your path to test day</h2>
      <span class="muted">Step ${Math.min(next + 1, list.length)} of ${list.length}</span>
    </div>
    <div class="bar"><i style="width:${(100 * doneCount) / (list.length - 1)}%"></i></div>
    <ol class="steps">${items}</ol>
    <p class="muted">Want something else? Use the tabs above to pick any drill, paper or exam directly.</p>`;
}

function readHtml() {
  const picks = DOC_LIST.map(([id, name]) => `<button data-doc="${id}" class="${id === doc ? 'on' : ''}">${name}</button>`).join('');
  return `
    <div class="seg docpick">${picks}</div>
    <article class="doc" id="doc"><p class="muted">Loading…</p></article>
    <div class="row"><button class="primary" data-tab="guide">Done reading, back to the guide</button></div>`;
}

async function loadDoc() {
  const want = doc;
  try {
    if (!docCache[want]) {
      const res = await fetch(`docs/${want}.md`);
      if (!res.ok) throw new Error(res.status);
      docCache[want] = renderMarkdown(await res.text());
    }
  } catch {
    docCache[want] = null;
  }
  const el = document.getElementById('doc');
  if (!el || doc !== want) return;
  el.innerHTML = docCache[want] ?? '<p>This page could not be loaded. Open the app through a web server (for example <code>npm start</code>), not as a file.</p>';
  el.querySelectorAll('[data-doc]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openDoc(a.dataset.doc); }));
}

function openDoc(id) {
  if (!DOC_LIST.some(([d]) => d === id)) return;
  if (session && !window.confirm('Leave this session? Your answers so far will be lost.')) return;
  doc = id;
  tab = 'read';
  if (id === 'test-format') save({ ...load(), read: true });
  home();
}

function drillsHtml(s) {
  const cards = CATEGORIES.map((c) => {
    const st = s.cats[c.id];
    return `<button class="card" data-cat="${c.id}">
      <h3>${c.name}</h3><p>${c.blurb}</p>
      <span class="stat">${st ? `${pct(st.right, st.total)} right · ${st.total} answered` : 'Not tried yet'}</span>
    </button>`;
  }).join('');
  const levels = LEVELS.map((l) => `<button data-level="${l.id}" class="${l.id === getLevel() ? 'on' : ''}">${l.name}</button>`).join('');
  return `
    <h2>Practise one question type</h2>
    <p class="muted">Ten untimed questions with an explanation after each one.</p>
    <div class="setting"><span>Difficulty</span><span class="seg">${levels}</span><span class="muted">Applies to every drill except general knowledge, and to papers and exams. Hard adds longer patterns, two-step problems, rarer words and logic traps.</span></div>
    <div class="cards">${cards}</div>`;
}

function testsHtml() {
  const papers = PAPERS.map((p) => `<span class="paper"><button data-paper="${p.id}">Paper ${p.id}</button><button class="ghost" data-print="${p.id}" title="Printable version with answer key">Print</button></span>`).join('');
  const exams = EXAMS.map((e) => `<button data-exam="${e.id}">Exam ${e.id}</button>`).join('');
  return `
    <div class="panel">
      <h2>Seven-section exam <span class="time">${EXAM_COUNT} questions · ${EXAM_MINUTES} min</span></h2>
      <p>Closest to the reported US test. Each section has its own clock:</p>
      <ol class="chips">${EXAM_SECTIONS.map((x) => `<li>${x.name}<span>${x.count} in ${x.minutes} min</span></li>`).join('')}</ol>
      <div class="row">${exams}<button class="primary" data-exam="random">Random exam</button></div>
    </div>
    <div class="panel">
      <h2>Mixed practice paper <span class="time">${MOCK_COUNT} questions · ${MOCK_MINUTES} min</span></h2>
      <p>One clock, every question type shuffled together. Papers A–E are fixed, so you can retake one later and compare.</p>
      <div class="row">${papers}<button class="primary" data-paper="random">Random paper</button></div>
    </div>`;
}

function progressHtml(s) {
  const rows = CATEGORIES.map((c) => {
    const st = s.cats[c.id];
    const p = st ? Math.round((100 * st.right) / st.total) : 0;
    return `<div class="meter"><span>${c.name}</span><div class="bar"><i style="width:${p}%"></i></div><b>${st ? `${p}%` : '—'}</b><span class="muted">${st ? `${st.total} answered` : 'not tried'}</span></div>`;
  }).join('');
  const history = s.mocks.length
    ? `<ul class="history">${s.mocks.slice().reverse().map((m) => `<li><span>${new Date(m.when).toLocaleDateString()}</span><span>${m.label}</span><b>${m.score}/${m.of} · ${pct(m.score, m.of)}</b></li>`).join('')}</ul>`
    : '<p class="muted">No timed papers or exams taken yet.</p>';
  return `
    <h2>Accuracy by question type</h2>
    <div class="meters">${rows}</div>
    <h2>Papers and exams</h2>
    ${history}
    <p class="muted">Raw practice scores, not IQ estimates. Saved in this browser only.</p>
    <button class="ghost" id="reset">Clear my saved progress</button>`;
}

function home() {
  clearInterval(timer);
  session = null;
  const s = load();
  const tabs = [['guide', 'Guide'], ['read', 'Read'], ['drills', 'Drills'], ['tests', 'Tests'], ['progress', 'Progress']];
  const body = { guide: guideHtml, read: readHtml, drills: drillsHtml, tests: testsHtml, progress: progressHtml }[tab](s);
  app.innerHTML = `
    <nav class="tabs">${tabs.map(([id, name]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${name}</button>`).join('')}</nav>
    <section class="view">${body}</section>`;
  const on = (sel, fn) => app.querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  on('[data-tab]', (b) => { tab = b.dataset.tab; home(); });
  on('[data-cat]', (b) => startPractice(b.dataset.cat));
  on('[data-paper]', (b) => startMock(b.dataset.paper));
  on('[data-print]', (b) => printPaper(b.dataset.print));
  on('[data-exam]', (b) => startExam(b.dataset.exam));
  on('[data-level]', (b) => { save({ ...load(), level: Number(b.dataset.level) }); home(); });
  const markRead = () => { save({ ...load(), read: true }); home(); };
  on('[data-skipread]', markRead);
  on('[data-doc]', (b) => openDoc(b.dataset.doc));
  if (tab === 'read') loadDoc();
  on('#reset', () => {
    if (!window.confirm('Clear all saved progress on this browser?')) return;
    save({ cats: {}, mocks: [], level: getLevel() });
    home();
  });
  window.scrollTo(0, 0);
}

function paperQuestions(id) {
  const rng = makeRng(id === 'random' ? randomSeed() : PAPERS.find((p) => p.id === id).seed);
  return buildSet(rng, mockPlan(rng), getLevel());
}

function startPractice(cat) {
  const rng = makeRng(randomSeed());
  session = { mode: 'practice', label: catName[cat], questions: buildSet(rng, Array(10).fill(cat), getLevel()), answers: [], i: 0 };
  render();
}

function startMock(id) {
  session = {
    mode: 'mock',
    label: (id === 'random' ? 'Random paper' : `Paper ${id}`) + levelTag(),
    questions: paperQuestions(id),
    answers: [],
    i: 0,
    deadline: Date.now() + MOCK_MINUTES * 60000,
  };
  runClock(finish);
  render();
}

function runClock(onTimeUp) {
  clearInterval(timer);
  timer = setInterval(() => {
    const left = Math.round((session.deadline - Date.now()) / 1000);
    const el = document.querySelector('#clock');
    if (el) el.textContent = clock(left);
    if (left <= 0) onTimeUp();
  }, 500);
}

/* ---------- sectioned exam ---------- */
function startExam(id) {
  const rng = makeRng(id === 'random' ? randomSeed() : EXAMS.find((e) => e.id === id).seed);
  session = {
    mode: 'exam',
    label: (id === 'random' ? 'Random exam' : `Exam ${id}`) + levelTag(),
    sections: buildExam(rng, getLevel()).map((s) => ({ ...s, answers: [] })),
    s: 0,
    questions: [],
    answers: [],
    i: 0,
  };
  sectionIntro();
}

// The clock only starts when the candidate presses Start, as with a proctor's "begin".
function sectionIntro() {
  clearInterval(timer);
  session.waiting = true;
  const sec = session.sections[session.s];
  const perQuestion = Math.round((sec.minutes * 60) / sec.questions.length);
  app.innerHTML = `
    <div class="qhead"><button class="ghost" id="quit">← Quit</button><span>${session.label}</span><span></span></div>
    <section class="view">
      <h2>Section ${session.s + 1} of ${session.sections.length}: ${sec.name}</h2>
      <p>${sec.questions.length} questions in ${sec.minutes} minutes, about ${perQuestion} seconds each. You can skip questions and return to them until the time runs out or you end the section. You cannot come back to this section afterwards.</p>
      <div class="row"><button class="primary big" id="begin">Start the ${sec.minutes}-minute clock</button></div>
      <ol class="steps compact">${session.sections.map((x, k) => `<li class="step ${k < session.s ? 'done' : k === session.s ? 'next' : 'later'}"><span class="dot">${k < session.s ? '✓' : k + 1}</span><div class="body"><h3>${x.name} <span class="time">${k < session.s ? `${x.answers.filter((a) => a != null).length} of ${x.questions.length} answered` : `${x.questions.length} questions · ${x.minutes} min`}</span></h3></div></li>`).join('')}</ol>
    </section>`;
  app.querySelector('#quit').onclick = home;
  app.querySelector('#begin').onclick = () => {
    session.waiting = false;
    session.questions = sec.questions;
    session.answers = sec.answers;
    session.i = 0;
    session.deadline = Date.now() + sec.minutes * 60000;
    runClock(endSection);
    render();
  };
  window.scrollTo(0, 0);
}

function endSection() {
  clearInterval(timer);
  if (session.s < session.sections.length - 1) {
    session.s++;
    return sectionIntro();
  }
  session.questions = session.sections.flatMap((x) => x.questions);
  session.answers = session.sections.flatMap((x) => Array.from(x.questions, (_, k) => x.answers[k]));
  finish();
}

function askEndSection() {
  const open = session.questions.length - session.answers.filter((a) => a != null).length;
  if (!open || window.confirm(`${open} question${open === 1 ? ' is' : 's are'} unanswered. End this section anyway? You cannot come back to it.`)) endSection();
}

/* ---------- question view ---------- */
function optionsHtml(q, chosen, reveal) {
  return q.options
    .map((o, k) => {
      let cls = 'opt';
      if (chosen === k) cls += ' chosen';
      if (reveal && k === q.answerIndex) cls += ' right';
      if (reveal && chosen === k && k !== q.answerIndex) cls += ' wrong';
      return `<button class="${cls}" data-k="${k}" ${reveal ? 'disabled' : ''}><span class="num">${k + 1}</span>${o}</button>`;
    })
    .join('');
}

function render() {
  const { questions, i, answers, mode } = session;
  const q = questions[i];
  const chosen = answers[i];
  const reveal = mode === 'practice' && chosen != null;
  const last = i === questions.length - 1;
  const timed = mode !== 'practice';
  const exam = mode === 'exam';
  const where = exam ? `${session.sections[session.s].name} (section ${session.s + 1} of ${session.sections.length})` : `${mode === 'mock' ? session.label + ' · ' : ''}${catName[q.category]}`;
  const palette = exam
    ? `<div class="palette">${questions.map((_, k) => `<button data-go="${k}" class="${k === i ? 'here' : ''} ${answers[k] != null ? 'done' : ''}" title="Question ${k + 1}${answers[k] != null ? ', answered' : ', not answered'}">${k + 1}</button>`).join('')}</div>`
    : '';
  app.innerHTML = `
    <div class="qhead">
      <button class="ghost" id="quit">← Quit</button>
      <span><b>${where}</b> · Question ${i + 1} of ${questions.length}</span>
      ${timed ? `<span id="clock" class="clock">${clock(Math.round((session.deadline - Date.now()) / 1000))}</span>` : '<span></span>'}
    </div>
    <div class="bar thin"><i style="width:${(100 * (timed ? answers.filter((a) => a != null).length : i + (reveal ? 1 : 0))) / questions.length}%"></i></div>
    <div class="qcard">
    <p class="instr">${q.title}</p>
    <div class="prompt">${q.promptHtml}</div>
    <div class="options ${q.figureOptions ? 'figs' : ''}">${optionsHtml(q, chosen, reveal)}</div>
    </div>
    ${reveal ? `<div class="explain ${chosen === q.answerIndex ? 'ok' : 'no'}"><b>${chosen === q.answerIndex ? 'Correct.' : 'Not quite.'}</b> ${q.explanation}</div>` : ''}
    <div class="row nav">
      ${timed ? `<button id="prev" ${i === 0 ? 'disabled' : ''}>Back</button>` : ''}
      ${timed || reveal ? `<button class="primary" id="next">${exam ? (chosen == null ? 'Skip' : 'Next') : last ? 'Finish' : 'Next'}</button>` : ''}
      ${exam ? '<button id="endsec">End section</button>' : ''}
      <span class="muted hint">${timed ? `${answers.filter((a) => a != null).length} of ${questions.length} answered · ` : ''}Keys 1–6 answer, Enter moves on</span>
    </div>
    ${palette}`;
  app.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { session.i = Number(b.dataset.go); render(); }));
  const end = app.querySelector('#endsec');
  if (end) end.onclick = askEndSection;
  app.querySelector('#quit').onclick = home;
  app.querySelectorAll('.opt').forEach((b) => (b.onclick = () => choose(Number(b.dataset.k))));
  const next = app.querySelector('#next');
  if (next) next.onclick = advance;
  const prev = app.querySelector('#prev');
  if (prev) prev.onclick = () => { session.i--; render(); };
}

function choose(k) {
  const q = session.questions[session.i];
  if (k >= q.options.length) return;
  if (session.mode === 'practice' && session.answers[session.i] != null) return;
  session.answers[session.i] = k;
  render();
}

function advance() {
  if (session.mode === 'exam') {
    // Wrap round to the next unanswered question; the section ends by the clock or the End button.
    const n = session.questions.length;
    const order = Array.from({ length: n - 1 }, (_, k) => (session.i + 1 + k) % n);
    const next = order.find((k) => session.answers[k] == null);
    if (next == null && session.answers[session.i] != null) return askEndSection();
    session.i = next ?? (session.i + 1) % n;
    return render();
  }
  if (session.i === session.questions.length - 1) return finish();
  session.i++;
  render();
}

document.addEventListener('keydown', (e) => {
  if (!session || session.done || session.waiting) return;
  if (/^[1-6]$/.test(e.key)) choose(Number(e.key) - 1);
  else if (e.key === 'Enter' && document.querySelector('#next')) {
    e.preventDefault();
    advance();
  }
});

/* ---------- results ---------- */
function reviewHtml(s) {
  return s.questions
    .map((q, i) => {
      const a = s.answers[i];
      const ok = a === q.answerIndex;
      return `<article class="review ${ok ? 'ok' : 'no'}">
        <h4>${i + 1}. ${catName[q.category]} — ${ok ? 'correct' : a == null ? 'not answered' : 'wrong'}</h4>
        <p class="instr">${q.title}</p>
        <div class="prompt">${q.promptHtml}</div>
        <div class="options ${q.figureOptions ? 'figs' : ''}">${optionsHtml(q, a, true)}</div>
        <div class="explain">${q.explanation}</div>
      </article>`;
    })
    .join('');
}

function finish() {
  clearInterval(timer);
  session.done = true;
  record(session);
  const s = session;
  const total = s.questions.length;
  const right = score(s);
  const line = (name, r, n, note = '') =>
    `<div class="meter"><span>${name}</span><div class="bar"><i style="width:${(100 * r) / n}%"></i></div><b>${r} / ${n}</b><span class="muted">${note}</span></div>`;
  const rows = s.sections
    ? s.sections.map((x) => line(x.name, x.questions.filter((q, k) => x.answers[k] === q.answerIndex).length, x.questions.length, `${x.answers.filter((a) => a != null).length} answered in ${x.minutes} min`))
    : CATEGORIES.map((c) => {
        const idx = s.questions.map((q, i) => (q.category === c.id ? i : -1)).filter((i) => i >= 0);
        return idx.length ? line(c.name, idx.filter((i) => s.answers[i] === s.questions[i].answerIndex).length, idx.length) : '';
      });
  const blank = s.questions.filter((_, i) => s.answers[i] == null).length;
  const wrongOnly = s.mode !== 'practice';
  app.innerHTML = `
    <section class="view">
      <p class="muted">${s.label}</p>
      <div class="scoreline"><span class="big">${right}<small> / ${total}</small></span><span class="pill">${pct(right, total)} correct</span>${blank ? `<span class="pill warn">${blank} left blank</span>` : ''}</div>
      <div class="meters">${rows.join('')}</div>
      <p class="muted">A raw practice score, not an IQ estimate. Drill the shortest bars next${blank ? ', and guess rather than leave blanks' : ''}.</p>
      <div class="row"><button class="primary" id="home">Back to your path</button>${wrongOnly ? '<label class="check"><input type="checkbox" id="misses" checked> Review only the ones I missed</label>' : ''}</div>
    </section>
    <section class="${wrongOnly ? 'misses' : ''}" id="review"><h2>Review</h2>${reviewHtml(s)}</section>`;
  app.querySelector('#home').onclick = () => { tab = 'guide'; home(); };
  const misses = app.querySelector('#misses');
  if (misses) misses.onchange = () => app.querySelector('#review').classList.toggle('misses', misses.checked);
  window.scrollTo(0, 0);
}

/* ---------- printable paper ---------- */
function printPaper(id) {
  const qs = paperQuestions(id);
  const body = qs
    .map(
      (q, i) => `<article class="review">
        <h4>${i + 1}. ${q.title}</h4>
        <div class="prompt">${q.promptHtml}</div>
        <div class="options ${q.figureOptions ? 'figs' : ''}">${q.options.map((o, k) => `<div class="opt"><span class="num">${k + 1}</span>${o}</div>`).join('')}</div>
      </article>`,
    )
    .join('');
  const keyHtml = qs.map((q, i) => `<li><b>${q.answerIndex + 1}</b> — ${q.explanation}</li>`).join('');
  app.innerHTML = `
    <div class="row noprint"><button class="ghost" id="home">← Back</button><button class="primary" id="print">Print / save as PDF</button></div>
    <h2>Practice Paper ${id}</h2>
    <p>${MOCK_COUNT} questions · ${MOCK_MINUTES} minutes · no calculator. Original practice material, not an official Mensa test.</p>
    ${body}
    <section class="key"><h2>Answer key — Paper ${id}</h2><ol>${keyHtml}</ol></section>`;
  app.querySelector('#home').onclick = home;
  app.querySelector('#print').onclick = () => window.print();
  window.scrollTo(0, 0);
}

home();

document.querySelectorAll('header [data-doc]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openDoc(a.dataset.doc); }));
