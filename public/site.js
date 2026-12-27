// @ts-check
import { callText, draw } from './render.js';

/** @param {string} query @param {ParentNode} [root] @returns {any[]} */
const all = (query, root = document) => [...root.querySelectorAll(query)];

// The setup box shows the steps for one app, and remembers which.
const picker = /** @type {HTMLSelectElement | null} */ (document.getElementById('app'));
if (picker) {
  const show = () => all('[data-app]').forEach((box) => (box.hidden = box.dataset.app !== picker.value));
  try {
    const last = localStorage.getItem('app');
    if (last && [...picker.options].some((option) => option.value === last)) picker.value = last;
  } catch {}
  show();
  picker.addEventListener('change', () => {
    show();
    try { localStorage.setItem('app', picker.value); } catch {}
  });
}

for (const button of all('.copy')) {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const code = button.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = button.dataset.done;
    } catch {
      getSelection()?.selectAllChildren(code);
      button.textContent = button.dataset.select;
    }
    setTimeout(() => (button.textContent = label), 2500);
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
  for (const panel of all('[data-tool]')) {
    const { tool, name } = panel.dataset;
    const form = panel.querySelector('form');
    const button = form.querySelector('button');
    const problem = panel.querySelector('.problem');
    const state = panel.querySelector('.state');
    const answer = panel.querySelector('.result');
    const input = () => {
      const values = Object.fromEntries(new FormData(form));
      return tool === 'rates' ? { ...values, amount: Number(values.amount) } : values;
    };
    form.addEventListener('input', () => (panel.querySelector('.call').innerHTML = callText(name, input())));
    form.addEventListener('submit', async (/** @type {SubmitEvent} */ event) => {
      event.preventDefault();
      button.disabled = true;
      button.textContent = t.demo.checking;
      problem.hidden = true;
      try {
        const sent = input();
        panel.querySelector('.call').innerHTML = callText(name, sent);
        const result = await callTool(name, sent);
        if (result.isError) {
          // The tools explain themselves in English, for the AI to translate.
          problem.innerHTML = '<span></span> <span lang="en" dir="ltr"></span>';
          problem.firstChild.textContent = t.demo.answered;
          problem.lastChild.textContent = result.content[0].text;
          problem.hidden = false;
          answer.hidden = state.hidden = true; // An older answer would look like the reply to this question.
        } else {
          answer.hidden = state.hidden = false;
          answer.innerHTML = draw(tool, result.structuredContent, lang, t);
          state.textContent = t.demo.live;
        }
      } catch {
        answer.hidden = state.hidden = false;
        problem.textContent = t.demo.failed;
        problem.hidden = false;
      }
      button.disabled = false;
      button.textContent = t.demo.check;
    });
  }
}
