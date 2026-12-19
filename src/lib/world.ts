/**
 * The "world": an in-memory index over every content collection. Pages never query collections
 * directly; they ask the world. All derived information (rosters, relationships, appearances, backlinks,
 * quirk users, arc episodes…) is computed here from the single source of truth: the content files.
 */
import { getCollection } from 'astro:content';
import {
  COLLECTIONS,
  COLLECTION_NAMES,
  entityPath,
  episodeOrdinal,
  formatEpisodeRef,
  parseEpisodeRef,
  type CollName,
} from './collections';
import { allRefs, parsePrefixed } from './refs';
import { url } from './url';
import { labelFor } from './format';
import tax from '../data/taxonomies.json';
import categoriesJson from '../data/categories.json';
import status from '../data/status.json';

export interface Entry {
  collection: CollName;
  id: string;
  data: any;
  body: string;
  raw: any;
  title: string;
  /** Site-relative path (without base). Use url() when rendering links. */
  path: string;
}

export interface Category {
  slug: string;
  label: string;
  description?: string;
  match?: Match | Match[];
  entry?: { collection: CollName; id: string };
  href?: string;
}
export interface Section {
  slug: string;
  label: string;
  code: string;
  home: string;
  description: string;
  categories: Category[];
}
export interface Match {
  collection: CollName;
  where?: Record<string, string | string[]>;
}

export const SECTIONS: Section[] = (categoriesJson as any).sections;

const includePrivate = process.env.INCLUDE_PRIVATE === 'true';

export interface Affiliation {
  label: string;
  url?: string;
  role?: string;
  department?: Entry;
  entry?: Entry;
}

export interface CharProfile {
  era?: any;
  heroName?: string;
  villainName?: string;
  occupation: string[];
  quirks: { id: string; name: string; entry?: Entry; classification?: string }[];
  quirkNotes?: string;
  status?: string;
  education?: any;
  academy?: Entry;
  department?: Entry;
  classEntry?: Entry;
  affiliations: Affiliation[];
  age?: string | number;
}

export class World {
  entries = {} as Record<CollName, Entry[]>;
  maps = {} as Record<CollName, Map<string, Entry>>;
  episodeByKey = new Map<string, Entry>();
  private backlinkMap = new Map<string, { from: Entry; path: string }[]>();
  private profiles = new Map<string, CharProfile>();

  constructor(raw: Record<CollName, any[]>) {
    for (const name of COLLECTION_NAMES) {
      const meta = COLLECTIONS[name];
      const list: Entry[] = [];
      for (const r of raw[name] ?? []) {
        if (!includePrivate && r.data?.visibility === 'creator-only') continue; // last line of defence
        const title = String(r.data?.[meta.titleField] ?? r.data?.title ?? r.data?.name ?? r.id);
        list.push({ collection: name, id: r.id, data: r.data, body: r.body ?? '', raw: r, title, path: entityPath(name, r.id) });
      }
      this.entries[name] = list;
      this.maps[name] = new Map(list.map((e) => [e.id, e]));
    }
    // relationship titles are derived when not supplied
    for (const rel of this.entries.relationships) {
      if (!rel.data.title) rel.title = this.relationshipTitle(rel);
    }
    for (const ep of this.entries.episodes) {
      if (ep.data.kind === 'episode' && ep.data.season !== undefined && ep.data.episode !== undefined) {
        this.episodeByKey.set(`${ep.data.season}:${ep.data.episode}`, ep);
      }
    }
    this.buildBacklinks();
  }

  // ───────── lookups ─────────
  get(collection: CollName, id: string): Entry | undefined {
    return this.maps[collection]?.get(id);
  }
  char = (id: string) => this.get('characters', id);
  charName(id: string): string {
    return this.char(id)?.title ?? id;
  }
  url(e: Entry | undefined): string | undefined {
    return e ? url(e.path) : undefined;
  }

