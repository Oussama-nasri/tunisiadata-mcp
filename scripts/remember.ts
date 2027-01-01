// Saves the cuts and strikes announced, the rumours checked and the rain measured in the last days, so that the past can be asked about later.
// GitHub runs it twice a day (.github/workflows/memory.yml) and keeps the result in the branch "memory".
// It needs pdftotext (package poppler-utils) for the rain sheets.
// Usage: node scripts/remember.ts <folder> [papers to leave out]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as z from 'zod';
import { daysBetween, tunisNow } from '../src/core.ts';
import { memoryShape, remember, rememberRain, rememberStrikes, write, writeArchive, writeStrikes } from '../src/memory.ts';
import { daySheet, rainShape, writeRain } from '../src/rain.ts';
import { asleep, checksShape, rememberChecks, writeChecks } from '../src/tools/checks.ts';
import { savedShape } from '../src/tools/strike-news.ts';

const [folder, ...without] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node scripts/remember.ts <folder> [papers to leave out]');
const open = (name: string): unknown => {
  const file = join(folder, name);
  if (!existsSync(file)) throw new Error(`${file} is missing. It is never made again by itself: that would hide a loss.`);
  return JSON.parse(readFileSync(file, 'utf8'));
};
const deps = { fetch, now: () => new Date() };
const today = tunisNow(new Date()).date;

const cuts = await remember(deps, memoryShape.parse(open('cuts.json')), without);
writeFileSync(join(folder, 'cuts.json'), write(cuts.memory));
const strikes = await rememberStrikes(deps, savedShape.parse(open('strikes.json')), without);
writeFileSync(join(folder, 'strikes.json'), writeStrikes(strikes.saved));
const checks = await rememberChecks(deps, checksShape.parse(open('checks.json')), without);
writeFileSync(join(folder, 'checks.json'), writeChecks(checks.saved));
// A sheet is data from outside: it is opened in an empty folder, by a program that only reads text.
const pdf = join(mkdtempSync(join(tmpdir(), 'rain-')), 'sheet.pdf');
const rain = await rememberRain(deps, rainShape.parse(open('rain.json')), z.array(daySheet).parse(open('rain-archive.json')), (bytes) => {
  writeFileSync(pdf, bytes);
  const text = (kind: string) => execFileSync('pdftotext', [kind, pdf, '-'], { encoding: 'utf8', maxBuffer: 20_000_000, timeout: 20_000 });
  return { layout: text('-layout'), boxes: () => text('-bbox-layout') };
});
writeFileSync(join(folder, 'rain.json'), writeRain(rain.saved));
writeFileSync(join(folder, 'rain-archive.json'), writeArchive(rain.archive));
console.log(`${today}: cuts ${cuts.added} new, ${cuts.memory.notices.length} in all; strikes ${strikes.added} new, ${strikes.saved.articles.length} in all; checks ${checks.added} new, ${checks.saved.checks.length} in all; rain sheets ${rain.added} new, ${rain.archive.length} in all`);

// What was read well is saved. One bad answer is only noted; two days without a paper make the run red, and GitHub writes to the owner.
for (const problem of [...cuts.problems, ...strikes.problems, ...checks.problems, ...rain.problems]) console.log(`::warning::${problem}`);
const late = [{ paper: 'ONAGRI', read: rain.saved.read }, ...Object.entries(cuts.memory.papers).map(([paper, { read }]) => ({ paper, read })), ...[...Object.entries(strikes.saved.read), ...Object.entries(checks.saved.read).filter(([by]) => !asleep.includes(by))].map(([paper, read]) => ({ paper, read }))]
  .filter(({ paper, read }) => !without.includes(paper) && daysBetween(read, today) >= 2);
for (const { paper, read } of late) console.log(`::error::${paper} was last read on ${read}`);
if (late.length) process.exitCode = 1;
