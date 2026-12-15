// The test dashboard (provided). Same words as Jest or Vitest: describe, test, expect.
// tests.html sets window.TEST_CONFIG (title, steps, your files), then loads this file.
// Nothing to install: open tests.html in your browser.

const suites = [];
let currentSuite = null;

function describe(name, define) {
  const step = Number((name.match(/Étape (\d+)/) || [])[1] ?? suites.length + 1);
  const file = (name.match(/\(([^)]+)\)\s*$/) || [])[1] ?? '';
  currentSuite = { name, step, title: name.replace(/^Étape \d+\s*·\s*/, '').replace(/\s*\([^)]+\)\s*$/, ''), file, tests: [] };
  suites.push(currentSuite);
  define();
  currentSuite = null;
}

/**
 * @param {string} name starts with ★, ★★ or ★★★
 * @param {Function} run the test
 * @param {{where?: string, hint?: string, section?: string}} [help] where to look, a hint, a chapter anchor
 */
function test(name, run, help = {}) {
  const stars = (name.match(/^(★+)/) || ['', ''])[1].length || 1;
  const id = `${currentSuite.step}-${currentSuite.tests.length + 1}`;
  currentSuite.tests.push({ id, suite: currentSuite, name: name.replace(/^★+\s*/, ''), stars, run, help });
}

class AssertionError extends Error {
  constructor(message, expected, received) {
    super(message);
    this.expected = expected;
    this.received = received;
  }
}

function show(value) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value instanceof Promise) return 'une promesse (il manque un await ?)';
  try {
    const text = JSON.stringify(value);
    return text === undefined ? String(value) : text;
  } catch {
    return String(value);
  }
}

const shorten = (text) => (text.length > 300 ? `${text.slice(0, 300)}…` : text);

function expect(actual) {
  const fail = (message, expected, received = show(actual)) => {
    throw new AssertionError(message, expected, shorten(received));
  };
  const has = (item) => Boolean(actual) && actual.includes(item);
  return {
    not: {
      toContain(item) {
        if (has(item)) fail(`attendu que la valeur ne contienne pas ${show(item)}`, `rien qui contienne ${show(item)}`);
      },
    },
    toBe(expected) {
      if (actual !== expected) fail(`attendu ${show(expected)}, reçu ${show(actual)}`, show(expected));
    },
    toEqual(expected) {
      if (show(actual) !== show(expected)) fail(`attendu ${show(expected)}, reçu ${show(actual)}`, show(expected));
    },
    toHaveLength(length) {
      if (!actual || actual.length !== length) {
        fail(`attendu une longueur de ${length}`, `une longueur de ${length}`, actual ? `une longueur de ${actual.length}` : show(actual));
      }
    },
    toContain(item) {
      if (!has(item)) fail(`attendu que ${show(actual)} contienne ${show(item)}`, `quelque chose qui contient ${show(item)}`);
    },
    toBeTruthy() {
      if (!actual) fail(`attendu une valeur vraie, reçu ${show(actual)}`, 'une valeur vraie');
    },
    async toReject() {
      try {
        await actual;
      } catch {
        return;
      }
      fail('attendu une erreur, mais la promesse a réussi', 'une erreur', 'aucune erreur');
    },
  };
}

// ---------- Network capture: what the test sent, what your server answered ----------

let exchanges = [];
const realFetch = window.fetch.bind(window);

function describeBody(body) {
  if (body instanceof FormData) return [...body.entries()].map(([key, value]) => `${key} = ${value}`);
  if (typeof body === 'string') return [body];
  return [];
}

window.fetch = async (input, options = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const exchange = { method: (options.method || 'GET').toUpperCase(), url, sent: describeBody(options.body), status: null, text: '' };
  exchanges.push(exchange);
  const response = await realFetch(input, options);
  exchange.status = response.status;
  exchange.statusText = response.statusText;
  response.clone().text().then((text) => { exchange.text = text; }).catch(() => {});
  return response;
};

// ---------- Running ----------

