import { z } from 'astro/zod';
import { articleBase, canonSchema, epRef, idStr, imageSchema, refStr, sourceRef, strList, taxEnum } from './common';

/** Affiliation: a plain string ("agency:some-id" for a link, or free text) or an object with role details. */
export const affiliation = z.union([
  z.string(),
  z.object({
    ref: z.string().optional().describe('"agency:id", "org:id" or "academy:id"'),
    label: z.string().optional().describe('Display text when there is no ref'),
    role: z.string().optional(),
    department: idStr.optional().describe('Department id inside the academy'),
    note: z.string().optional(),
  }),
]);

export const education = z.object({
  academy: idStr.optional().describe('id in the academies collection'),
  department: idStr.optional().describe('id of a department in the academies collection'),
  class: idStr.optional().describe('id in the classes collection. This is what puts the character on a class roster.'),
  schoolYear: z.union([z.number(), z.string()]).optional(),
  studentNumber: z.union([z.number(), z.string()]).optional().describe('Only when established'),
  examStatus: z.string().optional(),
  licenseStatus: z.string().optional(),
  internship: z.string().optional().describe('"agency:id" for a link, or free text'),
  practicum: z.string().optional().describe('"agency:id" for a link, or free text'),
  workStudy: z.string().optional(),
});

/**
 * An era is a snapshot of one character at one point in their life. Eras are additive:
 * add a new era for new information instead of overwriting an older one.
 */
export const eraSchema = z.object({
  id: idStr.describe('Unique within this character, e.g. "reborn" or "student"'),
  type: taxEnum('eraTypes'),
  label: z.string().optional(),
  current: z.boolean().default(false).describe('Exactly one era should be current: the default shown in the infobox and directories'),
  summary: z.string().optional(),
  age: z.union([z.number(), z.string()]).optional(),
  heroName: z.string().optional(),
  villainName: z.string().optional(),
  occupation: strList.default([]),
  affiliations: z.array(affiliation).default([]),
  education: education.optional(),
  quirks: z.array(idStr).default([]).describe('ids in the quirks collection'),
  quirkNotes: z.string().optional().describe('Free text about the Quirk when no registry article exists yet'),
  status: taxEnum('characterStatuses').optional(),
  residence: z.string().optional().describe('"loc:id" or free text'),
  appearance: z.string().optional(),
  abilities: z.string().optional(),
  image: imageSchema.optional(),
  canon: canonSchema.optional(),
  spoilerFrom: epRef.optional(),
  sources: z.array(sourceRef).default([]),
});

const birthday = z.preprocess(
  (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v),
  z
    .string()
    .regex(/^(?:\d{4}-)?(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Birthday must be "MM-DD" (or "YYYY-MM-DD" only if an in-universe year is established)')
    .optional(),
);

export const characterSchema = articleBase.extend({
  name: z.string().describe('Full name as established'),
  nameJa: z.string().optional(),
  nameReading: z.string().optional().describe('Romanized reading, only if confirmed'),
  nicknames: z.array(z.string()).default([]),
  generation: taxEnum('generations').optional(),
  roles: z.array(taxEnum('roles')).default([]).describe('Drives category pages: hero-student, pro-hero, faculty…'),
  birthday,
  pronouns: z.string().optional(),
  nationality: z.string().optional(),
  heritage: z.string().optional(),
  narrativeRole: z.string().optional().describe('e.g. "Central protagonist and narrator"'),
  firstAppearance: epRef.optional().describe('If omitted, derived from episode content'),
  latestAppearance: epRef.optional().describe('If omitted, derived from episode content'),
  eras: z.array(eraSchema).default([]),
  unconfirmed: z.array(z.string()).default([]).describe('Names of fields shown with an "unconfirmed" tag, e.g. ["birthday", "heritage"]'),
  notableMoments: z
    .array(z.object({ title: z.string(), episode: epRef.optional(), text: z.string().optional(), canon: canonSchema.optional() }))
    .default([]),
  trivia: z.array(z.string()).default([]),
});

export type CharacterData = z.infer<typeof characterSchema>;
export type EraData = z.infer<typeof eraSchema>;
export type AffiliationData = z.infer<typeof affiliation>;
export { refStr };
