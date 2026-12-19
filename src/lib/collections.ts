/**
 * Static metadata about every content collection. Pure TypeScript with no Astro imports so it can be
 * used by the site, the remark plugin and the Node scripts (validate, export checks, scaffolding).
 */

export const COLLECTION_NAMES = [
  'characters',
  'quirks',
  'episodes',
  'arcs',
  'academies',
  'classes',
  'relationships',
  'organizations',
  'agencies',
  'locations',
  'worldbuilding',
  'production',
  'library',
  'sources',
  'facts',
  'knowledge',
  'corrections',
  'mysteries',
  'timeline',
] as const;

export type CollName = (typeof COLLECTION_NAMES)[number];

export interface CollMeta {
  /** Singular label, e.g. "Character". */
  label: string;
  plural: string;
  /** URL segment(s) the collection's pages live under. */
  route: string;
  /** "article": one md/mdx/json file per record (id = file name). "records": json files holding one or many records, each with its own `id`. */
  format: 'article' | 'records';
  /** Field that holds the display title. */
  titleField: string;
  /** Required id prefix for "records" collections, e.g. "fact-". */
  idPrefix?: string;
  /** True if the collection has a page per record. */
  hasPages: boolean;
  /** Short prefix used by wikilinks and polymorphic refs, e.g. "char". */
  prefix: string;
  /** Section slug in categories.json this collection mainly belongs to. */
  section: string;
}

export const COLLECTIONS: Record<CollName, CollMeta> = {
  characters: { label: 'Character', plural: 'Characters', route: 'characters', format: 'article', titleField: 'name', hasPages: true, prefix: 'char', section: 'characters' },
  quirks: { label: 'Quirk article', plural: 'Quirks and Abilities', route: 'quirks', format: 'article', titleField: 'name', hasPages: true, prefix: 'quirk', section: 'quirks' },
  episodes: { label: 'Episode', plural: 'Episodes and Media', route: 'episodes', format: 'article', titleField: 'title', hasPages: true, prefix: 'ep', section: 'episodes' },
  arcs: { label: 'Story arc', plural: 'Story arcs', route: 'arcs', format: 'article', titleField: 'title', hasPages: true, prefix: 'arc', section: 'episodes' },
  academies: { label: 'Education article', plural: 'Academies and Education', route: 'academies', format: 'article', titleField: 'name', hasPages: true, prefix: 'academy', section: 'academies' },
  classes: { label: 'Class', plural: 'Classes', route: 'classes', format: 'article', titleField: 'name', hasPages: true, prefix: 'class', section: 'academies' },
  relationships: { label: 'Relationship', plural: 'Relationships', route: 'relationships', format: 'article', titleField: 'title', hasPages: true, prefix: 'rel', section: 'relationships' },
  organizations: { label: 'Organization', plural: 'Organizations', route: 'organizations', format: 'article', titleField: 'name', hasPages: true, prefix: 'org', section: 'worldbuilding' },
  agencies: { label: 'Hero agency', plural: 'Hero agencies', route: 'agencies', format: 'article', titleField: 'name', hasPages: true, prefix: 'agency', section: 'hero-society' },
  locations: { label: 'Location', plural: 'Locations', route: 'locations', format: 'article', titleField: 'name', hasPages: true, prefix: 'loc', section: 'worldbuilding' },
  worldbuilding: { label: 'Worldbuilding article', plural: 'Worldbuilding', route: 'worldbuilding', format: 'article', titleField: 'title', hasPages: true, prefix: 'world', section: 'worldbuilding' },
  production: { label: 'Production article', plural: 'Production', route: 'production', format: 'article', titleField: 'title', hasPages: true, prefix: 'prod', section: 'production' },
  library: { label: "Liora's Library article", plural: "Liora's Library", route: 'library', format: 'article', titleField: 'title', hasPages: true, prefix: 'lib', section: 'library' },
  sources: { label: 'Source', plural: 'Sources', route: 'archives/sources', format: 'records', titleField: 'title', idPrefix: 'src-', hasPages: false, prefix: 'src', section: 'archives' },
  facts: { label: 'Canon fact', plural: 'Canon facts', route: 'archives/canon', format: 'records', titleField: 'statement', idPrefix: 'fact-', hasPages: true, prefix: 'fact', section: 'archives' },
  knowledge: { label: 'Knowledge record', plural: 'Character knowledge', route: 'archives/knowledge', format: 'records', titleField: 'topic', idPrefix: 'know-', hasPages: false, prefix: 'know', section: 'archives' },
  corrections: { label: 'Correction', plural: 'Retcons and corrections', route: 'archives/corrections', format: 'records', titleField: 'title', idPrefix: 'corr-', hasPages: false, prefix: 'corr', section: 'archives' },
  mysteries: { label: 'Mystery', plural: 'Unresolved mysteries', route: 'archives/mysteries', format: 'records', titleField: 'title', idPrefix: 'myst-', hasPages: false, prefix: 'myst', section: 'archives' },
  timeline: { label: 'Timeline event', plural: 'Chronological timeline', route: 'archives/timeline', format: 'records', titleField: 'title', idPrefix: 'tl-', hasPages: false, prefix: 'tl', section: 'archives' },
};

/** Prefix (as written in wikilinks / polymorphic refs) to collection. Several aliases per collection. */
export const PREFIX_TO_COLLECTION: Record<string, CollName> = {
  char: 'characters', character: 'characters',
  quirk: 'quirks',
  ep: 'episodes', episode: 'episodes',
  arc: 'arcs',
  academy: 'academies', edu: 'academies',
  class: 'classes',
  rel: 'relationships', relationship: 'relationships',
  org: 'organizations', organization: 'organizations',
  agency: 'agencies',
  loc: 'locations', location: 'locations',
  world: 'worldbuilding', worldbuilding: 'worldbuilding',
  prod: 'production', production: 'production',
  lib: 'library', library: 'library',
  src: 'sources', source: 'sources',
  fact: 'facts',
  know: 'knowledge', corr: 'corrections', myst: 'mysteries', tl: 'timeline',
};

/** Site-relative path (no base prefix) of a record's page, or the closest anchor on a listing page. */
export function entityPath(collection: CollName, id: string): string {
  const meta = COLLECTIONS[collection];
  if (meta.hasPages) return `/${meta.route}/${id}/`;
  return `/${meta.route}/#${id}`;
}

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "S3E17" or "s03e17" → { season: 3, episode: 17 }; otherwise null. */
export function parseEpisodeRef(ref: string): { season: number; episode: number } | null {
  const m = /^s(\d{1,2})e(\d{1,3})$/i.exec(String(ref).trim());
  return m ? { season: Number(m[1]), episode: Number(m[2]) } : null;
}

export function formatEpisodeRef(season?: number, episode?: number): string {
  if (season === undefined || episode === undefined) return '';
  return `S${season}E${episode}`;
}

/** Sort key for episode references so "S3E17" > "S3E9" and "S10E1" > "S9E20". */
export function episodeOrdinal(season?: number, episode?: number): number {
  return (season ?? 0) * 100000 + (episode ?? 0);
}

export function romanNumeral(n: number): string {
  const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  let rest = n;
  for (const [v, s] of map) while (rest >= v) { out += s; rest -= v; }
  return out || String(n);
}

export const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const titleCase = (id: string) => id.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');

/** Collections rendered by the generic directory and article templates (src/pages/[group]/). */
export const GROUP_COLLECTIONS: CollName[] = ['quirks', 'academies', 'classes', 'arcs', 'organizations', 'agencies', 'locations', 'worldbuilding', 'production', 'library'];
