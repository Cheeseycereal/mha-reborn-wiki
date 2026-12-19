import { z } from 'astro/zod';
import { articleBase, canonSchema, epRef, idStr, strList, taxEnum, textItem } from './common';

const themeInfo = z.object({
  title: z.string().optional(),
  artist: z.string().optional(),
  notes: z.string().optional(),
});

export const sceneSchema = z.object({
  title: z.string().optional(),
  summary: z.string(),
  characters: z.array(idStr).default([]),
  location: idStr.optional(),
  library: z.boolean().default(false).describe('TRUE if this scene happens in Liora\'s Library (the meta layer), not in the story'),
  canon: canonSchema.optional(),
  spoilerFrom: epRef.optional(),
});

export const episodeSchema = articleBase.extend({
  kind: taxEnum('episodeKinds').default('episode'),
  season: z.number().int().min(0).optional().describe('Required for kind "episode"'),
  episode: z.number().int().min(0).optional().describe('Required for kind "episode"'),
  title: z.string(),
  status: taxEnum('episodeStatuses').optional(),
  arc: idStr.optional().describe('Primary story arc id'),
  arcs: z.array(idStr).default([]).describe('Additional or overlapping arcs'),
  scenes: z.array(sceneSchema).default([]).describe('Chronological scene breakdown'),
  featuredCharacters: z.array(idStr).default([]),
  featuredLocations: z.array(idStr).default([]),
  introductions: z.array(z.object({ character: idStr, note: z.string().optional() })).default([]).describe('Characters first introduced in this episode'),
  characterDevelopments: z.array(z.object({ character: idStr, note: z.string() })).default([]),
  relationshipDevelopments: z
    .array(z.object({ relationship: idStr.optional(), characters: z.array(idStr).default([]), note: z.string() }))
    .default([]),
  quirkDevelopments: z.array(z.object({ quirk: idStr.optional(), character: idStr.optional(), note: z.string() })).default([]),
  revelations: z.array(textItem({ fact: idStr.optional(), canon: taxEnum('canon').optional(), spoilerFrom: epRef.optional() })).default([]),
  unresolvedQuestions: z.array(textItem({ mystery: idStr.optional() })).default([]),
  libraryReactions: z
    .array(z.object({ speaker: z.string().describe('Character id (preferred) or free-text name'), text: z.string(), note: z.string().optional() }))
    .default([])
    .describe("Reactions from Liora's Library audience. These are NOT events inside the story."),
  libraryNotes: z.string().optional(),
  opening: themeInfo.optional(),
  ending: themeInfo.optional(),
  postCredit: z.array(z.object({ title: z.string().optional(), summary: z.string(), characters: z.array(idStr).default([]), canon: canonSchema.optional() })).default([]),
  productionNotes: z.string().optional(),
});

export const arcSchema = articleBase.extend({
  title: z.string(),
  kind: taxEnum('arcKinds').default('major'),
  status: taxEnum('arcStatuses').optional(),
  season: z.number().int().min(0).optional(),
  episodeRange: z.object({ from: epRef.optional(), to: epRef.optional() }).optional().describe('Leave "to" out while the arc is ongoing. Do not guess unknown ends.'),
  parent: idStr.optional().describe('Parent arc id for a nested mini-arc'),
  relatedArcs: z.array(idStr).default([]),
  centralCharacters: z.array(idStr).default([]),
  supportingCharacters: z.array(idStr).default([]),
  conflicts: strList.default([]),
  developments: z.array(textItem({ episode: epRef.optional() })).default([]),
  themes: strList.default([]),
  events: z.array(z.object({ title: z.string(), summary: z.string().optional(), episode: epRef.optional(), canon: canonSchema.optional() })).default([]),
  episodes: z.array(epRef).default([]).describe('Extra episodes associated with the arc. Episodes that list this arc are included automatically.'),
});

export type EpisodeData = z.infer<typeof episodeSchema>;
export type ArcData = z.infer<typeof arcSchema>;
