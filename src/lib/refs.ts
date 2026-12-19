/**
 * Cross-reference extraction. Pure functions shared by the website (backlinks, related articles)
 * and the validation script (broken references). Each collection declares which fields hold
 * references and what they point at.
 *
 * Spec syntax: "path.to[].field:target" where target is
 *   - a collection name      → the value is an id in that collection
 *   - "ep"                   → an episode reference ("S3E17" or the id of a movie/special)
 *   - "poly"                 → a strict prefixed reference such as "agency:some-id"
 *   - "soft"                 → "prefix:id" is a reference; anything else is plain text
 *   - "affil"                → an affiliation (string or object); same as soft, plus object.ref/department
 */
import { PREFIX_TO_COLLECTION, type CollName } from './collections';
import { parseWikilinks } from './remark-wikilinks';

export type RefTarget = CollName | 'ep';

export interface Ref {
  /** Concrete path inside the record, e.g. "eras[0].education.class" */
  path: string;
  target: RefTarget | null;
  id: string;
  raw: string;
  kind: 'id' | 'ep' | 'poly' | 'wiki';
  /** True when a strict reference has an unknown prefix. */
  badPrefix?: boolean;
}

const BASE: string[] = [
  'sources[].source:sources',
  'sources[].episode:ep',
  'canon.episode:ep',
  'canon.confirmedAt:ep',
  'spoilerFrom:ep',
  'related[]:poly',
  'image.episode:ep',
  'gallery[].episode:ep',
];

const SPECS: Record<CollName, string[]> = {
  characters: [
    'firstAppearance:ep',
    'latestAppearance:ep',
    'eras[].education.academy:academies',
    'eras[].education.department:academies',
    'eras[].education.class:classes',
    'eras[].education.internship:soft',
    'eras[].education.practicum:soft',
    'eras[].residence:soft',
    'eras[].quirks[]:quirks',
    'eras[].affiliations[]:affil',
    'eras[].spoilerFrom:ep',
    'eras[].canon.episode:ep',
    'eras[].sources[].source:sources',
    'eras[].sources[].episode:ep',
    'eras[].image.episode:ep',
    'notableMoments[].episode:ep',
    'notableMoments[].canon.episode:ep',
  ],
  quirks: [],
  episodes: [
    'arc:arcs',
    'arcs[]:arcs',
    'scenes[].characters[]:characters',
    'scenes[].location:locations',
    'scenes[].canon.episode:ep',
    'scenes[].spoilerFrom:ep',
    'featuredCharacters[]:characters',
    'featuredLocations[]:locations',
    'introductions[].character:characters',
    'characterDevelopments[].character:characters',
    'relationshipDevelopments[].relationship:relationships',
    'relationshipDevelopments[].characters[]:characters',
    'quirkDevelopments[].quirk:quirks',
    'quirkDevelopments[].character:characters',
    'revelations[].fact:facts',
    'revelations[].spoilerFrom:ep',
    'unresolvedQuestions[].mystery:mysteries',
    'postCredit[].characters[]:characters',
    'postCredit[].canon.episode:ep',
  ],
  arcs: [
    'parent:arcs',
    'relatedArcs[]:arcs',
    'centralCharacters[]:characters',
    'supportingCharacters[]:characters',
    'episodeRange.from:ep',
    'episodeRange.to:ep',
    'developments[].episode:ep',
    'events[].episode:ep',
    'events[].canon.episode:ep',
    'episodes[]:ep',
  ],
  academies: ['parent:academies', 'location:locations'],
  classes: ['academy:academies', 'department:academies', 'homeroomTeachers[]:characters'],
  relationships: [
    'participants[].character:characters',
    'history[].episode:ep',
    'history[].spoilerFrom:ep',
    'history[].canon.episode:ep',
    'firstEstablished:ep',
    'latestConfirmation:ep',
    'episodes[]:ep',
  ],
  organizations: ['parent:organizations', 'location:locations'],
  agencies: ['location:locations', 'founder:characters', 'heroes[]:characters'],
  locations: ['parent:locations'],
  worldbuilding: [],
  production: ['characters[]:characters', 'episodes[]:ep'],
  library: ['character:characters'],
  sources: ['episodes[]:ep'],
  facts: ['subjects[]:poly', 'episode:ep', 'confirmedAt:ep', 'history[].episode:ep', 'supersedes[]:facts', 'supersededBy:facts'],
  knowledge: ['character:characters', 'fact:facts', 'learned.episode:ep', 'learned.from:characters', 'sharedWith[]:characters', 'othersWhoKnow[]:characters'],
  corrections: ['episode:ep', 'affects[]:poly', 'supersedesFacts[]:facts', 'newFacts[]:facts'],
  mysteries: ['introducedIn:ep', 'clues[].episode:ep', 'clues[].fact:facts', 'clues[].spoilerFrom:ep', 'relatedCharacters[]:characters', 'resolution.episode:ep'],
  timeline: ['after[]:timeline', 'characters[]:characters', 'locations[]:locations', 'when.episode:ep'],
};

