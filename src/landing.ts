const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

const examples = [
  ['9addech el euro lyoum?', 'tunisia_exchange_rate', 'Dinar rates from the Central Bank of Tunisia, since 2004'],
  ['شنوة الطقس غدوة في صفاقس؟', 'tunisia_weather', 'Current weather and 7 days ahead, for any town'],
  ['Prochain train Tunis – Sousse ?', 'tunisia_trains', 'Main lines, Tunis suburbs and the Sahel metro'],
] as const;

export const landingPage = (endpoint: string) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TunisiaData MCP: everyday Tunisia for your AI assistant</title>
<meta name="description" content="Dinar rates, weather and trains in Tunisia, for any AI assistant that speaks MCP. Ask in Derja, Arabic, French or English.">
<style>
  :root { color-scheme: light dark; --ink: light-dark(#14213d, #eef1f7); --soft: light-dark(#56617a, #a3adc2); --line: light-dark(#d5dbe8, #2c3650); --blue: light-dark(#1b5fbf, #86b6ff); --ground: light-dark(#fff, #0e1424); }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 17px/1.6 system-ui, sans-serif; }
  main { max-width: 46rem; margin: 0 auto; padding: clamp(2.5rem, 9vw, 6rem) 1.25rem 3rem; }
  h1 { font-size: clamp(2rem, 6vw, 3.1rem); line-height: 1.1; letter-spacing: -.02em; margin: 0 0 1rem; text-wrap: balance; }
  h2 { font-size: 1.2rem; margin: 3rem 0 .75rem; }
  p { margin: 0 0 1rem; }
  .soft, footer { color: var(--soft); }
  code { font: .9em/1.5 ui-monospace, monospace; }
  pre { margin: 0 0 1rem; padding: .9rem 1rem; border: 1px solid var(--line); border-radius: 8px; overflow-x: auto; }
  dl { margin: 0; border-top: 1px solid var(--line); }
  dl div { padding: 1rem 0; border-bottom: 1px solid var(--line); }
  dt { font-size: 1.2rem; font-weight: 600; }
  dd { margin: .15rem 0 0; color: var(--soft); }
  a { color: var(--blue); }
  footer { margin-top: 3rem; font-size: .9rem; }
</style>
<main>
  <h1>Ask your AI about everyday Tunisia</h1>
  <p>Dinar rates, weather and trains, in Derja, Arabic, French or English. Free, with no account, and every answer names its source.</p>

  <h2>What you can ask</h2>
  <dl>
    ${examples.map(([question, tool, about]) => `<div><dt dir="auto">${question}</dt><dd>${about} · <code>${tool}</code></dd></div>`).join('\n    ')}
  </dl>

  <h2>Connect it</h2>
  <p>Add this address to your AI app as a remote MCP server or custom connector:</p>
  <pre><code>${escape(endpoint)}</code></pre>
  <p>In Claude Code:</p>
  <pre><code>claude mcp add --transport http tunisiadata ${escape(endpoint)}</code></pre>

  <h2>Good to know</h2>
  <p>Train times are the printed timetable, without delays. Exchange rates are reference rates between banks, so an exchange office will give you a different one. Weather is a model forecast, not an official warning.</p>

  <footer>
    Data: Banque Centrale de Tunisie through <a href="https://frankfurter.dev/providers/bct/">Frankfurter</a>,
    <a href="https://open-meteo.com/">weather data by Open-Meteo.com</a> (CC BY 4.0),
    SNCFT timetables transcribed by <a href="https://github.com/mohamedelhafi/thniya">Thniya</a> (ODbL).
    Independent project, not affiliated with any of them or with the Tunisian government.
  </footer>
</main>
</html>`;