  /** "S3E17" or an episode-record id → episode entry */
  resolveEpisode(ref?: string): Entry | undefined {
    if (!ref) return undefined;
    const p = parseEpisodeRef(ref);
    if (p) return this.episodeByKey.get(`${p.season}:${p.episode}`);
    return this.get('episodes', ref);
  }
  epLabel(e: Entry): string {
    return e.data.kind === 'episode' ? formatEpisodeRef(e.data.season, e.data.episode) : labelFor(tax.episodeKinds, e.data.kind);
  }
  /** Display label for an episode reference even if the episode record does not exist yet. */
  epRefLabel(ref?: string): string {
    if (!ref) return '';
    const p = parseEpisodeRef(ref);
    return p ? formatEpisodeRef(p.season, p.episode) : (this.get('episodes', ref)?.title ?? ref);
  }
  epOrdinal(ref?: string): number {
    const p = ref ? parseEpisodeRef(ref) : null;
    if (p) return episodeOrdinal(p.season, p.episode);
    const e = ref ? this.get('episodes', ref) : undefined;
    return e ? episodeOrdinal(e.data.season, e.data.episode) : -1;
  }

  /** "prefix:id" → entry */
  resolvePoly(value?: string): Entry | undefined {
    if (!value) return undefined;
    const p = parsePrefixed(value);
    return p?.target ? this.get(p.target, p.id) : undefined;
  }
  /** Soft reference: a link when it resolves, otherwise the original text. */
  softRef(value?: string): { label: string; entry?: Entry } | undefined {
    if (!value) return undefined;
    const e = this.resolvePoly(value);
    return e ? { label: e.title, entry: e } : { label: value };
  }

  // ───────── episodes ─────────
  /** Episodes in broadcast order, then movies/specials/intermissions. */
  get episodeList(): Entry[] {
    return [...this.entries.episodes].sort((a, b) => {
      const ao = a.data.kind === 'episode' ? episodeOrdinal(a.data.season, a.data.episode) : Infinity;
      const bo = b.data.kind === 'episode' ? episodeOrdinal(b.data.season, b.data.episode) : Infinity;
      return ao === bo ? a.title.localeCompare(b.title) : ao - bo;
    });
  }
  get seasons(): number[] {
    return [...new Set(this.entries.episodes.filter((e) => e.data.kind === 'episode' && e.data.season !== undefined).map((e) => e.data.season as number))].sort((a, b) => a - b);
  }
  seasonEpisodes(season: number): Entry[] {
    return this.episodeList.filter((e) => e.data.kind === 'episode' && e.data.season === season);
  }
  latestCompleted(): Entry | undefined {
    return [...this.episodeList].reverse().find((e) => e.data.kind === 'episode' && e.data.status === 'complete');
  }
  neighbours(ep: Entry): { prev?: Entry; next?: Entry } {
    const list = this.episodeList.filter((e) => e.data.kind === 'episode');
    const i = list.findIndex((e) => e.id === ep.id);
    if (i < 0) return {};
    return { prev: list[i - 1], next: list[i + 1] };
  }
  episodesFeaturing(charId: string): Entry[] {
    return this.episodeList.filter((e) => {
      const d = e.data;
      return (
        d.featuredCharacters?.includes(charId) ||
        d.scenes?.some((s: any) => s.characters?.includes(charId)) ||
        d.introductions?.some((i: any) => i.character === charId)
      );
    });
  }
  firstAppearance(c: Entry): Entry | undefined {
    return this.resolveEpisode(c.data.firstAppearance) ?? this.episodesFeaturing(c.id)[0];
  }
  latestAppearance(c: Entry): Entry | undefined {
    const list = this.episodesFeaturing(c.id);
    return this.resolveEpisode(c.data.latestAppearance) ?? list[list.length - 1];
  }
  arcEpisodes(arcId: string): Entry[] {
    const arc = this.get('arcs', arcId);
    const extra = new Set<string>((arc?.data.episodes ?? []).map((r: string) => this.resolveEpisode(r)?.id).filter(Boolean));
    return this.episodeList.filter((e) => e.data.arc === arcId || e.data.arcs?.includes(arcId) || extra.has(e.id));
  }
  arcChildren(arcId: string): Entry[] {
    return this.entries.arcs.filter((a) => a.data.parent === arcId);
  }
  currentArc(): Entry | undefined {
    return this.get('arcs', (status as any).currentArc) ?? this.entries.arcs.find((a) => a.data.status === 'ongoing');
  }

