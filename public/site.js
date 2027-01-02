// @ts-check
import { monthTable, nameOf, picture, rowsOf } from './iftar.js';
import { ask, callText, draw } from './render.js';

/** @param {string} query @param {ParentNode} [root] @returns {any[]} */
const all = (query, root = document) => [...root.querySelectorAll(query)];

// Light and dark. The first choice follows the device, until someone picks.
document.querySelector('.theme')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
});

const burger = document.querySelector('.burger');
const menu = document.getElementById('menu');
/** @param {boolean} open */
const setMenu = (open) => { burger?.setAttribute('aria-expanded', String(open)); menu?.toggleAttribute('data-open', open); };
burger?.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
menu?.addEventListener('click', (event) => { if (/** @type {Element} */ (event.target).closest('a')) setMenu(false); });

// The setup box shows the steps for one app, and remembers which.
const picker = /** @type {HTMLDetailsElement | null} */ (document.querySelector('.picker'));
if (picker) {
  const choices = all('[name=app]');
  /** @param {string} id */
  const show = (id) => all('[data-app]').forEach((box) => (box.hidden = box.dataset.app !== id));
  try {
    const last = choices.find((choice) => choice.value === localStorage.getItem('app'));
    if (last) { last.checked = true; show(last.value); }
  } catch {}
  for (const choice of choices) {
    choice.addEventListener('change', () => {
      show(choice.value);
      try { localStorage.setItem('app', choice.value); } catch {}
    });
    // A click closes the list. Arrow keys also "click" a radio button, with no pointer position.
    choice.addEventListener('click', (/** @type {MouseEvent} */ event) => { if (event.detail) picker.open = false; });
  }
  picker.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' && !(event.key === 'Enter' && /** @type {Element} */ (event.target).matches('input'))) return;
    event.preventDefault();
    picker.open = false;
    picker.querySelector('summary')?.focus();
  });
  picker.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !picker.contains(/** @type {Node} */ (event.relatedTarget))) picker.open = false;
  });
  addEventListener('pointerdown', (event) => { if (!picker.contains(/** @type {Node} */ (event.target))) picker.open = false; });
}

for (const button of all('.copier')) {
  const box = button.closest('.code, .prompt');
  const label = button.querySelector('span');
  const hint = box.querySelector('.hint');
  const before = label?.textContent;
  /** @type {ReturnType<typeof setTimeout>} */
  let timer;
  button.addEventListener('click', async () => {
    const code = box.querySelector('code');
    let done = true;
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      done = false;
      getSelection()?.selectAllChildren(code);
    }
    button.toggleAttribute('data-copied', done);
    if (label) label.textContent = done ? button.dataset.done : button.dataset.select;
    if (hint) hint.textContent = done ? hint.dataset.copied : hint.dataset.selected;
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.removeAttribute('data-copied');
      if (label) label.textContent = before;
      if (hint) hint.textContent = '';
    }, 3000);
  });
}

const tabs = all('[role=tab]');
/** @param {number} index */
function open(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    /** @type {HTMLElement} */ (document.getElementById(tab.getAttribute('aria-controls'))).hidden = i !== index;
  });
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => open(i));
  tab.addEventListener('keydown', (/** @type {KeyboardEvent} */ event) => {
    const forward = document.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = document.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const to = event.key === forward ? i + 1 : event.key === back ? i - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    const next = (to + tabs.length) % tabs.length;
    open(next);
    tabs[next].focus();
  });
});

/** Calls a tool the way an AI app does. The answer comes as JSON, or as one event holding JSON.
 * @param {string} name @param {object} input */
