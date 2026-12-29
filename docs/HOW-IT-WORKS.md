# How it works

Follow one question through the code: *"wa9tech el train el jey l Sousse?"*

## 1. The AI reads the menu

When an AI app connects, it asks the server for its tools. Each tool in `src/tools/` has:

- a **name** and a **description**, which the AI uses to pick a tool. The Derja examples in the descriptions are there to help it match questions like the one above;
- an **input schema** (Zod), which says what the tool accepts. Each `.describe()` is a hint the AI reads;
- an **output schema**, which promises the shape of the answer.

The AI never sees your code. These texts are its whole user manual, so changing a sentence changes behaviour. That is **tool design**.

**Try it:** remove the Derja examples from one description and ask the same questions again.

## 2. The AI fills in the form

The model turns the question into `{"from": "Tunis", "to": "Sousse"}`. The SDK checks it against the schema before our code runs. A bad value goes back as an error the AI can read and fix.

## 3. The server understands the names

`src/text.ts` folds spellings that mean the same: accents, `ة`/`ه`, double letters, and Arabizi digits (`9` → `k`). `src/places.ts` lists what folding cannot guess, such as `benzart` for Bizerte.

**Try it:** add a spelling your family uses to `places.ts`, then a line for it in `test/unit/text.test.ts`.

## 4. It gets the facts

- Rates and weather call an outside API, through `getJson` in `src/core.ts`. It has a time limit and a cache, and `expectShape` checks the answer.
- The weather (`src/tools/weather.ts`) has two sources. Open-Meteo counts its free calls by internet address, and a shared address can use them up, so MET Norway (`src/tools/met-norway.ts`) takes over when it fails. Its hourly steps are added up into days of Tunisia.
- My day (`src/tools/day.ts`) calls no source of its own. It asks for the weather, the prayers and the announced cuts at the same time, then adds the calendar and the car dates. It leaves out cuts whose last day has passed. If the weather or the newspapers fail, the rest is still sent.
- The water and power cuts (`src/tools/cuts.ts`) come from the feeds of two newspapers, kept ten minutes. An article counts when it names SONEDE or STEG, speaks of a cut and announces it. The names of the 24 governorates and their towns are looked for in the title and the summary, in both alphabets. Some Arabic town names are ordinary words (مساكن is Msaken, and also “homes”), so they count only after a word such as إقليم.
- The pharmacies (`src/tools/pharmacy.ts`) come from one web page a question, kept five minutes. At night the page has its list in a form made for machines (JSON-LD). By day that form still holds the night pharmacies, so the open ones are read from the page itself, and the answer is refused when their number is not the one the page gives. Our own clock works out which service is on, and the answer is refused when the page shows another one.
- The trip planner (`src/tools/trip.ts`) reads the same lists as the train, coach and louage tools and puts them side by side. A name that one of them does not know only takes that way of travelling out. Four train fares are written in the file; the others stay unknown.
- Prayer times ask the weather institute first. If it does not answer, `src/tools/prayer.ts` calculates them and says so. That is a **fallback**.
- Food prices (`src/tools/food.ts`) need no network either. `scripts/build-food.ts` reads ONAGRI’s monthly sheets into `src/data/food.json`, and stops if a sheet has a product without a name in `src/foods.ts` or a price that does not fit its own percentage.
- The university scores (`src/tools/university.ts`) are a file made from two official PDFs. Each programme has a formula, such as FG+(M+SP)/2, which the code reads as it stands in the guide. The marks give FG, the formula adds to it, and the bonus multiplies the sum by 1.07. A missing mark gives no score, never a guess. The tests hold the two students that the guide works out itself.
- Salaries, holidays, school dates, student aid, bank fees, phone plans, customs, fuel prices, bills, car costs and paperwork need no network: the rules and prices are in the code, each with the document it was read in.
- Trains, buses, louages and places need no network. `scripts/build-trains.ts`, `scripts/build-buses.ts`, `scripts/build-louage.ts` and `scripts/build-places.ts` made the files in `src/data/` beforehand.

`src/timetable.ts` holds the hard part. A holiday runs the Sunday service. A train at 26:15 leaves at 02:15 the next day. Some trains skip the eve of a holiday, and two call twice at the same station.

`src/tools/metro.ts` finds a way across Tunis. It looks for one line that serves both stops, then for two lines that meet within a short walk. It never says when the next bus comes, because no source does.

## 5. It answers honestly

Every result has `source`, `freshness` and `notes`. When something fails, the tool throws a `ToolError` that tells the AI what to say, and not to guess. An AI left with an empty result may invent one.

## 6. The same server, two ways in

- `src/stdio.ts`: the app starts the server on your computer and talks over stdin and stdout.
- `src/index.ts`: a Cloudflare Worker answers over HTTP. It builds a new server for each request and remembers nothing, so any machine can answer. That is what **stateless** means.

## Words to know

| Word | Meaning here |
|---|---|
| Client, server | The AI app; this program |
| Tool call | The AI asking the server to run one tool |
| Schema | The agreed shape of data, checked by code |
| Fixture | A real answer saved in `test/fixtures`, replayed in tests |

## Exercises, from easy to hard

1. Add the town your family comes from.
2. Accept Derja currency names such as `frank` in the exchange tool. Where should that go: the schema, the description or the code?
3. `tunisia_net_salary` starts from the gross. Let it start from the net too. Which tests would prove it right?
4. Plan a trip with one change. Start with a test: Bizerte to Sfax through Tunis.
5. Add a question of your own to `bench/cases.yaml`, in all five forms, and run `npm test`. The [benchmark guide](../bench/README.md) explains how it is scored. That is an **evaluation**.
