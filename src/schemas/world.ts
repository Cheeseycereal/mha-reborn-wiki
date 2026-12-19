import { z } from 'astro/zod';
import { articleBase, epRef, idStr, taxEnum } from './common';

export const quirkSchema = articleBase.extend({
  name: z.string(),
  kind: taxEnum('quirkKinds').default('quirk'),
  classification: taxEnum('quirkClassifications').optional(),
  registryNumber: z.string().optional(),
  mechanics: z.string().optional().describe('Short plain-text summary of how it works'),
  limitations: z.array(z.string()).default([]),
});

export const academySchema = articleBase.extend({
  name: z.string(),
  kind: taxEnum('academyKinds').default('academy'),
  parent: idStr.optional().describe('For a department/program/event: the academy id it belongs to'),
  location: idStr.optional().describe('id in the locations collection'),
});

export const classSchema = articleBase.extend({
  name: z.string(),
  academy: idStr.describe('id in the academies collection'),
  department: idStr.optional(),
  schoolYear: z.union([z.number(), z.string()]).optional(),
  era: taxEnum('eraTypes').optional().describe('Which character era the roster refers to. The roster is built from characters whose eras name this class.'),
  homeroomTeachers: z.array(idStr).default([]),
  status: z.string().optional(),
});

export const organizationSchema = articleBase.extend({
  name: z.string(),
  kind: taxEnum('organizationKinds').default('organization'),
  parent: idStr.optional().describe('Parent organization id'),
  location: idStr.optional(),
});

export const agencySchema = articleBase.extend({
  name: z.string(),
  kind: taxEnum('agencyKinds').default('agency'),
  location: idStr.optional(),
  founder: idStr.optional().describe('Character id'),
  heroes: z.array(idStr).default([]).describe('Character ids attached to the agency in addition to those whose eras list it'),
});

export const locationSchema = articleBase.extend({
  name: z.string(),
  kind: taxEnum('locationKinds').default('location'),
  parent: idStr.optional().describe('Containing location id'),
});

export const worldbuildingSchema = articleBase.extend({
  title: z.string(),
  category: taxEnum('worldbuildingCategories').default('general'),
});

export const productionSchema = articleBase.extend({
  title: z.string(),
  kind: taxEnum('productionKinds'),
  characters: z.array(idStr).default([]),
  episodes: z.array(epRef).default([]),
  credits: z.array(z.string()).default([]),
});

export const librarySchema = articleBase.extend({
  title: z.string(),
  type: taxEnum('libraryTypes'),
  character: idStr.optional().describe('For audience-member pages: the character who sits in the audience'),
});

export type QuirkData = z.infer<typeof quirkSchema>;
export type AcademyData = z.infer<typeof academySchema>;
export type ClassData = z.infer<typeof classSchema>;