  // ───────── characters ─────────
  currentEra(c: Entry): any | undefined {
    const eras: any[] = c.data.eras ?? [];
    return eras.find((e) => e.current) ?? eras[eras.length - 1];
  }

  affiliationOf(a: any): Affiliation | undefined {
    if (!a) return undefined;
    if (typeof a === 'string') {
      const s = this.softRef(a);
      return s ? { label: s.label, entry: s.entry, url: s.entry ? url(s.entry.path) : undefined } : undefined;
    }
    const s = a.ref ? this.softRef(a.ref) : undefined;
    return {
      label: a.label ?? s?.label ?? a.ref ?? '',
      entry: s?.entry,
      url: s?.entry ? url(s.entry.path) : undefined,
      role: a.role,
      department: a.department ? this.get('academies', a.department) : undefined,
    };
  }

  profile(c: Entry, eraId?: string): CharProfile {
    const key = `${c.id}:${eraId ?? ''}`;
    const hit = this.profiles.get(key);
    if (hit) return hit;
    const era = eraId ? (c.data.eras ?? []).find((e: any) => e.id === eraId) : this.currentEra(c);
    const ed = era?.education;
    const quirks = (era?.quirks ?? []).map((id: string) => {
      const q = this.get('quirks', id);
      return { id, name: q?.title ?? id, entry: q, classification: q?.data.classification };
    });
    const p: CharProfile = {
      era,
      heroName: era?.heroName,
      villainName: era?.villainName,
      occupation: era?.occupation ?? [],
      quirks,
      quirkNotes: era?.quirkNotes,
      status: era?.status,
      education: ed,
      academy: ed?.academy ? this.get('academies', ed.academy) : undefined,
      department: ed?.department ? this.get('academies', ed.department) : undefined,
      classEntry: ed?.class ? this.get('classes', ed.class) : undefined,
      affiliations: (era?.affiliations ?? []).map((a: any) => this.affiliationOf(a)).filter(Boolean) as Affiliation[],
      age: era?.age,
    };
    this.profiles.set(key, p);
    return p;
  }

  charsWhere(fn: (c: Entry) => boolean): Entry[] {
    return this.entries.characters.filter(fn);
  }
  /** Characters whose eras name a class → roster rows. Roster data lives on the character, never duplicated. */
  roster(classId: string): { char: Entry; era: any }[] {
    const cls = this.get('classes', classId);
    const out: { char: Entry; era: any }[] = [];
    for (const c of this.entries.characters) {
      const matches = (c.data.eras ?? []).filter((e: any) => e.education?.class === classId);
      if (!matches.length) continue;
      const era = (cls?.data.era && matches.find((e: any) => e.type === cls.data.era)) || matches.find((e: any) => e.current) || matches[0];
      out.push({ char: c, era });
    }
    return out.sort((a, b) => {
      const an = Number(a.era.education?.studentNumber);
      const bn = Number(b.era.education?.studentNumber);
      if (!Number.isNaN(an) && !Number.isNaN(bn) && an !== bn) return an - bn;
      return a.char.title.localeCompare(b.char.title);
    });
  }
  academyPeople(academyId: string): { students: Entry[]; staff: Entry[] } {
    const students: Entry[] = [];
    const staff: Entry[] = [];
    for (const c of this.entries.characters) {
      const eras: any[] = c.data.eras ?? [];
      if (eras.some((e) => e.education?.academy === academyId || e.education?.department === academyId)) students.push(c);
      const isStaff = eras.some((e) =>
        (e.affiliations ?? []).some((a: any) => {
          const ref = typeof a === 'string' ? a : a.ref;
          const p = ref ? parsePrefixed(ref) : null;
          return p?.target === 'academies' && p.id === academyId;
        }),
      );
      if (isStaff) staff.push(c);
    }
    return { students, staff };
  }
  quirkUsers(quirkId: string): Entry[] {
    return this.entries.characters.filter((c) => (c.data.eras ?? []).some((e: any) => e.quirks?.includes(quirkId)));
  }
  /** Characters connected to an organization/agency by affiliation. */
  members(collection: CollName, id: string): Entry[] {
    return this.entries.characters.filter(
      (c) =>
        (collection === 'agencies' && this.get('agencies', id)?.data.heroes?.includes(c.id)) ||
        (c.data.eras ?? []).some((e: any) =>
          (e.affiliations ?? []).some((a: any) => {
            const ref = typeof a === 'string' ? a : a.ref;
            const p = ref ? parsePrefixed(ref) : null;
            return p?.target === collection && p.id === id;
          }),
        ),
    );
  }

