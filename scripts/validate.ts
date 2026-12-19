/**
 * Content validator. Run with `npm run validate` (public content) or `npm run validate:private`.
 * Reports problems as: <file> › <field> — <what is wrong and how to fix it>. Exits 1 on errors.
 *
 * Checks: schema (types, controlled vocabularies, unknown fields), ids (format, duplicates, prefixes,
 * file name), cross-references (characters, episodes, quirks, wikilinks…), episode and relationship
 * consistency, chronology, supersession chains, eras, missing metadata, and privacy.
 */
import fs from 'node:fs';
import path from 'node:path';
import { COLLECTION_NAMES, COLLECTIONS, ID_PATTERN, parseEpisodeRef, episodeOrdinal, type CollName } from '../src/lib/collections';
import { scanAll, PUBLIC_CONTENT, PRIVATE_CONTENT, type RawRecord } from '../src/lib/scan';
import { allRefs } from '../src/lib/refs';
import { SCHEMAS } from '../src/schemas/registry';
import tax from '../src/data/taxonomies.json';
import categories from '../src/data/categories.json';
import status from '../src/data/status.json';
import { args, c, flag } from './_util';

const includePrivate = flag('include-private') || process.env.INCLUDE_PRIVATE === 'true';
const strict = flag('strict');
const asJson = flag('json');

interface Issue {
  level: 'error' | 'warn';
  file: string;
  field?: string;
  message: string;
}
const issues: Issue[] = [];
const err = (file: string, field: string | undefined, message: string) => issues.push({ level: 'error', file, field, message });
const warn = (file: string, field: string | undefined, message: string) => issues.push({ level: 'warn', file, field, message });

const { byCollection, problems } = scanAll(includePrivate);
for (const p of problems) err(p.file, undefined, p.message);

// public-only view, used to detect public content that points at private records
const publicIds = new Map<CollName, Set<string>>();
const privateIds = new Map<CollName, Set<string>>();

// ───────────────────────── 1. schema ─────────────────────────
function unknownKeys(input: any, output: any, prefix = ''): string[] {
  const out: string[] = [];
  if (Array.isArray(input) && Array.isArray(output)) {
    input.forEach((el, i) => out.push(...unknownKeys(el, output[i], `${prefix}[${i}]`)));
  } else if (input && output && typeof input === 'object' && typeof output === 'object' && !Array.isArray(input) && !Array.isArray(output)) {
    for (const key of Object.keys(input)) {
      if (key === '$schema') continue;
      const here = prefix ? `${prefix}.${key}` : key;
      if (!(key in output)) out.push(here);
      else out.push(...unknownKeys(input[key], output[key], here));
    }
  }
  return out;
}

function fmtPath(p: (string | number)[]) {
  return p.reduce<string>((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? `${s}.${k}` : String(k)), '');
}

const parsed = {} as Record<CollName, { rec: RawRecord; data: any }[]>;
for (const name of COLLECTION_NAMES) {
  parsed[name] = [];
  const meta = COLLECTIONS[name];
  const seen = new Map<string, RawRecord>();
  for (const rec of byCollection[name]) {
    const set = (rec.isPrivate ? privateIds : publicIds).get(name) ?? new Set<string>();
    set.add(rec.id);
    (rec.isPrivate ? privateIds : publicIds).set(name, set);

    // id checks
    if (!rec.id) {
      err(rec.file, 'id', 'Record has no "id". Every record in this file needs a permanent id.');
      continue;
    }
    if (!ID_PATTERN.test(rec.id) && meta.format === 'article') err(rec.file, 'file name', `File name "${rec.id}" is not a valid id. Use lowercase letters, digits and hyphens only (e.g. "haruki-sobu").`);
    if (meta.idPrefix && !rec.id.startsWith(meta.idPrefix)) err(rec.file, 'id', `Id "${rec.id}" must start with "${meta.idPrefix}".`);
    const dup = seen.get(rec.id);
    if (dup) err(rec.file, 'id', `Duplicate id "${rec.id}" in ${name} (also defined in ${dup.file}). Ids must be unique and permanent.`);
    else seen.set(rec.id, rec);

    // For records collections the id lives in data; for article collections it is the file name
    const input = meta.format === 'article' ? { ...rec.data } : rec.data;
    if (meta.format === 'article' && typeof input === 'object' && input && 'id' in input && input.id !== rec.id) {
      warn(rec.file, 'id', `The "id" field ("${input.id}") differs from the file name ("${rec.id}"); the file name is the id. Remove the field.`);
    }
    const schema = SCHEMAS[name];
    const result = schema.safeParse(meta.format === 'article' && input && 'id' in input ? (({ id: _drop, ...rest }) => rest)(input) : input);
    if (!result.success) {
      for (const issue of result.error.issues) {
        let msg = issue.message;
        if (issue.code === 'invalid_type' && issue.received === 'undefined') msg = `Required field is missing.`;
        err(rec.file, fmtPath(issue.path) || undefined, msg + (rec.index !== undefined ? ` (record #${rec.index + 1} in file)` : ''));
      }
      continue;
    }
    const stripped = unknownKeys(meta.format === 'article' ? (({ id: _d, ...r }) => r)(input) : input, result.data);
    for (const key of stripped) warn(rec.file, key, `Unknown field "${key}". It is ignored by the site. Check the spelling against schemas/${name}.schema.json.`);
    parsed[name].push({ rec, data: result.data });
  }
}

