import { makeRng } from './rng.js';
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
  if (session.mode !== 'practice') {
    s.mocks.push({ when: Date.now(), label: session.label, score: score(session), of: session.questions.length });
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

function home() {
  clearInterval(timer);
  session = null;
  const s = load();
  const cards = CATEGORIES.map((c) => {
    const st = s.cats[c.id];
    return `<button class="card" data-cat="${c.id}">
      <h3>${c.name}</h3><p>${c.blurb}</p>
      <span class="stat">${st ? `${pct(st.right, st.total)} of ${st.total} answered` : 'Not tried yet'}</span>
    </button>`;
  }).join('');
  const papers = PAPERS.map(
    (p) => `<span class="paper"><button data-paper="${p.id}">Paper ${p.id}</button><button class="ghost" data-print="${p.id}" title="Printable version with answer key">Print</button></span>`,
  ).join('');
  const history = s.mocks.length
    ? `<ul class="history">${s.mocks
        .slice()
        .reverse()
        .map((m) => `<li>${new Date(m.when).toLocaleDateString()} · ${m.label} · <b>${m.score}/${m.of}</b></li>`)
        .join('')}</ul>`
    : '<p class="muted">No timed papers taken yet.</p>';
  const exams = EXAMS.map((e) => `<button data-exam="${e.id}">Exam ${e.id}</button>`).join('');
  const levels = LEVELS.map((l) => `<option value="${l.id}" ${l.id === getLevel() ? 'selected' : ''}>${l.name}</option>`).join('');
  app.innerHTML = `
    <section>
      <h2>Sectioned exam</h2>
      <p>Seven separately timed sections in the order reported for the US admission test: ${EXAM_SECTIONS.map((x) => x.name.toLowerCase()).join(', ')}. ${EXAM_COUNT} questions, ${EXAM_MINUTES} minutes of working time. Inside a section you can skip and come back; once a section ends you cannot return to it.</p>
      <div class="row">${exams}<button class="primary" data-exam="random">Random exam</button></div>
    </section>
    <section>
      <h2>Difficulty</h2>
      <p><label>Figure questions: <select id="level">${levels}</select></label>
      <span class="muted">Changes matrix, figure analogy and figure sequence questions everywhere. Hard adds rotation and size progressions and two rules acting on one feature.</span></p>
    </section>
    <section>
      <h2>Timed practice papers</h2>
      <p>${MOCK_COUNT} mixed questions in ${MOCK_MINUTES} minutes, no feedback until the end. Papers A–E are fixed, so you can compare scores with a friend or retake one later. "Random paper" is new every time.</p>
      <div class="row">${papers}<button class="primary" data-paper="random">Random paper</button></div>
    </section>
    <section>
      <h2>Practise by question type</h2>
      <p>Ten untimed questions with an explanation after each one.</p>
      <div class="cards">${cards}</div>
    </section>
    <section>
      <h2>Your paper history</h2>
      ${history}
      <button class="ghost" id="reset">Clear my saved progress</button>
    </section>`;
  app.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => startPractice(b.dataset.cat)));
  app.querySelectorAll('[data-paper]').forEach((b) => (b.onclick = () => startMock(b.dataset.paper)));
  app.querySelectorAll('[data-print]').forEach((b) => (b.onclick = () => printPaper(b.dataset.print)));
  app.querySelectorAll('[data-exam]').forEach((b) => (b.onclick = () => startExam(b.dataset.exam)));
  app.querySelector('#level').onchange = (e) => save({ ...load(), level: Number(e.target.value) });
  app.querySelector('#reset').onclick = () => {
    save({ cats: {}, mocks: [], level: getLevel() });
    home();
  };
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
    <section>
      <h2>Section ${session.s + 1} of ${session.sections.length}: ${sec.name}</h2>
      <p>${sec.questions.length} questions in ${sec.minutes} minutes, about ${perQuestion} seconds each. You can skip questions and return to them until the time runs out or you end the section. You cannot come back to this section afterwards.</p>
      <ol class="sections">${session.sections.map((x, k) => `<li class="${k < session.s ? 'past' : k === session.s ? 'now' : ''}">${x.name} · ${x.questions.length} questions · ${x.minutes} min</li>`).join('')}</ol>
      <div class="row"><button class="primary" id="begin">Start section</button></div>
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
      <span>${where} · Question ${i + 1} of ${questions.length}</span>
      ${timed ? `<span id="clock" class="clock">${clock(Math.round((session.deadline - Date.now()) / 1000))}</span>` : '<span></span>'}
    </div>
    <p class="instr">${q.title}</p>
    <div class="prompt">${q.promptHtml}</div>
    <div class="options ${q.figureOptions ? 'figs' : ''}">${optionsHtml(q, chosen, reveal)}</div>
    ${reveal ? `<div class="explain ${chosen === q.answerIndex ? 'ok' : 'no'}"><b>${chosen === q.answerIndex ? 'Correct.' : 'Not quite.'}</b> ${q.explanation}</div>` : ''}
    <div class="row nav">
      ${timed ? `<button id="prev" ${i === 0 ? 'disabled' : ''}>Back</button>` : ''}
      ${timed || reveal ? `<button class="primary" id="next">${exam ? (chosen == null ? 'Skip' : 'Next') : last ? 'Finish' : 'Next'}</button>` : ''}
      ${exam ? '<button id="endsec">End section</button>' : ''}
      ${timed ? `<span class="muted">${answers.filter((a) => a != null).length} answered. Skip and come back if stuck.</span>` : '<span class="muted">Keys 1–6 answer, Enter continues.</span>'}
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
  const perCat = CATEGORIES.map((c) => {
    const idx = s.questions.map((q, i) => (q.category === c.id ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return '';
    const r = idx.filter((i) => s.answers[i] === s.questions[i].answerIndex).length;
    return `<tr><td>${c.name}</td><td>${r} / ${idx.length}</td></tr>`;
  }).join('');
  const perSection = (s.sections || [])
    .map((x) => {
      const r = x.questions.filter((q, k) => x.answers[k] === q.answerIndex).length;
      const done = x.questions.filter((_, k) => x.answers[k] != null).length;
      return `<tr><td>${x.name}</td><td>${r} / ${x.questions.length}</td><td class="muted">${done} answered in ${x.minutes} min</td></tr>`;
    })
    .join('');
  app.innerHTML = `
    <section>
      <h2>${s.label}: ${right} / ${total} (${pct(right, total)})</h2>
      <table class="breakdown">${perSection || perCat}</table>
      <p class="muted">This is a raw practice score, not an IQ estimate. Use it to find your weakest question type and to check that you are finishing in time.</p>
      <div class="row"><button class="primary" id="home">Back to start</button></div>
    </section>
    <section><h2>Review</h2>${reviewHtml(s)}</section>`;
  app.querySelector('#home').onclick = home;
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
