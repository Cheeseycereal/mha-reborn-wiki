/**
 * Machine-readable exports. Every export is built from the same World the website uses, so exports can
 * never drift from the pages. Only public records ever reach the World in a public build.
 * Output is plain text/JSON with no scripts, so AI assistants and other tools can read it directly.
 */
import type { Entry, World } from './world';
import { COLLECTIONS, type CollName } from './collections';
import { absoluteUrl } from './url';
import { labelFor } from './format';
import { typeLabel, kindLabel } from './cards';
import site from '../data/site.json';
import status from '../data/status.json';
import updateLog from '../data/update-log.json';
import tax from '../data/taxonomies.json';

export interface ExportFile {
  /** Path under /exports/ */
  file: string;
  description: string;
  mime: string;
  build: (world: World, siteUrl?: URL | string) => string;
}

const json = (v: unknown) => JSON.stringify(v, null, 2) + '\n';
const clean = <T extends Record<string, any>>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0) && v !== '')) as Partial<T>;
const meta = (world: World) => ({
  project: site.title,
  creator: site.creator,
  note: 'Unofficial fan project. Generated from structured content files; never edit by hand.',
  currentSeason: status.currentSeason,
  latestCompletedEpisode: ((e) => (e ? { ref: world.epLabel(e), title: e.title } : undefined))(world.latestCompleted()),
});
const link = (e: Entry | undefined, s?: URL | string) => (e ? absoluteUrl(e.path, s) : undefined);
const canonOf = (world: World, e: Entry) => world.canon(e);

function brief(world: World, e: Entry, s?: URL | string) {
  return clean({
    id: e.id,
    type: typeLabel(e),
    title: e.title,
    kind: kindLabel(world, e),
    canon: canonOf(world, e),
    visibility: e.data.visibility,
    spoilerFrom: e.data.spoilerFrom,
    placeholder: e.data.placeholder || undefined,
    summary: e.data.summary,
    url: link(e, s),
  });
}

function profileJson(world: World, c: Entry, s?: URL | string) {
  const d = c.data;
  return clean({
    id: c.id,
    name: c.title,
    nameJa: d.nameJa,
    nicknames: d.nicknames,
    aliases: d.aliases,
    generation: d.generation,
    roles: d.roles,
    birthday: d.birthday,
    pronouns: d.pronouns,
    nationality: d.nationality,
    unconfirmed: d.unconfirmed,
    firstAppearance: ((e) => (e ? world.epLabel(e) : undefined))(world.firstAppearance(c)),
    latestAppearance: ((e) => (e ? world.epLabel(e) : undefined))(world.latestAppearance(c)),
    eras: (d.eras ?? []).map((era: any) => {
      const p = world.profile(c, era.id);
      return clean({
        id: era.id,
        type: era.type,
        label: era.label,
        current: era.current || undefined,
        heroName: era.heroName,
        villainName: era.villainName,
        age: era.age,
        occupation: era.occupation,
        status: era.status,
        academy: p.academy?.id,
        department: p.department?.id,
        class: p.classEntry?.id,
        studentNumber: era.education?.studentNumber,
        affiliations: p.affiliations.map((a) => (a.entry ? `${a.entry.collection}:${a.entry.id}` : a.label)),
        quirks: p.quirks.map((q) => q.id),
        spoilerFrom: era.spoilerFrom,
        canon: era.canon?.classification,
      });
    }),
    visibility: d.visibility,
    spoilerFrom: d.spoilerFrom,
    placeholder: d.placeholder || undefined,
    summary: d.summary,
    url: link(c, s),
    markdown: absoluteUrl(`/exports/characters/${c.id}.md`, s),
  });
}

// ─────────── Markdown articles ───────────
const bullet = (label: string, v?: string | number | string[]) => {
  const t = Array.isArray(v) ? v.join(', ') : v;
  return t === undefined || t === '' || (Array.isArray(v) && !v.length) ? '' : `- **${label}:** ${t}\n`;
};
const names = (world: World, ids: string[] = []) => ids.map((id) => world.charName(id)).join(', ');
const front = (o: Record<string, unknown>) =>
  '---\n' + Object.entries(clean(o)).map(([k, v]) => `${k}: ${typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v)}`).join('\n') + '\n---\n\n';