async function runTest(test) {
  exchanges = [];
  const started = performance.now();
  try {
    await test.run();
    test.result = { ok: true };
  } catch (error) {
    test.result = error instanceof AssertionError
      ? { ok: false, message: error.message, expected: error.expected, received: error.received }
      : { ok: false, message: `Erreur : ${error.message}`, received: error.message };
  }
  await new Promise((resolve) => setTimeout(resolve, 0)); // lets the response texts arrive
  test.result.ms = Math.round(performance.now() - started);
  // The request worth showing: the last one to a file of this step (the setup calls are skipped).
  const files = (test.suite.file || '').split(/,\s*/).filter(Boolean).map((file) => file.split('/').pop());
  const useful = exchanges.filter((exchange) => !exchange.url.includes('tests/cleanup.php'));
  const ofStep = useful.filter((exchange) => files.some((file) => exchange.url.includes(file)));
  test.result.exchanges = (ofStep.length ? ofStep : useful).slice(-1);
}

// ---------- Display ----------

const config = Object.assign({ title: 'Tests', steps: {}, chapterBase: '', markers: {} }, window.TEST_CONFIG);
const params = new URLSearchParams(location.search);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const starsText = (count) => '★'.repeat(count);
const levelColor = (ratio) => (ratio >= 1 ? 'var(--ok)' : ratio >= 0.5 ? 'var(--mid)' : 'var(--ko)');

function prettyJson(text) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text.length > 600 ? `${text.slice(0, 600)}…` : text;
  }
}

function chapterLink(suite, test) {
  const step = config.steps[suite.step] || {};
  if (!step.chapter) return null;
  return `${config.chapterBase}${step.chapter}#${test.help.section || `level-${test.stars}`}`;
}

function runUrl(extra) {
  const query = new URLSearchParams(extra);
  return `${location.pathname}?${query}`;
}

function renderTest(suite, test, open) {
  const result = test.result;
  const card = el('article', `test ${result ? (result.ok ? 'is-ok' : 'is-ko') : 'is-skipped'}`);
  card.id = `test-${test.id}`;
  const row = el('div', 'test-row');
  row.append(
    el('span', 'badge', result ? (result.ok ? '✓ OK' : '✗ À FAIRE') : 'Non lancé'),
    el('span', 'stars', starsText(test.stars)),
    el('span', 'test-name', test.name),
    el('span', 'ms', result ? `${result.ms} ms` : ''),
  );
  const runOne = el('a', 'button button-ghost', '▶ Ce test');
  runOne.href = runUrl({ test: test.id });
  row.append(runOne);
  card.append(row);

  if (result && !result.ok) {
    const details = el('div', 'test-details');
    if (!open) details.hidden = true;
    row.classList.add('clickable');
    row.addEventListener('click', (event) => {
      if (event.target.closest('a')) return;
      details.hidden = !details.hidden;
    });

    const verdict = el('div', 'verdict');
    if (result.expected !== undefined) {
      const expected = el('div');
      expected.append(el('span', 'label', 'Attendu'), el('code', 'value', result.expected));
      verdict.append(expected);
    }
    const received = el('div');
    received.append(el('span', 'label', result.expected !== undefined ? 'Reçu' : 'Erreur'), el('code', 'value value-ko', result.received ?? result.message));
    verdict.append(received);
    details.append(verdict);

    for (const exchange of result.exchanges) {
      const io = el('div', 'io');
      const sent = el('div', 'code-box');
      const sentBar = el('div', 'code-bar');
      sentBar.append(el('span', '', 'Ce que le test a envoyé'), el('span', 'pill pill-method', exchange.method));
      sent.append(sentBar, el('pre', '', [exchange.url, ...exchange.sent].join('\n')));
      const answer = el('div', 'code-box');
      const answerBar = el('div', 'code-bar');
      const okStatus = exchange.status >= 200 && exchange.status < 300;
      const noAnswer = exchange.status === null;
      answerBar.append(el('span', '', 'Ce que le serveur a répondu'), el('span', `pill ${okStatus ? 'pill-status' : 'pill-error'}`, noAnswer ? 'Aucune réponse' : `${exchange.status} ${exchange.statusText || ''}`.trim()));
      answer.append(answerBar, el('pre', '', noAnswer
        ? "Pas de réponse : l'adresse est fausse, le serveur est arrêté ou la connexion a coupé."
        : prettyJson(exchange.text || '(réponse vide)')));
      io.append(sent, answer);
      details.append(io);
    }

    const help = el('div', 'help');
    const where = el('div', 'help-box');
    where.append(el('span', 'label', 'Où chercher'), el('code', 'help-main', test.help.where || suite.file));
    help.append(where);
    const link = chapterLink(suite, test);
    if (link) {
      const reread = el('div', 'help-box help-reread');
      const anchor = el('a', 'help-link', 'Ouvrir la section ↗');
      anchor.href = link;
      anchor.target = '_blank';
      reread.append(el('span', 'label', 'Relire'), el('strong', 'help-main', `Étape ${suite.step} · niveau ${starsText(test.stars)}`), anchor);
      help.append(reread);
    }
    if (test.help.hint) {
      const hint = el('div', 'help-box help-hint');
      const reveal = el('button', 'help-link', 'Voir l’indice');
      const text = el('p', 'hint-text', test.help.hint);
      text.hidden = true;
      reveal.addEventListener('click', () => {
        text.hidden = false;
        reveal.hidden = true;
      });
      hint.append(el('span', 'label', 'Un indice ?'), el('span', 'help-sub', 'Essaie d’abord sans.'), reveal, text);
      help.append(hint);
    }
    details.append(help);
    card.append(details);
  }
  return card;
}