// ───────────────────────── 2. indexes ─────────────────────────
const exists = (coll: CollName, id: string) => parsed[coll].some((p) => p.rec.id === id);
const byId = (coll: CollName, id: string) => parsed[coll].find((p) => p.rec.id === id);
const episodeKeys = new Map<string, string>();
for (const { rec, data } of parsed.episodes) {
  if (data.kind === 'episode') {
    if (data.season === undefined || data.episode === undefined) err(rec.file, 'season / episode', 'An episode (kind "episode") needs both "season" and "episode" numbers. Use kind "movie", "special" or "intermission" for unnumbered items.');
    else {
      const key = `${data.season}:${data.episode}`;
      const other = episodeKeys.get(key);
      if (other) err(rec.file, 'episode', `Season ${data.season} episode ${data.episode} is already defined by ${other}.`);
      else episodeKeys.set(key, rec.file);
    }
  }
}
const episodeExists = (ref: string) => {
  const p = parseEpisodeRef(ref);
  if (p) return episodeKeys.has(`${p.season}:${p.episode}`);
  return exists('episodes', ref);
};
const epOrd = (ref?: string): number => {
  if (!ref) return -1;
  const p = parseEpisodeRef(ref);
  if (p) return episodeOrdinal(p.season, p.episode);
  const e = byId('episodes', ref);
  return e && e.data.season !== undefined ? episodeOrdinal(e.data.season, e.data.episode) : -1;
};

// ───────────────────────── 3. references ─────────────────────────
for (const name of COLLECTION_NAMES) {
  for (const { rec, data } of parsed[name]) {
    const body = rec.body ?? '';
    for (const ref of allRefs(name, data, body)) {
      const where = ref.path;
      if (ref.badPrefix) {
        err(rec.file, where, `"${ref.raw}" is not a valid reference. Use "prefix:id" with a known prefix (char, quirk, ep, arc, academy, class, org, agency, loc, world, prod, lib, rel, fact, src, know, corr, myst, tl).`);
        continue;
      }
      if (!ref.target) continue;
      if (ref.kind === 'ep' || (ref.kind === 'wiki' && ref.target === 'episodes')) {
        if (!episodeExists(ref.id)) err(rec.file, where, `Episode reference "${ref.id}" does not exist. Use "S<season>E<episode>" of a documented episode, or the id of a movie/special.`);
        continue;
      }
      if (!exists(ref.target, ref.id)) {
        const leak = !rec.isPrivate && privateIds.get(ref.target)?.has(ref.id);
        const label = COLLECTIONS[ref.target].label.toLowerCase();
        err(rec.file, where, leak ? `Public content points to a private record "${ref.id}". Public articles must not reference creator-only records.` : `Broken reference: no ${label} with id "${ref.id}".`);
      } else if (!rec.isPrivate && ref.target) {
        // public pointing at a record that only exists privately cannot happen here (exists() includes private when included), double-check:
        const target = byId(ref.target, ref.id);
        if (target?.rec.isPrivate) err(rec.file, where, `Public content references private record "${ref.id}". Remove the reference or make that record public.`);
      }
    }
  }
}