  // ───────── relationships ─────────
  relationshipTitle(rel: Entry): string {
    const names = (rel.data.participants ?? []).map((p: any) => this.charName(p.character));
    const type = labelFor(tax.relationshipTypes, rel.data.type);
    return `${names.join(' & ')} (${type.toLowerCase()})`;
  }
  relationshipsOf(charId: string): Entry[] {
    return this.entries.relationships.filter((r) => r.data.participants?.some((p: any) => p.character === charId));
  }

  // ───────── archives ─────────
  factsAbout(collection: CollName, id: string): Entry[] {
    return this.entries.facts.filter((f) =>
      (f.data.subjects ?? []).some((s: string) => {
        const p = parsePrefixed(s);
        return p?.target === collection && p.id === id;
      }),
    );
  }
  knowledgeOf(charId: string): Entry[] {
    return this.entries.knowledge.filter((k) => k.data.character === charId);
  }
  knowledgeAbout(factId: string): Entry[] {
    return this.entries.knowledge.filter((k) => k.data.fact === factId);
  }
  /** Revision chain for a fact: everything it supersedes and what supersedes it. */
  factChain(f: Entry): { older: Entry[]; newer?: Entry } {
    const older = (f.data.supersedes ?? []).map((id: string) => this.get('facts', id)).filter(Boolean) as Entry[];
    const newer = f.data.supersededBy ? this.get('facts', f.data.supersededBy) : this.entries.facts.find((o) => o.data.supersedes?.includes(f.id));
    return { older, newer };
  }

  // ───────── backlinks & related ─────────
  private buildBacklinks() {
    for (const name of COLLECTION_NAMES) {
      for (const e of this.entries[name]) {
        for (const r of allRefs(name, e.data, e.body)) {
          if (!r.target) continue;
          let targetId = r.id;
          let target = r.target;
          if (r.kind === 'ep') {
            const resolved = this.resolveEpisode(r.id);
            if (!resolved) continue;
            targetId = resolved.id;
            target = 'episodes';
          }
          const key = `${target}:${targetId}`;
          const list = this.backlinkMap.get(key) ?? [];
          list.push({ from: e, path: r.path });
          this.backlinkMap.set(key, list);
        }
      }
    }
  }
  backlinks(e: Entry): Entry[] {
    const seen = new Map<string, Entry>();
    for (const b of this.backlinkMap.get(`${e.collection}:${e.id}`) ?? []) {
      if (b.from.id === e.id && b.from.collection === e.collection) continue;
      if (b.from.collection === 'sources' || b.from.collection === 'knowledge') continue;
      seen.set(`${b.from.collection}:${b.from.id}`, b.from);
    }
    return [...seen.values()];
  }
  /** Related articles: explicit "related" refs first, then partners, then articles linking here. */
  related(e: Entry, limit = 10): Entry[] {
    const out = new Map<string, Entry>();
    const add = (x?: Entry) => {
      if (x && !(x.collection === e.collection && x.id === e.id) && COLLECTIONS[x.collection].hasPages) out.set(`${x.collection}:${x.id}`, x);
    };
    for (const r of e.data.related ?? []) add(this.resolvePoly(r));
    if (e.collection === 'characters') {
      for (const rel of this.relationshipsOf(e.id)) for (const p of rel.data.participants) add(this.char(p.character));
    }
    for (const b of this.backlinks(e)) if (b.collection !== 'relationships') add(b);
    return [...out.values()].slice(0, limit);
  }

