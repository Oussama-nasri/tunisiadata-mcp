// Saves the cuts announced in the last days, so that the past can be asked about later.
// GitHub runs it every day (.github/workflows/memory.yml) and keeps the result in the branch "memory".
// Usage: node scripts/remember.ts <folder> [papers to leave out]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { daysBetween, tunisNow } from '../src/core.ts';
import { remember, write, type Memory } from '../src/memory.ts';

const [folder, ...without] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node scripts/remember.ts <folder>');
const file = join(folder, 'cuts.json');
if (!existsSync(file)) throw new Error(`${file} is missing. It is never made again by itself: that would hide a loss.`);
const memory = JSON.parse(readFileSync(file, 'utf8')) as Memory;
const { memory: next, added, problems } = await remember({ fetch, now: () => new Date() }, memory, without);
writeFileSync(file, write(next));
console.log(`${tunisNow(new Date()).date}: ${added} new, ${next.notices.length} in all`);
// What was read well is saved. One bad answer is only noted; two days without a paper make the run red, and GitHub writes to the owner.
for (const problem of problems) console.log(`::warning::${problem}`);
const late = Object.entries(next.papers).filter(([paper, { read }]) => !without.includes(paper) && daysBetween(read, tunisNow(new Date()).date) >= 2);
for (const [paper, { read }] of late) console.log(`::error::${paper} was last read on ${read}`);
if (late.length) process.exitCode = 1;