// ───────────────────────── 4. domain rules ─────────────────────────
for (const { rec, data } of parsed.characters) {
  const eras: any[] = data.eras ?? [];
  const ids = new Set<string>();
  for (const [i, e] of eras.entries()) {
    if (ids.has(e.id)) err(rec.file, `eras[${i}].id`, `Duplicate era id "${e.id}" in this character. Era ids must be unique per character.`);
    ids.add(e.id);
    const ed = e.education;
    if (ed?.class) {
      const cls = byId('classes', ed.class);
      if (cls && ed.academy && cls.data.academy !== ed.academy) warn(rec.file, `eras[${i}].education`, `Class "${ed.class}" belongs to academy "${cls.data.academy}" but this era says academy "${ed.academy}".`);
      if (cls && cls.data.department && ed.department && cls.data.department !== ed.department) warn(rec.file, `eras[${i}].education`, `Class "${ed.class}" is in department "${cls.data.department}" but this era says "${ed.department}".`);
    }
    if (ed?.department) {
      const dep = byId('academies', ed.department);
      if (dep && ed.academy && dep.data.parent && dep.data.parent !== ed.academy) warn(rec.file, `eras[${i}].education`, `Department "${ed.department}" belongs to "${dep.data.parent}", not "${ed.academy}".`);
    }
    const dups = new Set<string>();
    for (const q of e.quirks ?? []) {
      if (dups.has(q)) warn(rec.file, `eras[${i}].quirks`, `Quirk "${q}" listed twice.`);
      dups.add(q);
    }
  }
  if (eras.length > 0) {
    const current = eras.filter((e) => e.current).length;
    if (current === 0) warn(rec.file, 'eras', 'No era is marked `current: true`. The latest listed era is shown by default.');
    if (current > 1) err(rec.file, 'eras', 'More than one era is marked `current: true`. Exactly one era should be current.');
  }
  if (data.firstAppearance && data.latestAppearance && epOrd(data.firstAppearance) > epOrd(data.latestAppearance) && epOrd(data.latestAppearance) >= 0) {
    err(rec.file, 'firstAppearance / latestAppearance', 'Invalid chronology: the first appearance is later than the latest appearance.');
  }
  for (const f of data.unconfirmed ?? []) if (!(f in data) && !eras.some((e) => f in e)) warn(rec.file, 'unconfirmed', `"${f}" is listed as unconfirmed but has no value.`);
}

for (const { rec, data } of parsed.relationships) {
  const ps: any[] = data.participants ?? [];
  const seen = new Set<string>();
  ps.forEach((p, i) => {
    if (seen.has(p.character)) err(rec.file, `participants[${i}].character`, `Character "${p.character}" appears twice in the same relationship.`);
    seen.add(p.character);
  });
  if (data.type === 'family') {
    const roles = (tax.familyRoles as any[]).map((r) => r.id);
    ps.forEach((p, i) => {
      if (!p.role) warn(rec.file, `participants[${i}].role`, `Family relationships need a role for family trees. Use one of: ${roles.join(', ')}.`);
      else if (!roles.includes(String(p.role).toLowerCase())) warn(rec.file, `participants[${i}].role`, `Role "${p.role}" is not a recognised family role (${roles.join(', ')}); this person will not appear in family trees.`);
    });
  }
  let last = -1;
  (data.history ?? []).forEach((h: any, i: number) => {
    const o = epOrd(h.episode);
    if (o >= 0 && last >= 0 && o < last) warn(rec.file, `history[${i}].episode`, 'History entries should be oldest first; this entry is earlier than the one before it.');
    if (o >= 0) last = o;
  });
  if (data.firstEstablished && data.latestConfirmation && epOrd(data.firstEstablished) > epOrd(data.latestConfirmation) && epOrd(data.latestConfirmation) >= 0) err(rec.file, 'firstEstablished / latestConfirmation', 'Invalid chronology: first established is later than latest confirmation.');
}

for (const { rec, data } of parsed.arcs) {
  const from = epOrd(data.episodeRange?.from);
  const to = epOrd(data.episodeRange?.to);
  if (from >= 0 && to >= 0 && from > to) err(rec.file, 'episodeRange', 'Invalid chronology: the arc ends before it starts.');
  if (data.parent === rec.id) err(rec.file, 'parent', 'An arc cannot be its own parent.');
  // parent cycles
  let cur = data.parent;
  const guard = new Set<string>([rec.id]);
  while (cur) {
    if (guard.has(cur)) {
      err(rec.file, 'parent', `Arc parents form a cycle through "${cur}".`);
      break;
    }
    guard.add(cur);
    cur = byId('arcs', cur)?.data.parent;
  }
}
for (const { rec, data } of parsed.academies) {
  let cur = data.parent;
  const guard = new Set<string>([rec.id]);
  while (cur) {
    if (guard.has(cur)) {
      err(rec.file, 'parent', `Parents form a cycle through "${cur}".`);
      break;
    }
    guard.add(cur);
    cur = byId('academies', cur)?.data.parent;
  }
}