  // ───────── categories ─────────
  fieldValues(e: Entry, key: string): string[] {
    const d = e.data;
    if (key === 'id') return [e.id];
    if (e.collection === 'characters') {
      const eras: any[] = d.eras ?? [];
      switch (key) {
        case 'eraType': return eras.map((x) => x.type);
        case 'academy': return eras.map((x) => x.education?.academy).filter(Boolean);
        case 'department': return eras.map((x) => x.education?.department).filter(Boolean);
        case 'class': return eras.map((x) => x.education?.class).filter(Boolean);
        case 'status': return eras.map((x) => x.status).filter(Boolean);
        case 'quirkClassification':
          return eras.flatMap((x) => (x.quirks ?? []).map((q: string) => this.get('quirks', q)?.data.classification)).filter(Boolean);
      }
    }
    const v = d[key];
    if (v === undefined || v === null) return [];
    return (Array.isArray(v) ? v : [v]).map(String);
  }
  matches(e: Entry, m: Match): boolean {
    if (e.collection !== m.collection) return false;
    return Object.entries(m.where ?? {}).every(([k, want]) => {
      const have = this.fieldValues(e, k);
      return (Array.isArray(want) ? want : [want]).some((w) => have.includes(w));
    });
  }
  categoryEntries(cat: Category): Entry[] {
    const matchers = !cat.match ? [] : Array.isArray(cat.match) ? cat.match : [cat.match];
    const out: Entry[] = [];
    for (const m of matchers) out.push(...this.entries[m.collection].filter((e) => this.matches(e, m)));
    if (cat.entry) {
      const e = this.get(cat.entry.collection, cat.entry.id);
      if (e) out.push(e);
    }
    return out.sort((a, b) => a.title.localeCompare(b.title));
  }
  categoryHref(section: Section, cat: Category): string {
    if (cat.href) return url(cat.href);
    if (cat.entry) {
      const e = this.get(cat.entry.collection, cat.entry.id);
      if (e) return url(e.path);
    }
    return url(`/browse/${section.slug}/${cat.slug}/`);
  }
  categoryCount(cat: Category): number {
    return this.categoryEntries(cat).length;
  }
  sectionCount(section: Section): number {
    const ids = new Set<string>();
    for (const c of section.categories) for (const e of this.categoryEntries(c)) ids.add(`${e.collection}:${e.id}`);
    return ids.size;
  }

  // ───────── misc ─────────
  recentlyUpdated(limit = 8): Entry[] {
    return this.allPages()
      .filter((e) => e.data.updated || e.data.created)
      .sort((a, b) => String(b.data.updated ?? b.data.created).localeCompare(String(a.data.updated ?? a.data.created)) || a.title.localeCompare(b.title))
      .slice(0, limit);
  }
  recentlyIntroduced(limit = 6): Entry[] {
    const withIntro = this.entries.characters.map((c) => {
      const ep = this.firstAppearance(c);
      return { c, ord: ep ? episodeOrdinal(ep.data.season, ep.data.episode) : -1 };
    });
    return withIntro
      .filter((x) => x.ord >= 0)
      .sort((a, b) => b.ord - a.ord || a.c.title.localeCompare(b.c.title))
      .slice(0, limit)
      .map((x) => x.c);
  }
  allPages(): Entry[] {
    return COLLECTION_NAMES.filter((n) => COLLECTIONS[n].hasPages).flatMap((n) => this.entries[n]);
  }
  counts() {
    return Object.fromEntries(COLLECTION_NAMES.map((n) => [n, this.entries[n].length])) as Record<CollName, number>;
  }
  canon(e: Entry): string | undefined {
    return e.data.classification ?? e.data.canon?.classification;
  }
}

let cached: Promise<World> | undefined;

export async function getWorld(): Promise<World> {
  const build = async () => {
    const raw = {} as Record<CollName, any[]>;
    await Promise.all(COLLECTION_NAMES.map(async (n) => (raw[n] = await getCollection(n as any))));
    return new World(raw);
  };
  if (import.meta.env.DEV) return build(); // always fresh while editing content
  return (cached ??= build());
}