function collect(node: any, tokens: string[], prefix: string, out: { path: string; value: any }[]) {
  if (node === undefined || node === null) return;
  if (tokens.length === 0) {
    out.push({ path: prefix, value: node });
    return;
  }
  const [head, ...rest] = tokens;
  const isArray = head.endsWith('[]');
  const key = isArray ? head.slice(0, -2) : head;
  const child = node[key];
  const base = prefix ? `${prefix}.${key}` : key;
  if (isArray) {
    if (!Array.isArray(child)) return;
    child.forEach((el, i) => collect(el, rest, `${base}[${i}]`, out));
  } else {
    collect(child, rest, base, out);
  }
}

const PREFIXED = /^([a-z]+):([a-z0-9]+(?:-[a-z0-9]+)*)$/i;

export function parsePrefixed(value: string): { target: CollName | null; id: string; prefix: string } | null {
  const m = PREFIXED.exec(value.trim());
  if (!m) return null;
  const target = PREFIX_TO_COLLECTION[m[1].toLowerCase()] ?? null;
  return { target, id: m[2], prefix: m[1] };
}

export function extractRefs(collection: CollName, data: any): Ref[] {
  const refs: Ref[] = [];
  const specs = [...BASE, ...SPECS[collection]];
  for (const spec of specs) {
    const colon = spec.lastIndexOf(':');
    const pathPart = spec.slice(0, colon);
    const target = spec.slice(colon + 1);
    const hits: { path: string; value: any }[] = [];
    collect(data, pathPart.split('.'), '', hits);
    for (const { path, value } of hits) {
      const pushStrict = (p: string, v: any) => {
        if (typeof v !== 'string' || !v) return;
        const parsed = parsePrefixed(v);
        if (!parsed || !parsed.target) refs.push({ path: p, target: null, id: v, raw: v, kind: 'poly', badPrefix: true });
        else refs.push({ path: p, target: parsed.target, id: parsed.id, raw: v, kind: 'poly' });
      };
      const pushSoft = (p: string, v: any) => {
        if (typeof v !== 'string') return;
        const parsed = parsePrefixed(v);
        if (parsed && parsed.target) refs.push({ path: p, target: parsed.target, id: parsed.id, raw: v, kind: 'poly' });
      };
      if (target === 'ep') {
        if (typeof value === 'string' && value) refs.push({ path, target: 'episodes', id: value, raw: value, kind: 'ep' });
      } else if (target === 'poly') {
        pushStrict(path, value);
      } else if (target === 'soft') {
        pushSoft(path, value);
      } else if (target === 'affil') {
        if (typeof value === 'string') pushSoft(path, value);
        else if (value && typeof value === 'object') {
          if (value.ref) pushStrict(`${path}.ref`, value.ref);
          if (value.department) refs.push({ path: `${path}.department`, target: 'academies', id: value.department, raw: value.department, kind: 'id' });
        }
      } else if (typeof value === 'string' && value) {
        refs.push({ path, target: target as CollName, id: value, raw: value, kind: 'id' });
      }
    }
  }
  return refs;
}

/** Wikilinks written inside body text and inside any string field of the record. */
export function extractWikiRefs(data: any, body = ''): Ref[] {
  const refs: Ref[] = [];
  const add = (text: string, path: string) => {
    for (const t of parseWikilinks(text)) refs.push({ path, target: t.collection, id: t.id, raw: `[[${t.collection}:${t.id}]]`, kind: 'wiki' });
  };
  const walk = (node: any, path: string) => {
    if (typeof node === 'string') {
      if (node.includes('[[')) add(node, path);
    } else if (Array.isArray(node)) node.forEach((el, i) => walk(el, `${path}[${i}]`));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(data, '');
  if (body.includes('[[')) add(body, '(body)');
  return refs;
}

export function allRefs(collection: CollName, data: any, body = ''): Ref[] {
  return [...extractRefs(collection, data), ...extractWikiRefs(data, body)];
}