// facts: supersession consistency and canon rules
for (const { rec, data } of parsed.facts) {
  for (const old of data.supersedes ?? []) {
    const target = byId('facts', old);
    if (target && target.data.supersededBy && target.data.supersededBy !== rec.id) warn(rec.file, 'supersedes', `Fact "${old}" says it is superseded by "${target.data.supersededBy}", not by this fact.`);
    if (target && !target.data.supersededBy) warn(rec.file, 'supersedes', `Fact "${old}" should list supersededBy: "${rec.id}" so readers of the old fact find the correction.`);
    if (target && ['story-canon', 'creator-confirmed'].includes(target.data.classification) === false && data.classification === 'story-canon' && target.data.classification === 'hypothetical') {
      /* promotion of speculation is allowed only through a recorded fact; nothing to do here */
    }
  }
  if (data.supersededBy && !exists('facts', data.supersededBy)) err(rec.file, 'supersededBy', `Fact "${data.supersededBy}" does not exist.`);
  if (data.supersedes?.includes(rec.id)) err(rec.file, 'supersedes', 'A fact cannot supersede itself.');
  if (data.classification === 'retconned' && !data.supersededBy && !parsed.facts.some((o) => o.data.supersedes?.includes(rec.id)) && !parsed.corrections.some((o) => o.data.supersedesFacts?.includes(rec.id))) {
    warn(rec.file, 'classification', 'A retconned fact should point to what replaced it (supersededBy, or a correction record).');
  }
}
for (const { rec, data } of parsed.timeline) {
  for (const prev of data.after ?? []) {
    const p = byId('timeline', prev);
    if (p && p.data.order >= data.order) err(rec.file, 'after / order', `Invalid chronology: this event must come after "${prev}" but its order (${data.order}) is not greater than ${p.data.order}.`);
    if (prev === rec.id) err(rec.file, 'after', 'An event cannot come after itself.');
  }
  if (data.when?.date && /^\d{4}/.test(data.when.date)) warn(rec.file, 'when.date', 'In-universe calendar years must only be used when the story establishes them. If this date is established, ignore this warning.');
}
for (const { rec, data } of parsed.knowledge) {
  if (data.learned?.from === data.character) warn(rec.file, 'learned.from', 'A character cannot have learned something from themselves.');
  if (data.hasShared === 'no' && data.sharedWith?.length) warn(rec.file, 'sharedWith', 'hasShared is "no" but sharedWith lists characters.');
}
for (const { rec, data } of parsed.sources) {
  if (data.lineCount !== undefined && data.lineCount < 0) err(rec.file, 'lineCount', 'lineCount cannot be negative.');
}
// source line ranges
const lineRange = /^\d+(?:\s*-\s*\d+)?$/;
for (const name of COLLECTION_NAMES) {
  for (const { rec, data } of parsed[name]) {
    const walk = (node: any, p: string) => {
      if (Array.isArray(node)) node.forEach((el, i) => walk(el, `${p}[${i}]`));
      else if (node && typeof node === 'object') {
        if (typeof node.source === 'string' && Array.isArray(node.lines)) {
          for (const l of node.lines) {
            if (!lineRange.test(String(l))) err(rec.file, `${p}.lines`, `Line range "${l}" is invalid. Use "1204" or "1204-1260".`);
            else {
              const [a, b] = String(l).split('-').map((x) => Number(x.trim()));
              if (b !== undefined && a > b) err(rec.file, `${p}.lines`, `Line range "${l}" runs backwards.`);
              const src = byId('sources', node.source);
              if (src?.data.lineCount && (b ?? a) > src.data.lineCount) warn(rec.file, `${p}.lines`, `Line ${(b ?? a)} is beyond the end of source "${node.source}" (${src.data.lineCount} lines).`);
            }
          }
        }
        for (const [k, v] of Object.entries(node)) walk(v, p ? `${p}.${k}` : k);
      }
    };
    walk(data, '');
  }
}

// categories.json references
for (const s of (categories as any).sections) {
  for (const cat of s.categories) {
    const ms = !cat.match ? [] : Array.isArray(cat.match) ? cat.match : [cat.match];
    for (const m of ms) if (!(m.collection in COLLECTIONS)) err('src/data/categories.json', `${s.slug}/${cat.slug}`, `Unknown collection "${m.collection}".`);
  }
}
if (status.currentArc && !exists('arcs', status.currentArc)) err('src/data/status.json', 'currentArc', `Arc "${status.currentArc}" does not exist.`);
if (status.featuredCharacter && !exists('characters', status.featuredCharacter)) warn('src/data/status.json', 'featuredCharacter', `Character "${status.featuredCharacter}" does not exist; the homepage feature is skipped.`);

