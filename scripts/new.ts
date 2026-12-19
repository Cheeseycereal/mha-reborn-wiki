/**
 * Scaffold a new record from templates/.   npm run new <type> <id> ["Title"] [arg1] [arg2] [--private]
 *   npm run new character haruki-sobu "Haruki Sobu"
 *   npm run new relationship example-a-b "A and B" char-a char-b
 *   npm run new class class-1a "Class 1-A" ua-high-school
 *   npm run new fact fact-some-statement "A precise statement."
 * Types: character quirk episode arc academy class relationship organization agency location worldbuilding
 *        production library fact knowledge source mystery timeline continuity-correction
 * `--private` writes to private/content/ (never published) and sets visibility: creator-only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { COLLECTIONS, ID_PATTERN, titleCase, type CollName } from '../src/lib/collections';
import { c, flag, positional } from './_util';

const TYPES: Record<string, { collection: CollName; ext: 'md' | 'json'; template: string }> = {
  character: { collection: 'characters', ext: 'md', template: 'character.md' },
  quirk: { collection: 'quirks', ext: 'md', template: 'quirk.md' },
  episode: { collection: 'episodes', ext: 'md', template: 'episode.md' },
  arc: { collection: 'arcs', ext: 'md', template: 'arc.md' },
  academy: { collection: 'academies', ext: 'md', template: 'academy.md' },
  class: { collection: 'classes', ext: 'md', template: 'class.md' },
  relationship: { collection: 'relationships', ext: 'md', template: 'relationship.md' },
  organization: { collection: 'organizations', ext: 'md', template: 'organization.md' },
  agency: { collection: 'agencies', ext: 'md', template: 'agency.md' },
  location: { collection: 'locations', ext: 'md', template: 'location.md' },
  worldbuilding: { collection: 'worldbuilding', ext: 'md', template: 'worldbuilding.md' },
  production: { collection: 'production', ext: 'md', template: 'production.md' },
  library: { collection: 'library', ext: 'md', template: 'library.md' },
  fact: { collection: 'facts', ext: 'json', template: 'fact.json' },
  knowledge: { collection: 'knowledge', ext: 'json', template: 'knowledge.json' },
  source: { collection: 'sources', ext: 'json', template: 'source.json' },
  mystery: { collection: 'mysteries', ext: 'json', template: 'mystery.json' },
  timeline: { collection: 'timeline', ext: 'json', template: 'timeline.json' },
  'continuity-correction': { collection: 'corrections', ext: 'json', template: 'continuity-correction.json' },
};

const [type, id, title, arg1 = 'REPLACE-ME', arg2 = 'REPLACE-ME'] = positional;
const def = type ? TYPES[type] : undefined;
if (!def || !id) {
  console.log(`Usage: npm run new <type> <id> ["Title"] [arg1] [arg2] [--private]\nTypes: ${Object.keys(TYPES).join(', ')}`);
  process.exit(type ? 1 : 0);
}
const meta = COLLECTIONS[def.collection];
if (!ID_PATTERN.test(id)) {
  console.error(c.red(`"${id}" is not a valid id. Use lowercase letters, digits and hyphens, e.g. "my-new-record".`));
  process.exit(1);
}
if (meta.idPrefix && !id.startsWith(meta.idPrefix)) {
  console.error(c.red(`${meta.plural} ids must start with "${meta.idPrefix}" (e.g. "${meta.idPrefix}${id}").`));
  process.exit(1);
}
const priv = flag('private');
const root = priv ? 'private/content' : 'src/content';
const dir = path.join(root, def.collection);
const file = path.join(dir, `${id}.${def.ext}`);
if (fs.existsSync(file)) {
  console.error(c.red(`${file} already exists. Ids are permanent; choose another or edit the existing record.`));
  process.exit(1);
}
let text = fs.readFileSync(path.join('templates', def.template), 'utf-8');
const date = new Date().toISOString().slice(0, 10);
const displayTitle = title ?? titleCase(id.replace(/^(fact|know|src|myst|tl|corr)-/, ''));
text = text.replaceAll('{{id}}', id).replaceAll('{{title}}', displayTitle.replace(/"/g, '\\"')).replaceAll('{{date}}', date).replaceAll('{{arg1}}', arg1).replaceAll('{{arg2}}', arg2);
if (priv) {
  text = def.ext === 'md' ? text.replace(/^---\n/, '---\nvisibility: creator-only\n') : text.replace(/\{\n/, '{\n  "visibility": "creator-only",\n');
}
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(file, text);
console.log(c.green(`Created ${file}`));
console.log('Edit it, then run "npm run validate".');