export function characterMarkdown(world: World, c: Entry, s?: URL | string): string {
  const d = c.data;
  let out = front({ id: c.id, type: 'character', name: c.title, canon: canonOf(world, c), visibility: d.visibility, spoilerFrom: d.spoilerFrom, placeholder: d.placeholder || undefined, url: link(c, s) });
  out += `# ${c.title}\n\n`;
  if (d.summary) out += `${d.summary}\n\n`;
  out += '## Facts\n\n';
  out += bullet('Japanese name', d.nameJa) + bullet('Nicknames', d.nicknames) + bullet('Birthday', d.birthday) + bullet('Pronouns', d.pronouns) + bullet('Nationality', d.nationality) + bullet('Heritage', d.heritage);
  out += bullet('Generation', labelFor(tax.generations, d.generation)) + bullet('Roles', (d.roles ?? []).map((r: string) => labelFor(tax.roles, r)));
  const first = world.firstAppearance(c);
  const latest = world.latestAppearance(c);
  out += bullet('First appearance', first && `${world.epLabel(first)} (${first.title})`) + bullet('Latest appearance', latest && `${world.epLabel(latest)} (${latest.title})`);
  if (d.unconfirmed?.length) out += bullet('Marked unconfirmed', d.unconfirmed);
  for (const era of d.eras ?? []) {
    const p = world.profile(c, era.id);
    out += `\n## Era: ${era.label ?? labelFor(tax.eraTypes, era.type)}${era.current ? ' (current)' : ''}\n\n`;
    out += bullet('Hero name', era.heroName) + bullet('Occupation', era.occupation) + bullet('Age', era.age) + bullet('Status', labelFor(tax.characterStatuses, era.status));
    out += bullet('Affiliations', p.affiliations.map((a) => a.label + (a.role ? ` (${a.role})` : ''))) + bullet('School', p.academy?.title) + bullet('Department', p.department?.title) + bullet('Class', p.classEntry?.title);
    out += bullet('Quirks', p.quirks.map((q) => q.name)) + bullet('Quirk notes', p.quirkNotes);
    if (era.spoilerFrom) out += bullet('Spoiler from', world.epRefLabel(era.spoilerFrom));
    if (era.summary) out += `\n${era.summary}\n`;
    if (era.appearance) out += `\n**Appearance:** ${era.appearance}\n`;
    if (era.abilities) out += `\n**Abilities:** ${era.abilities}\n`;
  }
  if (c.body.trim()) out += `\n## Article\n\n${c.body.trim()}\n`;
  const rels = world.relationshipsOf(c.id);
  if (rels.length) {
    out += '\n## Relationships\n\n';
    for (const r of rels) {
      const others = r.data.participants.filter((p: any) => p.character !== c.id).map((p: any) => world.charName(p.character) + (p.role ? ` (${p.role})` : ''));
      out += `- ${labelFor(tax.relationshipTypes, r.data.type)}: ${others.join(', ')} [${r.id}]\n`;
    }
  }
  const eps = world.episodesFeaturing(c.id);
  if (eps.length) out += '\n## Episode appearances\n\n' + eps.map((e) => `- ${world.epLabel(e)}: ${e.title}`).join('\n') + '\n';
  const know = world.knowledgeOf(c.id);
  if (know.length) out += '\n## Character knowledge\n\n' + know.map((k) => `- ${k.data.topic}${k.data.knows?.length ? ` — knows: ${k.data.knows.join('; ')}` : ''}${k.data.doesNotKnow?.length ? ` — does not know: ${k.data.doesNotKnow.join('; ')}` : ''}`).join('\n') + '\n';
  return out;
}