// ───────────────────────── 5. missing metadata ─────────────────────────
for (const name of COLLECTION_NAMES) {
  if (COLLECTIONS[name].format !== 'article') continue;
  for (const { rec, data } of parsed[name]) {
    if (!data.placeholder && !data.stub && !data.summary && !(rec.body ?? '').trim()) warn(rec.file, 'summary', 'No summary and no article text. Add a `summary` or mark the record `stub: true`.');
    if (!data.updated && !data.created && !data.placeholder) warn(rec.file, 'updated', 'No created/updated date; the article will not appear in "recently updated".');
  }
}

// ───────────────────────── 6. privacy ─────────────────────────
const publicDir = path.resolve(PUBLIC_CONTENT);
const privacyWords = /creator[- ]only/i;
for (const f of walk(publicDir)) {
  const rel = path.relative(process.cwd(), f).split(path.sep).join('/');
  const text = fs.readFileSync(f, 'utf-8');
  if (/visibility\s*["']?\s*:\s*["']?creator-only/i.test(text)) err(rel, 'visibility', 'Creator-only content must not live in src/content. Move this record to private/content/ (it is excluded from public builds).');
  else if (privacyWords.test(text)) warn(rel, undefined, 'The text "creator-only" appears in public content. If this is private information, move it to private/content/.');
}
for (const name of COLLECTION_NAMES) {
  for (const { rec, data } of parsed[name]) {
    const stack: [any, string][] = [[data, '']];
    while (stack.length) {
      const [node, p] = stack.pop()!;
      if (Array.isArray(node)) node.forEach((el, i) => stack.push([el, `${p}[${i}]`]));
      else if (node && typeof node === 'object') {
        if (node.visibility === 'creator-only' && !rec.isPrivate) err(rec.file, p ? `${p}.visibility` : 'visibility', 'Creator-only content in a public file. Move it to private/content/.');
        for (const [k, v] of Object.entries(node)) stack.push([v, p ? `${p}.${k}` : k]);
      }
    }
    if (rec.isPrivate && data.visibility !== 'creator-only') warn(rec.file, 'visibility', 'Records in private/content should set `visibility: creator-only` so they can never be published by mistake.');
  }
}
if (fs.existsSync('.gitignore')) {
  const gi = fs.readFileSync('.gitignore', 'utf-8');
  if (!/^\/?private\/?\s*$/m.test(gi)) err('.gitignore', undefined, 'private/ is not git-ignored. Add "private/" to .gitignore so creator-only material is never committed.');
} else warn('.gitignore', undefined, 'No .gitignore found; make sure private/ is never committed.');
if (!includePrivate && fs.existsSync(PRIVATE_CONTENT)) {
  /* informational only: private content is simply not read in this mode */
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

// ───────────────────────── report ─────────────────────────
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warn');
if (asJson) {
  console.log(JSON.stringify({ errors, warnings }, null, 2));
} else {
  const group = (list: Issue[]) => {
    const m = new Map<string, Issue[]>();
    for (const i of list) m.set(i.file, [...(m.get(i.file) ?? []), i]);
    return m;
  };
  const print = (list: Issue[], mark: string, color: (s: string) => string) => {
    for (const [file, items] of group(list)) {
      console.log(c.bold(file));
      for (const i of items) console.log(`  ${color(mark)} ${i.field ? c.dim(i.field + ' — ') : ''}${i.message}`);
    }
  };
  if (errors.length) {
    console.log(c.red(`\n${errors.length} error${errors.length === 1 ? '' : 's'}\n`));
    print(errors, '✖', c.red);
  }
  if (warnings.length) {
    console.log(c.yellow(`\n${warnings.length} warning${warnings.length === 1 ? '' : 's'}\n`));
    print(warnings, '!', c.yellow);
  }
  const total = COLLECTION_NAMES.reduce((n, k) => n + parsed[k].length, 0);
  console.log(`\nChecked ${total} records in ${COLLECTION_NAMES.length} collections${includePrivate ? ' (including private content)' : ''}. ${errors.length ? c.red('Validation FAILED') : c.green('Validation passed')}${warnings.length ? ` with ${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : ''}.`);
}
process.exit(errors.length || (strict && warnings.length) ? 1 : 0);
void args;
