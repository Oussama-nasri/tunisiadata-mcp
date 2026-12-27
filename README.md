# TunisiaData MCP

[![CI](https://github.com/Oussama-nasri/tunisiadata-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Oussama-nasri/tunisiadata-mcp/actions/workflows/ci.yml)

**Ask your AI about everyday Tunisia: dinar rates, weather and trains, in Derja, Arabic, French or English.**

[MCP](https://modelcontextprotocol.io/) is the standard that lets AI apps call outside tools. This server gives them three. It is read-only, needs no API key, and every answer names its source.

| You ask | Tool | Source |
|---|---|---|
| *9addech el euro lyoum?* | `tunisia_exchange_rate` | Banque Centrale de Tunisie, through [Frankfurter](https://frankfurter.dev/providers/bct/) |
| *شنوة الطقس غدوة في صفاقس؟* | `tunisia_weather` | [Open-Meteo](https://open-meteo.com/) |
| *Prochain train Tunis – Sousse ?* | `tunisia_trains` | SNCFT timetables, transcribed by [Thniya](https://github.com/mohamedelhafi/thniya) |

The same server also has a website, in English, French and Arabic, where people can set up their app and try the three lookups.

Town names work in any spelling people use: `Sfax`, `صفاقس` and `sfa9es` are the same place.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.18 or newer.

```bash
git clone https://github.com/Oussama-nasri/tunisiadata-mcp.git
```

```bash
cd tunisiadata-mcp
```

```bash
npm install
```

Then, from the project folder, add it to Claude Code:

```bash
claude mcp add tunisiadata -- node "$PWD/src/stdio.ts"
```

For Claude Desktop and other apps, add this to the app's MCP configuration, with the full path to your copy:

```json
{
  "mcpServers": {
    "tunisiadata": { "command": "node", "args": ["/full/path/to/tunisiadata-mcp/src/stdio.ts"] }
  }
}
```

## Put it online

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/). Log in once, then deploy:

```bash
npx wrangler login
```

```bash
npm run deploy
```

The command prints your address. Open it for a home page with setup steps; the MCP endpoint is the same address plus `/mcp`.

## Does AI understand Derja?

[`bench/`](bench/README.md) holds a benchmark: 32 everyday questions, each in Arabizi, Derja in Arabic letters, standard Arabic, French and English. It measures how often a model picks the right tool and fills it in correctly, and how much it loses when the same question comes in Derja. No model has been scored yet.

## Limits

- **Trains:** the printed winter timetable, valid 1 September 2026 to 30 June 2027. No delays, fares or trips with a change. No Ramadan timetable: the tool warns on those dates. The Sahel metro poster prints no dates or running days, so the source assumes the same period and a daily service.
- **Not covered:** Tunis light metro, TGM, buses and louages.
- **Exchange rates:** reference rates between banks. An exchange office applies its own.
- **Weather:** a model forecast, not an official warning. Open-Meteo's free service is for non-commercial use, up to 10,000 calls a day.

## Develop

| Command | What it does |
|---|---|
| `npm test` | Tests, without the network |
| `npm run test:live` | Calls the real providers |
| `npm run typecheck` | Checks the types |
| `npm run bench` | Shows what a benchmark run would send and cost, without sending it |
| `npm run dev` | Runs the Cloudflare version locally |
| `npm run data:trains -- <thniya clone>` | Rebuilds the train data |

New to MCP? [How it works](docs/HOW-IT-WORKS.md) walks through the code, with exercises.

The website is plain HTML, CSS and JavaScript, with no framework:

- `src/site/strings.ts` holds every word, in the three languages.
- `src/site/pages.ts` builds the pages.
- `public/` holds the styles, scripts and fonts. `public/render.js` draws an answer, both for the saved examples and for live ones.

Run `npm run dev` and open the address it prints.

## Credits and licences

The code is [MIT](LICENSE). The train data is [ODbL](src/data/LICENSE.md), a different licence. The project was inspired by [Swiss Open Data MCP](https://github.com/mikeldev0/swiss-open-data-mcp). It is independent of every organisation named here.
- Website fonts: [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) and [IBM Plex Sans Arabic](https://github.com/IBM/plex), under the SIL Open Font License. The licences are in `public/fonts/`.
- App logos: [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT). They belong to their owners and only show which app the steps are for.
- The website's design follows [Swiss Open Data MCP](https://swissdatamcp.ch/), the project that inspired this one. The two are not connected.
