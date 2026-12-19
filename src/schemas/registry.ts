import type { ZodTypeAny } from 'astro/zod';
import type { CollName } from '../lib/collections';
import { characterSchema } from './characters';
import { arcSchema, episodeSchema } from './episodes';
import { academySchema, agencySchema, classSchema, librarySchema, locationSchema, organizationSchema, productionSchema, quirkSchema, worldbuildingSchema } from './world';
import { relationshipSchema } from './relationships';
import { correctionSchema, factSchema, knowledgeSchema, mysterySchema, sourceSchema, timelineSchema } from './archives';

/** Single source of truth mapping each collection name to its schema. */
export const SCHEMAS: Record<CollName, ZodTypeAny> = {
  characters: characterSchema,
  quirks: quirkSchema,
  episodes: episodeSchema,
  arcs: arcSchema,
  academies: academySchema,
  classes: classSchema,
  relationships: relationshipSchema,
  organizations: organizationSchema,
  agencies: agencySchema,
  locations: locationSchema,
  worldbuilding: worldbuildingSchema,
  production: productionSchema,
  library: librarySchema,
  sources: sourceSchema,
  facts: factSchema,
  knowledge: knowledgeSchema,
  corrections: correctionSchema,
  mysteries: mysterySchema,
  timeline: timelineSchema,
};
