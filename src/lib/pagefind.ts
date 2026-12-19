import type { Entry, World } from './world';
import { labelFor } from './format';
import tax from '../data/taxonomies.json';

/** Search facets emitted for each article (see PagefindMeta.astro and src/scripts/search.ts for the labels). */
export function pagefindFilters(world: World, e: Entry): Record<string, (string | undefined)[]> {
  const d = e.data;
  const f: Record<string, (string | undefined)[]> = {};
  const canon = world.canon(e);
  f.canon = [canon ? labelFor(tax.canon, canon) : undefined];

  switch (e.collection) {
    case 'characters': {
      f.generation = [labelFor(tax.generations, d.generation) || undefined];
      f.role = (d.roles ?? []).map((r: string) => labelFor(tax.roles, r));
      f.era = (d.eras ?? []).map((x: any) => labelFor(tax.eraTypes, x.type));
      f.academy = [];
      f.department = [];
      f.class = [];
      f.affiliation = [];
      f['quirk-class'] = [];
      for (const era of d.eras ?? []) {
        const p = world.profile(e, era.id);
        if (p.academy) f.academy.push(p.academy.title);
        if (p.department) f.department.push(p.department.title);
        if (p.classEntry) f.class.push(p.classEntry.title);
        for (const a of p.affiliations) f.affiliation.push(a.label);
        for (const q of p.quirks) if (q.classification) f['quirk-class'].push(labelFor(tax.quirkClassifications, q.classification));
      }
      const eps = world.episodesFeaturing(e.id);
      f.season = eps.map((x) => (x.data.season !== undefined ? `Season ${x.data.season}` : undefined));
      f.episode = eps.map((x) => (x.data.kind === 'episode' ? world.epLabel(x) : undefined));
      f.arc = eps.flatMap((x) => [x.data.arc, ...(x.data.arcs ?? [])]).map((id) => (id ? world.get('arcs', id)?.title : undefined));
      f['relationship-type'] = world.relationshipsOf(e.id).map((r) => labelFor(tax.relationshipTypes, r.data.type));
      break;
    }
    case 'episodes':
      f.season = [d.season !== undefined ? `Season ${d.season}` : undefined];
      f.episode = [d.kind === 'episode' ? world.epLabel(e) : undefined];
      f.arc = [d.arc, ...(d.arcs ?? [])].map((id) => (id ? world.get('arcs', id)?.title : undefined));
      f.character = (d.featuredCharacters ?? []).map((id: string) => world.char(id)?.title);
      break;
    case 'arcs':
      f.season = [d.season !== undefined ? `Season ${d.season}` : undefined];
      f.arc = [e.title];
      f.character = (d.centralCharacters ?? []).map((id: string) => world.char(id)?.title);
      break;
    case 'quirks':
      f['quirk-class'] = [d.classification ? labelFor(tax.quirkClassifications, d.classification) : undefined];
      break;
    case 'academies':
      f.academy = [d.kind === 'academy' ? e.title : d.parent ? world.get('academies', d.parent)?.title : undefined];
      f.department = [d.kind === 'department' ? e.title : undefined];
      break;
    case 'classes':
      f.academy = [world.get('academies', d.academy)?.title];
      f.department = [d.department ? world.get('academies', d.department)?.title : undefined];
      f.class = [e.title];
      break;
    case 'relationships':
      f['relationship-type'] = [labelFor(tax.relationshipTypes, d.type)];
      f.era = [d.era ? labelFor(tax.eraTypes, d.era) : undefined];
      f.character = (d.participants ?? []).map((p: any) => world.char(p.character)?.title);
      break;
  }
  return f;
}
