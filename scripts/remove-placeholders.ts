/**
 * Deletes every record flagged `placeholder: true` (the demonstration data), in src/content and private/content.
 *   npm run placeholders:remove            delete
 *   npm run placeholders:remove -- --dry   list what would be deleted
 * Records inside a shared JSON array file are removed individually; the file is deleted when it becomes empty.
 * Afterwards run `npm run validate` to catch anything real that still points at a removed record.
 */
import fs from 'node:fs';
import path from 'node:path';
import { scanAll } from '../src/lib/scan';
import { COLLECTION_NAMES } from '../src/lib/collections';
import { c, flag } from './_util';

const dry = flag('dry');
const { byCollection } = scanAll(true);
const filesToDelete = new Set<string>();
const arrayEdits = new Map<string, Set<number>>();
let count = 0;

for (const name of COLLECTION_NAMES) {
  const recs = byCollection[name];
  for (const r of recs) {
    if (r.data?.placeholder !== true) continue;
    count++;
    console.log(`${dry ? 'would remove' : 'remove'}  ${name}/${r.id}  (${r.file})`);
    if (r.index !== undefined) {
      const set = arrayEdits.get(r.file) ?? new Set<number>();
      set.add(r.index);
      arrayEdits.set(r.file, set);
    } else filesToDelete.add(r.file);
  }
}
for (const [file, idxs] of arrayEdits) {
  const json = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!Array.isArray(json)) continue;
  const rest = json.filter((_, i) => !idxs.has(i));
  if (!dry) rest.length ? fs.writeFileSync(file, JSON.stringify(rest, null, 2) + '\n') : filesToDelete.add(file);
}
if (!dry) for (const f of filesToDelete) fs.rmSync(path.resolve(f), { force: true });
console.log(c.green(`\n${dry ? 'Would remove' : 'Removed'} ${count} placeholder record${count === 1 ? '' : 's'}.`));
if (!dry) console.log('Run "npm run validate" to check that nothing real referenced them.');