function ratioOf(tests) {
  const ran = tests.filter((test) => test.result);
  return { passed: ran.filter((test) => test.result.ok).length, total: tests.length, ran: ran.length };
}

function renderBar(ratio) {
  const bar = el('div', 'bar');
  const fill = el('div', 'bar-fill');
  fill.style.width = `${Math.round(ratio * 100)}%`;
  fill.style.background = levelColor(ratio);
  bar.append(fill);
  return bar;
}

function render(selectedStep) {
  const all = suites.flatMap((suite) => suite.tests);
  const { passed, total } = ratioOf(all);
  const ratio = total ? passed / total : 0;

  // Gauge: from red (0 %) to green (100 %).
  const gauge = document.querySelector('#gauge');
  gauge.style.setProperty('--ratio', ratio);
  gauge.style.setProperty('--gauge-color', `hsl(${Math.round(ratio * 120)} 62% 44%)`);
  document.querySelector('#gauge-value').textContent = `${passed}/${total}`;

  const levels = document.querySelector('#levels');
  levels.replaceChildren();
  for (const level of [1, 2, 3]) {
    const tests = all.filter((test) => test.stars === level);
    if (!tests.length) continue;
    const stats = ratioOf(tests);
    const row = el('div', 'level');
    const line = el('div', 'level-line');
    line.append(el('span', 'stars', starsText(level)), el('span', 'level-count', `${stats.passed}/${stats.total}`));
    row.append(line, renderBar(stats.passed / stats.total));
    levels.append(row);
  }

  const stepList = document.querySelector('#steps');
  stepList.replaceChildren();
  for (const suite of suites) {
    const stats = ratioOf(suite.tests);
    const done = stats.passed === stats.total;
    const item = el('a', `step${suite.step === selectedStep ? ' is-active' : ''}`);
    item.href = `#step-${suite.step}`;
    item.addEventListener('click', (event) => {
      event.preventDefault();
      history.replaceState(null, '', `${location.search}#step-${suite.step}`);
      render(suite.step);
    });
    const line = el('div', 'step-line');
    line.append(el('span', `step-icon${done ? ' is-done' : ''}`, done ? '✓' : '○'), el('span', 'step-name', `Étape ${suite.step} · ${suite.title}`), el('span', 'step-count', `${stats.passed}/${stats.total}`));
    item.append(line, renderBar(stats.total ? stats.passed / stats.total : 0));
    stepList.append(item);
  }

  const suite = suites.find((candidate) => candidate.step === selectedStep) || suites[0];
  if (!suite) return;

  // The filters sort the tests of the step shown below, so they count that step only:
  // Tous = À faire + Réussis + Non lancés (a test of another step, or skipped by ?test=).
  const shown = suite.tests;
  const failed = shown.filter((test) => test.result && !test.result.ok).length;
  const notRun = shown.filter((test) => !test.result).length;
  document.querySelector('#count-all').textContent = `Tous · ${shown.length}`;
  document.querySelector('#count-ko').textContent = `À faire · ${failed}`;
  document.querySelector('#count-ok').textContent = `Réussis · ${shown.filter((test) => test.result?.ok).length}`;
  const notRunButton = document.querySelector('#count-skipped');
  if (notRunButton) {
    notRunButton.textContent = `Non lancés · ${notRun}`;
    notRunButton.hidden = notRun === 0;
  }
  document.querySelector('#step-kicker').textContent = `Étape ${suite.step}`;
  document.querySelector('#step-title').textContent = suite.title;
  document.querySelector('#step-files').textContent = suite.file;
  document.querySelector('#run-step').href = runUrl({ step: suite.step });
  const chapter = config.steps[suite.step]?.chapter;
  const chapterButton = document.querySelector('#open-chapter');
  chapterButton.hidden = !chapter;
  if (chapter) chapterButton.href = config.chapterBase + chapter;

  const filter = document.body.dataset.filter || 'all';
  const list = document.querySelector('#tests');
  list.replaceChildren();
  let firstFailOpened = false;
  for (const test of suite.tests) {
    const isKo = test.result && !test.result.ok;
    if (filter === 'ko' && !isKo) continue;
    if (filter === 'ok' && !test.result?.ok) continue;
    if (filter === 'skipped' && test.result) continue;
    const open = isKo && (location.hash === `#test-${test.id}` || (!firstFailOpened && !location.hash.startsWith('#test-')));
    if (open) firstFailOpened = true;
    list.append(renderTest(suite, test, open));
  }
  if (!list.children.length) list.append(el('p', 'empty', filter === 'ko' ? 'Rien à faire dans cette étape : bravo !' : 'Aucun test à afficher.'));
}

