/**
 * Shared schema building blocks. Everything is OPTIONAL unless stated, so incomplete articles never break the build.
 * Controlled vocabularies (canon classes, roles, relationship types…) come from src/data/taxonomies.json.
 */
import { z } from 'astro/zod';
import tax from '../data/taxonomies.json';

export type TaxKey = Exclude<keyof typeof tax, '_readme'>;

export const taxIds = (key: TaxKey): [string, ...string[]] => (tax[key] as { id: string }[]).map((x) => x.id) as [string, ...string[]];

/** Enum built from a taxonomy with a helpful error message that points at the taxonomy file. */
export const taxEnum = (key: TaxKey) => {
  const ids = taxIds(key);
  return z.enum(ids, {
    errorMap: (_issue, ctx) => ({
      message: `Invalid ${key} value "${String(ctx.data)}". Allowed: ${ids.join(', ')}. (To add a value, edit src/data/taxonomies.json.)`,
    }),
  });
};

/** Lowercase kebab-case identifier. */
export const idStr = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'IDs must be lowercase kebab-case (letters, digits, hyphens), e.g. "haruki-sobu"');

/** Episode reference: "S3E17" (season/episode number) or the id of a movie/special/intermission record. */
export const epRef = z
  .string()
  .regex(/^(?:[sS]\d{1,2}[eE]\d{1,3}|[a-z0-9]+(?:-[a-z0-9]+)*)$/, 'Episode references look like "S3E17", or the id of a movie/special/intermission');

/** Polymorphic reference "prefix:id", e.g. "agency:some-agency". Plain text is also allowed where a field is "ref or text". */
export const refStr = z.string().regex(/^[a-z]+:[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'References look like "char:haruki-sobu" (prefix:id). Valid prefixes are listed in docs/CONTENT_GUIDE.md');

/** Accept a string or an array of strings; always yields an array. */
export const strList = z.preprocess((v) => (v === undefined || v === null ? [] : typeof v === 'string' ? [v] : v), z.array(z.string()));

/** Accept a bare string or a { text, ... } object; always yields an object with `text`. */
export const textItem = <T extends z.ZodRawShape>(extra: T) =>
  z.preprocess((v) => (typeof v === 'string' ? { text: v } : v), z.object({ text: z.string(), ...extra }));

/** ISO-style date string. Real-world dates only; REBORN's in-universe calendar years must not be invented. */
export const dateStr = z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), z.string());

export const sourceRef = z.object({
  source: idStr.describe('id of a record in the "sources" collection'),
  lines: z.array(z.union([z.string(), z.number()]).transform(String)).optional().describe('Original source line ranges, e.g. ["1204-1260", "1302"]'),
  episode: epRef.optional(),
  note: z.string().optional(),
});

export const imageSchema = z.object({
  src: z.string().describe('Path under /public, e.g. "/images/characters/haruki-sobu.webp". Leave out to show the placeholder.'),
  alt: z.string().default(''),
  caption: z.string().optional(),
  credit: z.string().optional(),
  kind: z.enum(['official', 'concept', 'costume', 'screenshot', 'fan-art', 'reference', 'other']).optional(),
  era: z.string().optional().describe('Era id this image belongs to'),
  episode: epRef.optional(),
  pending: z.boolean().optional().describe('True while the artwork has not been supplied yet'),
});

export const canonSchema = z.object({
  classification: taxEnum('canon'),
  era: z.string().optional().describe('Applicable story era id'),
  episode: epRef.optional().describe('Episode the information applies to / was established in'),
  confirmedAt: epRef.optional().describe('Episode of latest confirmation'),
  supersededBy: z.string().optional().describe('Id of the fact or correction that replaces this'),
  note: z.string().optional(),
});

export const revisionEntry = z.object({
  date: dateStr.optional(),
  episode: epRef.optional(),
  summary: z.string(),
  by: z.string().optional(),
});

/** Fields shared by every record in every collection. */
export const recordBase = z.object({
  summary: z.string().optional().describe('One or two sentences. Used for cards, search excerpts and exports.'),
  visibility: taxEnum('visibility').default('public'),
  spoilerFrom: epRef.optional().describe('Reader spoiler filter hides this until the reader has reached this episode'),
  sources: z.array(sourceRef).default([]),
  tags: z.array(z.string()).default([]),
  created: z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), z.string().optional()),
  updated: z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), z.string().optional()),
  placeholder: z.boolean().default(false).describe('TRUE for demonstration data. `npm run placeholders:remove` deletes every placeholder record.'),
  stub: z.boolean().default(false).describe('Marks an article that exists structurally but has no real content yet'),
});

/** Fields shared by article-style records (those with pages). */
export const articleBase = recordBase.extend({
  canon: canonSchema.optional(),
  image: imageSchema.optional(),
  gallery: z.array(imageSchema).default([]),
  related: z.array(refStr).default([]).describe('Manually chosen related articles, "prefix:id"'),
  titleJa: z.string().optional().describe('Japanese title/name. Only fill this in when the spelling is confirmed.'),
  aliases: z.array(z.string()).default([]).describe('Other names this article is known by (used by search)'),
  previousIds: z.array(idStr).default([]).describe('Former ids of this record, kept for traceability after a rename'),
});

export type CanonInfo = z.infer<typeof canonSchema>;
export type SourceRef = z.infer<typeof sourceRef>;
export type ImageInfo = z.infer<typeof imageSchema>;