export function episodeMarkdown(world: World, e: Entry, s?: URL | string): string {
  const d = e.data;
  const label = world.epLabel(e);
  let out = front({ id: e.id, type: 'episode', ref: label, title: e.title, season: d.season, episode: d.episode, status: d.status, arc: d.arc, canon: canonOf(world, e), visibility: d.visibility, spoilerFrom: d.spoilerFrom, placeholder: d.placeholder || undefined, url: link(e, s) });
  out += `# ${d.kind === 'episode' ? label + ': ' : ''}${e.title}\n\n`;
  if (d.summary) out += `${d.summary}\n\n`;
  const arc = d.arc ? world.get('arcs', d.arc) : undefined;
  out += bullet('Arc', arc?.title) + bullet('Status', labelFor(tax.episodeStatuses, d.status)) + bullet('Featured characters', names(world, d.featuredCharacters));
  if (d.scenes?.length) out += '\n## Scenes\n\n' + d.scenes.map((sc: any, i: number) => `${i + 1}. ${sc.title ? `**${sc.title}** — ` : ''}${sc.summary}${sc.library ? ' _(Library scene)_' : ''}`).join('\n') + '\n';
  const list = (title: string, items: string[]) => (items.length ? `\n## ${title}\n\n${items.map((x) => `- ${x}`).join('\n')}\n` : '');
  out += list('Introductions', (d.introductions ?? []).map((i: any) => `${world.charName(i.character)}${i.note ? ` — ${i.note}` : ''}`));
  out += list('Character developments', (d.characterDevelopments ?? []).map((i: any) => `${world.charName(i.character)} — ${i.note}`));
  out += list('Revelations', (d.revelations ?? []).map((r: any) => r.text));
  out += list('Unresolved questions', (d.unresolvedQuestions ?? []).map((q: any) => q.text));
  out += list("Library reactions (not story events)", (d.libraryReactions ?? []).map((r: any) => `${world.char(r.speaker)?.title ?? r.speaker}: ${r.text}`));
  if (e.body.trim()) out += `\n## Article\n\n${e.body.trim()}\n`;
  return out;
}

export function buildSavePoint(world: World): string {
  const latest = world.latestCompleted();
  const arc = world.currentArc();
  const today = new Date().toISOString().slice(0, 10);
  const counts = world.counts();
  let out = `# Current save point\n\n`;
  out += `This file is generated from the content files at build time.\n\n`;
  out += `- **Current season:** ${status.currentSeason}\n`;
  if (latest) out += `- **Latest completed episode:** ${world.epLabel(latest)} — ${latest.title}\n`;
  if (status.nextEpisode) out += `- **In progress:** Season ${status.currentSeason}, Episode ${status.nextEpisode}\n`;
  if (arc) out += `- **Current arc:** ${arc.title}${arc.data.status ? ` (${labelFor(tax.arcStatuses, arc.data.status)})` : ''}\n`;
  out += `- **Records:** ${counts.characters} characters, ${counts.episodes} episodes, ${counts.relationships} relationships, ${counts.facts} canon facts, ${counts.sources} sources\n`;
  const sp = status.savePoint as { note?: string; openThreads?: string[] };
  if (sp.note) out += `\n${sp.note}\n`;
  if (sp.openThreads?.length) out += `\n## Open threads\n\n${sp.openThreads.map((t) => `- ${t}`).join('\n')}\n`;
  const myst = world.entries.mysteries.filter((m) => m.data.status === 'open');
  if (myst.length) out += `\n## Open mysteries\n\n${myst.map((m) => `- ${m.title}: ${m.data.question}`).join('\n')}\n`;
  const recent = world.recentlyUpdated(10);
  if (recent.length) out += `\n## Recently updated articles\n\n${recent.map((e) => `- ${e.title} (${typeLabel(e)})`).join('\n')}\n`;
  const placeholders = world.allPages().filter((e) => e.data.placeholder).length;
  if (placeholders) out += `\n## Placeholder data\n\n${placeholders} articles are flagged as placeholder demonstration data. Run \`npm run placeholders:remove\` to delete them.\n`;
  void today;
  return out;
}

