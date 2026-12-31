// Saves the cuts and strikes announced, and the rumours checked, in the last days, so that the past can be asked about later.
// GitHub runs it twice a day (.github/workflows/memory.yml) and keeps the result in the branch "memory".
// Usage: node scripts/remember.ts <folder> [papers to leave out]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { daysBetween, tunisNow } from '../src/core.ts';
import { memoryShape, remember, rememberStrikes, write, writeStrikes } from '../src/memory.ts';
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
console.log(`${today}: cuts ${cuts.added} new, ${cuts.memory.notices.length} in all; strikes ${strikes.added} new, ${strikes.saved.articles.length} in all; checks ${checks.added} new, ${checks.saved.checks.length} in all`);

// What was read well is saved. One bad answer is only noted; two days without a paper make the run red, and GitHub writes to the owner.
for (const problem of [...cuts.problems, ...strikes.problems, ...checks.problems]) console.log(`::warning::${problem}`);
const late = [...Object.entries(cuts.memory.papers).map(([paper, { read }]) => ({ paper, read })), ...[...Object.entries(strikes.saved.read), ...Object.entries(checks.saved.read).filter(([by]) => !asleep.includes(by))].map(([paper, read]) => ({ paper, read }))]
  .filter(({ paper, read }) => !without.includes(paper) && daysBetween(read, today) >= 2);
for (const { paper, read } of late) console.log(`::error::${paper} was last read on ${read}`);
if (late.length) process.exitCode = 1;