/**
 * A syntax error stops a whole file: every function in it becomes "not defined".
 * Each file is checked through one function it always defines, and the error says so plainly.
 */
function showLoadErrors() {
  const box = document.querySelector('#load-errors');
  for (const [file, name] of Object.entries(config.markers)) {
    let defined = false;
    try {
      defined = typeof eval(name) === 'function';
    } catch {
      defined = false;
    }
    if (!defined) {
      box.append(el('p', 'load-error', `${file} n'a pas pu être lu : il contient sûrement une erreur de syntaxe (une parenthèse, une accolade ou une virgule). Ouvre la console (F12) : elle donne la ligne exacte. Corrige-la, puis relance les tests.`));
    }
  }
  if (config.needsServer && location.protocol === 'file:') {
    box.append(el('p', 'load-error', `Ces tests appellent ton PHP : ouvre-les par le serveur, pas en double-cliquant. Adresse : ${config.needsServer}`));
  }
}

function loadScripts(paths) {
  // ?v= forces the browser to read your latest version of each file.
  return paths.reduce((previous, path) => previous.then(() => new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `${path}?v=${Date.now()}`;
    script.onload = resolve;
    script.onerror = resolve;
    document.head.append(script);
  })), Promise.resolve());
}

async function start() {
  document.title = `Pokédex · Tests · ${config.title}`;
  document.querySelector('#day').textContent = config.title;
  await loadScripts([...(config.files || []), ...(config.tests || [])]);
  showLoadErrors();

  const onlyTest = params.get('test');
  const onlyStep = params.get('step');
  const toRun = suites.flatMap((suite) => suite.tests.filter((test) => (onlyTest ? test.id === onlyTest : !onlyStep || String(suite.step) === onlyStep)));
  const status = document.querySelector('#last-run');
  status.textContent = 'Tests en cours…';
  for (const test of toRun) await runTest(test);

  const scope = onlyTest ? 'Un test lancé' : onlyStep ? `Étape ${onlyStep} lancée` : 'Tous les tests lancés';
  status.textContent = `${scope} à ${new Date().toLocaleTimeString('fr-FR')}`;
  document.querySelector('#run-all').href = location.pathname;

  const hashStep = Number((location.hash.match(/step-(\d+)/) || [])[1]);
  const testStep = onlyTest ? Number(onlyTest.split('-')[0]) : null;
  const firstKo = suites.find((suite) => suite.tests.some((test) => test.result && !test.result.ok));
  const selected = hashStep || testStep || (onlyStep && Number(onlyStep)) || firstKo?.step || suites[0]?.step;
  render(selected);

  for (const button of document.querySelectorAll('[data-filter-button]')) {
    button.addEventListener('click', () => {
      document.body.dataset.filter = button.dataset.filterButton;
      for (const other of document.querySelectorAll('[data-filter-button]')) other.classList.toggle('is-active', other === button);
      render(Number((location.hash.match(/step-(\d+)/) || [])[1]) || selected);
    });
  }

  // Coming back to this tab after editing your code: the same tests run again.
  const auto = document.querySelector('#auto-rerun');
  auto.checked = localStorage.getItem('tests-auto-rerun') !== 'off';
  auto.addEventListener('change', () => localStorage.setItem('tests-auto-rerun', auto.checked ? 'on' : 'off'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && auto.checked) location.reload();
  });
}

window.addEventListener('DOMContentLoaded', start);
