import type { Entry, World } from './world';
import tax from '../data/taxonomies.json';
import { labelFor } from './format';

/** Human label for what kind of article an entry is ("Hero agency", "Quirk mechanic", "Season III episode"…). */
export function kindLabel(world: World, e: Entry): string {
  const d = e.data;
  switch (e.collection) {
    case 'characters':
      return labelFor(tax.generations, d.generation) || 'Character';
    case 'episodes':
      return world.epLabel(e);
    case 'quirks':
      return labelFor(tax.quirkKinds, d.kind);
    case 'arcs':
      return labelFor(tax.arcKinds, d.kind);
    case 'academies':
      return labelFor(tax.academyKinds, d.kind);
    case 'classes':
      return 'Class roster';
    case 'relationships':
      return labelFor(tax.relationshipTypes, d.type);
    case 'organizations':
      return labelFor(tax.organizationKinds, d.kind);
    case 'agencies':
      return 'Hero agency';
    case 'locations':
      return labelFor(tax.locationKinds, d.kind);
    case 'worldbuilding':
      return labelFor(tax.worldbuildingCategories, d.category);
    case 'production':
      return labelFor(tax.productionKinds, d.kind);
    case 'library':
      return labelFor(tax.libraryTypes, d.type);
    default:
      return e.collection;
  }
}

/** Singular "article type" shown in search results and exports. */
export function typeLabel(e: Entry): string {
  const map: Record<string, string> = {
    characters: 'Character',
    quirks: 'Quirk',
    episodes: 'Episode',
    arcs: 'Story arc',
    academies: 'Education',
    classes: 'Class',
    relationships: 'Relationship',
    organizations: 'Organization',
    agencies: 'Hero agency',
    locations: 'Location',
    worldbuilding: 'Worldbuilding',
    production: 'Production',
    library: "Liora's Library",
    facts: 'Canon fact',
  };
  return map[e.collection] ?? e.collection;
}

export function sectionLabel(e: Entry): string {
  const map: Record<string, string> = {
    characters: 'Characters',
    quirks: 'Quirks and Abilities',
    episodes: 'Episodes and Media',
    arcs: 'Episodes and Media',
    academies: 'Academies and Education',
    classes: 'Academies and Education',
    relationships: 'Relationships',
    organizations: 'Worldbuilding',
    agencies: 'Hero Society',
    locations: 'Worldbuilding',
    worldbuilding: 'Worldbuilding',
    production: 'Production',
    library: "Liora's Library",
    facts: 'Archives and Continuity',
  };
  return map[e.collection] ?? '';
}

export function entryImage(world: World, e: Entry): { src?: string; alt?: string; pending?: boolean } | undefined {
  if (e.data.image) return e.data.image;
  if (e.collection === 'characters') {
    const era = world.currentEra(e);
    return era?.image;
  }
  return undefined;
}

export function subtitleFor(world: World, e: Entry): string | undefined {
  if (e.collection === 'characters') {
    const p = world.profile(e);
    return p.heroName ? `Hero name: ${p.heroName}` : p.villainName ? `Villain name: ${p.villainName}` : undefined;
  }
  return undefined;
}