async function callTool(name, input) {
  const response = await fetch('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = await response.text();
  const event = text.split('\n').filter((line) => line.startsWith('data:')).pop();
  const { result } = JSON.parse(event ? event.slice(5) : text);
  if (!result) throw new Error('No result');
  return result;
}

const words = document.getElementById('words');
if (words) {
  const { lang, t } = JSON.parse(words.textContent ?? '');
  for (const form of all('[data-tool]')) {
    const { tool, name } = form.dataset;
    const button = form.querySelector('.run');
    const [problem, answer, src] = ['.problem', '.answer', '.src'].map((query) => form.querySelector(query));
    /** Whether a field goes with the chosen kind or topic. @param {any} field */
    const belongs = (field) => field.dataset.for.split(' ').includes((form.elements.kind ?? form.elements.topic ?? form.elements.about ?? form.elements.problem ?? form.elements.who).value);
    const input = () => {
      /** @type {Record<string, unknown>} */
      const values = Object.fromEntries(new FormData(form));
      for (const field of all('[type=number]', form)) values[field.name] = Number(field.value);
      for (const field of all('[data-json]', form)) values[field.name] = JSON.parse(field.value);
      for (const field of all('[data-optional]', form)) if (!field.value.trim()) delete values[field.name];
      for (const field of all('[data-for]', form)) if (!belongs(field)) delete values[field.name];
      return values;
    };
    const sourceName = src.querySelector('a').textContent;
    /** Shows only the pay levels of the chosen job. */
    const showLevels = () => {
      const { job, level } = form.elements;
      if (!job || !level) return;
      for (const option of all('[data-jobs]', level)) option.hidden = option.disabled = !option.dataset.jobs.split(' ').includes(job.value);
      for (const group of all('optgroup', level)) group.hidden = all('option', group).every((/** @type {any} */ option) => option.hidden);
      if (level.selectedOptions[0]?.disabled) level.value = '';
      level.parentElement.hidden = all('optgroup', level).every((/** @type {any} */ group) => group.hidden);
    };
    /** Shows only the fields that belong to the chosen kind. */
    const showFields = () => {
      for (const field of all('[data-for]', form)) field.parentElement.hidden = !belongs(field);
      showLevels();
    };
    showFields();
    const showQuestion = () => {
      showFields();
      form.querySelector('.q').innerHTML = ask(tool, input(), lang, t);
      form.querySelector('.call pre').innerHTML = callText(input());
    };
    /** Keeps an answer on screen only while it answers the question above it. @param {boolean} shown */
    const showAnswer = (shown) => { answer.hidden = src.hidden = !shown; };
    let answered = JSON.stringify(input());
    const matches = () => JSON.stringify(input()) === answered;
    form.addEventListener('input', () => { showQuestion(); problem.hidden = true; showAnswer(matches()); });
    // A field that needs correcting must be visible for the browser to point at it.
    form.addEventListener('invalid', () => { form.querySelector('.edit').open = true; }, true);
    form.addEventListener('submit', async (/** @type {SubmitEvent} */ event) => {
      // The example was recorded on some day. Once that is over, ask about tomorrow.
      for (const field of all('[data-ahead]', form)) {
        const date = (/** @type {number} */ days) => new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
        if (field.value < date(0) && (!field.max || date(1) <= field.max)) {
          field.value = date(1);
          field.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      event.preventDefault();
      if (button.disabled) return;
      const sent = input();
      const text = button.querySelector('span');
      button.disabled = true;
      text.textContent = t.demo.checking;
      problem.hidden = true;
      showQuestion();
      try {
        const result = await callTool(name, sent);
        if (JSON.stringify(sent) !== JSON.stringify(input())) return; // The question changed meanwhile.
        if (result.isError) {
          // The tools explain themselves in English, for the AI to translate.
          problem.innerHTML = '<span></span> <span lang="en" dir="ltr"></span>';
          problem.firstChild.textContent = t.demo.answered;
          problem.lastChild.textContent = result.content[0].text;
          problem.hidden = false;
          showAnswer(false);
        } else {
          answer.innerHTML = draw(tool, result.structuredContent, lang, t);
          answered = JSON.stringify(sent);
          src.querySelector('.state').textContent = t.demo.live;
          src.querySelector('.state').dataset.live = '';
          src.querySelector('time').hidden = true;
          // Calculated prayer times must not carry the institute's name, and each paper has its own ministry.
          const { source, official } = result.structuredContent;
          const link = src.querySelector('a');
          link.href = source.url;
          link.textContent = official === false || tool === 'paperwork' || tool === 'complain' || tool === 'visit' || tool === 'farm' || sent.who === 'university' ? source.name : sourceName;
          showAnswer(true);
        }
      } catch {
        problem.textContent = t.demo.failed;
        problem.hidden = false;
      } finally {
        button.disabled = false;
        text.textContent = t.demo.check;
      }
    });
  }
}

// The iftar page: a town gives a table, a picture and a calendar file.
const iftar = document.getElementById('iftar');
if (iftar) {
  const { lang, from, towns, w } = JSON.parse(document.getElementById('iftar-data')?.textContent ?? '');
  const canvas = /** @type {HTMLCanvasElement} */ (iftar.querySelector('canvas'));
  const [town, beforeIftar, beforeFast] = /** @type {[HTMLSelectElement, HTMLSelectElement, HTMLSelectElement]} */ (['#town', '#before-iftar', '#before-fast'].map((query) => iftar.querySelector(query)));
  const [save, share, add] = ['save', 'share', 'add'].map((act) => /** @type {any} */ (iftar.querySelector(`[data-act=${act}]`)));
  const problem = /** @type {HTMLElement} */ (iftar.querySelector('[role=status]'));
  /** One drawing at a time, so that a quick change of town never leaves the wrong picture. */
  let drawing = Promise.resolve();
  /** @returns {Promise<File>} */
  const file = async () => {
    await drawing;
    const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
    if (!blob) throw new Error('No picture');
    return new File([/** @type {Blob} */ (blob)], `iftar-${town.value}.png`, { type: 'image/png' });
  };
  const link = () => {
    const query = new URLSearchParams({ lang });
    if (beforeIftar.value) query.set('iftar', beforeIftar.value);
    if (beforeFast.value) query.set('fast', beforeFast.value);
    add.href = `/iftar/${town.value}.ics?${query}`;
  };
  const show = () => {
    const one = towns[town.value];
    const rows = rowsOf(from, one);
    /** @type {HTMLElement} */ (iftar.querySelector('.answer')).innerHTML = monthTable(rows, lang, w);
    canvas.setAttribute('aria-label', w.alt.replace('{town}', nameOf(lang, one)));
    drawing = drawing.then(() => picture(canvas, one, rows, lang, w)).catch(() => { problem.textContent = w.failed; problem.hidden = false; });
    link();
  };
  // A shared address can name the town: /iftar/?town=sfax
  const asked = new URLSearchParams(location.search).get('town') ?? '';
  if (Object.hasOwn(towns, asked)) town.value = asked;
  show();
  town.addEventListener('change', () => {
    show();
    try { history.replaceState(null, '', `?town=${town.value}`); } catch {}
  });
  for (const field of [beforeIftar, beforeFast]) field.addEventListener('change', link);
  save.addEventListener('click', async () => {
    try {
      const image = await file();
      const down = document.createElement('a');
      down.href = URL.createObjectURL(image);
      down.download = image.name;
      down.click();
      setTimeout(() => URL.revokeObjectURL(down.href), 10_000);
    } catch { problem.textContent = w.failed; problem.hidden = false; }
  });
  share.hidden = !navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] });
  share.addEventListener('click', async () => {
    try {
      await navigator.share({ files: [await file()], title: `${w.page} · ${nameOf(lang, towns[town.value])}` });
    } catch (error) {
      if (/** @type {Error} */ (error).name !== 'AbortError') { problem.textContent = w.failed; problem.hidden = false; }
    }
  });
}