export function updateLogMarkdown(): string {
  const items = [...(updateLog as any[])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return `# Update log\n\n` + items.map((i) => `## ${i.date} — ${i.title}\n\n${i.summary ?? ''}\n${i.affected?.length ? `\nAffected: ${i.affected.join(', ')}\n` : ''}`).join('\n');
}

// ─────────── manifest ───────────
export const EXPORT_FILES: ExportFile[] = [
  {
    file: 'character-registry.json',
    description: 'Every character: id, name, generation, roles, and links to the article and Markdown export.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), characters: w.entries.characters.map((c) => clean({ id: c.id, name: c.title, generation: c.data.generation, roles: c.data.roles, placeholder: c.data.placeholder || undefined, url: link(c, s), markdown: absoluteUrl(`/exports/characters/${c.id}.md`, s) })) }),
  },
  {
    file: 'character-directory.json',
    description: 'Full structured profile of every character including each era, school, affiliation and Quirk.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), characters: w.entries.characters.map((c) => profileJson(w, c, s)) }),
  },
  {
    file: 'class-rosters.json',
    description: 'Class rosters derived from character records.',
    mime: 'application/json',
    build: (w, s) =>
      json({
        ...meta(w),
        classes: w.entries.classes.map((c) =>
          clean({
            id: c.id,
            name: c.title,
            academy: c.data.academy,
            department: c.data.department,
            schoolYear: c.data.schoolYear,
            placeholder: c.data.placeholder || undefined,
            students: w.roster(c.id).map(({ char, era }) => clean({ character: char.id, name: char.title, studentNumber: era.education?.studentNumber, era: era.id })),
            url: link(c, s),
          }),
        ),
      }),
  },
  {
    file: 'academy-registry.json',
    description: 'Academies, departments, programs and events with their parents.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), academies: w.entries.academies.map((a) => clean({ id: a.id, name: a.title, kind: a.data.kind, parent: a.data.parent, location: a.data.location, placeholder: a.data.placeholder || undefined, summary: a.data.summary, url: link(a, s) })) }),
  },
  {
    file: 'organization-registry.json',
    description: 'Organizations, hero agencies and locations.',
    mime: 'application/json',
    build: (w, s) =>
      json({
        ...meta(w),
        organizations: w.entries.organizations.map((o) => clean({ id: o.id, name: o.title, kind: o.data.kind, parent: o.data.parent, members: w.members('organizations', o.id).map((c) => c.id), summary: o.data.summary, placeholder: o.data.placeholder || undefined, url: link(o, s) })),
        agencies: w.entries.agencies.map((o) => clean({ id: o.id, name: o.title, kind: o.data.kind, members: w.members('agencies', o.id).map((c) => c.id), summary: o.data.summary, placeholder: o.data.placeholder || undefined, url: link(o, s) })),
        locations: w.entries.locations.map((o) => clean({ id: o.id, name: o.title, kind: o.data.kind, parent: o.data.parent, summary: o.data.summary, placeholder: o.data.placeholder || undefined, url: link(o, s) })),
      }),
  },
  {
    file: 'quirk-registry.json',
    description: 'Quirk and ability articles with classification and known users.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), quirks: w.entries.quirks.map((q) => clean({ id: q.id, name: q.title, kind: q.data.kind, classification: q.data.classification, users: w.quirkUsers(q.id).map((c) => c.id), summary: q.data.summary, placeholder: q.data.placeholder || undefined, url: link(q, s) })) }),
  },
  {
    file: 'relationship-database.json',
    description: 'Relationships keyed by stable character ids, with history and any number of participants.',
    mime: 'application/json',
    build: (w, s) =>
      json({
        ...meta(w),
        relationships: w.entries.relationships.map((r) =>
          clean({ id: r.id, title: r.title, type: r.data.type, subtype: r.data.subtype, status: r.data.status, era: r.data.era, participants: r.data.participants, history: r.data.history, firstEstablished: r.data.firstEstablished, canon: canonOf(w, r), visibility: r.data.visibility, spoilerFrom: r.data.spoilerFrom, placeholder: r.data.placeholder || undefined, url: link(r, s) }),
        ),
      }),
  },
  {
    file: 'episode-database.json',
    description: 'Every episode with scenes, introductions, developments, revelations and open questions.',
    mime: 'application/json',
    build: (w, s) =>
      json({
        ...meta(w),
        episodes: w.episodeList.map((e) =>
          clean({ id: e.id, ref: w.epLabel(e), kind: e.data.kind, season: e.data.season, episode: e.data.episode, title: e.title, status: e.data.status, arc: e.data.arc, arcs: e.data.arcs, summary: e.data.summary, scenes: e.data.scenes, featuredCharacters: e.data.featuredCharacters, introductions: e.data.introductions, characterDevelopments: e.data.characterDevelopments, revelations: e.data.revelations, unresolvedQuestions: e.data.unresolvedQuestions, canon: canonOf(w, e), visibility: e.data.visibility, spoilerFrom: e.data.spoilerFrom, placeholder: e.data.placeholder || undefined, url: link(e, s), markdown: absoluteUrl(`/exports/episodes/${e.id}.md`, s) }),
        ),
      }),
  },
  {
    file: 'arc-database.json',
    description: 'Story arcs, including nested and overlapping mini-arcs.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), arcs: w.entries.arcs.map((a) => clean({ id: a.id, title: a.title, kind: a.data.kind, status: a.data.status, season: a.data.season, parent: a.data.parent, episodeRange: a.data.episodeRange, episodes: w.arcEpisodes(a.id).map((e) => w.epLabel(e)), centralCharacters: a.data.centralCharacters, summary: a.data.summary, placeholder: a.data.placeholder || undefined, url: link(a, s) })) }),
  },
  {
    file: 'chronological-timeline.json',
    description: 'In-story timeline events ordered relatively. No calendar years unless the story establishes them.',
    mime: 'application/json',
    build: (w) => json({ ...meta(w), events: [...w.entries.timeline].sort((a, b) => a.data.order - b.data.order).map((t) => clean({ id: t.id, title: t.title, order: t.data.order, when: t.data.when, description: t.data.description, characters: t.data.characters, classification: t.data.classification, visibility: t.data.visibility, spoilerFrom: t.data.spoilerFrom, placeholder: t.data.placeholder || undefined })) }),
  },
  {
    file: 'canon-reference-index.json',
    description: 'All canon facts with classification, revision history and correction records. Corrected information is kept as history.',
    mime: 'application/json',
    build: (w) =>
      json({
        ...meta(w),
        classifications: (tax.canon as any[]).map((c) => ({ id: c.id, label: c.label })),
        facts: w.entries.facts.map((f) => clean({ id: f.id, statement: f.data.statement, classification: f.data.classification, subjects: f.data.subjects, era: f.data.era, episode: f.data.episode, confirmedAt: f.data.confirmedAt, sources: f.data.sources, history: f.data.history, supersedes: f.data.supersedes, supersededBy: f.data.supersededBy, visibility: f.data.visibility, spoilerFrom: f.data.spoilerFrom, placeholder: f.data.placeholder || undefined })),
        corrections: w.entries.corrections.map((c) => clean({ id: c.id, title: c.title, type: c.data.type, date: c.data.date, oldInfo: c.data.oldInfo, newInfo: c.data.newInfo, reason: c.data.reason, supersedesFacts: c.data.supersedesFacts, newFacts: c.data.newFacts, visibility: c.data.visibility, placeholder: c.data.placeholder || undefined })),
      }),
  },
  {
    file: 'character-knowledge.json',
    description: 'What each character knows, when and how they learned it, and who else knows. Separate from encyclopedia knowledge.',
    mime: 'application/json',
    build: (w) => json({ ...meta(w), knowledge: w.entries.knowledge.map((k) => clean({ id: k.id, ...k.data, title: undefined })) }),
  },
  {
    file: 'mystery-database.json',
    description: 'Unresolved and resolved mysteries with established clues.',
    mime: 'application/json',
    build: (w) => json({ ...meta(w), mysteries: w.entries.mysteries.map((m) => clean({ id: m.id, title: m.title, status: m.data.status, question: m.data.question, introducedIn: m.data.introducedIn, clues: m.data.clues, resolution: m.data.resolution, relatedCharacters: m.data.relatedCharacters, visibility: m.data.visibility, spoilerFrom: m.data.spoilerFrom, placeholder: m.data.placeholder || undefined })) }),
  },
  {
    file: 'source-directory.json',
    description: 'Registered sources (transcripts, documents) that facts and articles cite by id and line range.',
    mime: 'application/json',
    build: (w) => json({ ...meta(w), sources: w.entries.sources.map((x) => clean({ id: x.id, title: x.title, kind: x.data.kind, lineCount: x.data.lineCount, covers: x.data.covers, episodes: x.data.episodes, placeholder: x.data.placeholder || undefined })) }),
  },
  {
    file: 'site-index.json',
    description: 'Flat index of every article on the site.',
    mime: 'application/json',
    build: (w, s) => json({ ...meta(w), pages: w.allPages().map((e) => brief(w, e, s)) }),
  },
  {
    file: 'save-point.md',
    description: 'Current save point in Markdown: where the archive stands and what is open.',
    mime: 'text/markdown',
    build: (w) => buildSavePoint(w),
  },
  {
    file: 'update-log.md',
    description: 'Site and archive update log in Markdown.',
    mime: 'text/markdown',
    build: () => updateLogMarkdown(),
  },
];

export function llmsTxt(world: World, s?: URL | string): string {
  const latest = world.latestCompleted();
  let out = `# ${site.title}\n\n> ${site.tagline}. ${site.disclaimer}\n\n`;
  out += `This site is a structured encyclopedia. Prefer the machine-readable files below to scraping pages. Everything on this site is public; creator-only material is not published. Spoiler-flagged records are marked with \`spoilerFrom\`.\n\n`;
  if (latest) out += `Latest completed episode: ${world.epLabel(latest)} — ${latest.title}. Current season: ${status.currentSeason}.\n\n`;
  out += `## Start here\n\n- [Current save point](${absoluteUrl('/exports/save-point.md', s)}): where the archive stands\n- [Export index](${absoluteUrl('/exports/', s)}): every machine-readable file\n- [Canon policy](${absoluteUrl('/about/', s)}): how canon classifications work\n\n`;
  out += `## Data files\n\n${EXPORT_FILES.map((f) => `- [${f.file}](${absoluteUrl('/exports/' + f.file, s)}): ${f.description}`).join('\n')}\n\n`;
  out += `## Articles\n\n- Characters: ${absoluteUrl('/exports/characters/<id>.md', s)} (ids are in character-registry.json)\n- Episodes: ${absoluteUrl('/exports/episodes/<id>.md', s)} (ids are in episode-database.json)\n\n`;
  out += `## Conventions\n\n- Ids are permanent, lowercase kebab-case. Characters, quirks, episodes etc. reference each other by id.\n- Canon classifications: ${(tax.canon as any[]).map((c) => c.id).join(', ')}.\n- Unknown information is omitted, never guessed. Records with \`placeholder: true\` are demonstration data.\n- Library reactions are audience commentary, not story events.\n`;
  return out;
}

export function sitemapXml(world: World, s?: URL | string): string {
  const paths = ['/', '/characters/', '/episodes/', '/relationships/', '/search/', '/about/', '/exports/', '/archives/', '/archives/canon/', '/archives/timeline/', '/archives/save-point/', ...world.allPages().map((e) => e.path).filter((p) => !p.includes('#'))];
  const uniq = [...new Set(paths)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${uniq.map((p) => `  <url><loc>${absoluteUrl(p, s)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export type { CollName };
void COLLECTIONS;
