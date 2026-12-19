import { z } from 'astro/zod';
import { dateStr, epRef, idStr, recordBase, refStr, revisionEntry, strList, taxEnum } from './common';

const prefixedId = (prefix: string) => z.string().regex(new RegExp(`^${prefix}[a-z0-9]+(?:-[a-z0-9]+)*$`), `Id must start with "${prefix}" followed by lowercase letters, digits and hyphens`);

export const sourceSchema = recordBase.extend({
  id: prefixedId('src-'),
  title: z.string(),
  kind: taxEnum('sourceKinds'),
  description: z.string().optional(),
  filename: z.string().optional().describe('Original file name in the archive'),
  lineCount: z.number().int().min(0).optional(),
  covers: z.string().optional().describe('What part of the story the source covers, e.g. "Season III episodes 10-17"'),
  episodes: z.array(epRef).default([]),
});

export const factSchema = recordBase.extend({
  id: prefixedId('fact-').describe('Permanent unique id. Never reuse or change it.'),
  statement: z.string().describe('One precise, self-contained statement of the fact'),
  classification: taxEnum('canon'),
  subjects: z.array(refStr).default([]).describe('What the fact is about, "prefix:id"'),
  era: z.string().optional().describe('Applicable story era'),
  episode: epRef.optional().describe('Applicable episode'),
  confirmedAt: epRef.optional().describe('Episode of latest confirmation'),
  confirmedDate: dateStr.optional().describe('Real-world date of latest confirmation (for creator-confirmed canon)'),
  history: z.array(revisionEntry).default([]).describe('Revision history, oldest first'),
  supersedes: z.array(idStr).default([]).describe('Older fact ids this one replaces. Keep the old fact; do not delete it.'),
  supersededBy: idStr.optional().describe('Newer fact id that replaces this one'),
});

export const knowledgeSchema = recordBase.extend({
  id: prefixedId('know-'),
  character: idStr.describe('Character who holds this knowledge'),
  fact: idStr.optional().describe('Fact id the character knows about'),
  topic: z.string().describe('Short label for what this is about'),
  learned: z
    .object({
      episode: epRef.optional(),
      era: taxEnum('eraTypes').optional(),
      how: z.string().optional(),
      from: idStr.optional().describe('Character who told or showed them'),
    })
    .optional(),
  knows: strList.default([]).describe('Details the character knows'),
  doesNotKnow: strList.default([]).describe('Details the character does NOT know'),
  hasShared: taxEnum('yesNo').default('unknown'),
  sharedWith: z.array(idStr).default([]),
  othersWhoKnow: z.array(idStr).default([]),
  libraryAudienceKnows: taxEnum('yesNo').default('unknown'),
});

export const correctionSchema = recordBase.extend({
  id: prefixedId('corr-'),
  title: z.string(),
  type: taxEnum('correctionTypes'),
  date: dateStr.optional(),
  episode: epRef.optional(),
  affects: z.array(refStr).default([]),
  oldInfo: z.string().describe('What was previously recorded. Always keep this as historical context.'),
  newInfo: z.string(),
  reason: z.string().optional(),
  supersedesFacts: z.array(idStr).default([]),
  newFacts: z.array(idStr).default([]),
  classification: taxEnum('canon').default('creator-confirmed'),
});

const clue = z.object({
  id: idStr.optional(),
  text: z.string(),
  episode: epRef.optional(),
  fact: idStr.optional(),
  classification: taxEnum('canon').optional(),
  visibility: taxEnum('visibility').default('public'),
  spoilerFrom: epRef.optional(),
});

export const mysterySchema = recordBase.extend({
  id: prefixedId('myst-'),
  title: z.string(),
  status: taxEnum('mysteryStatuses').default('open'),
  question: z.string().describe('The question the story is asking, stated without answering it'),
  introducedIn: epRef.optional(),
  clues: z.array(clue).default([]).describe('Established clues, in order of appearance'),
  relatedCharacters: z.array(idStr).default([]),
  resolution: z.object({ episode: epRef.optional(), text: z.string() }).optional(),
  classification: taxEnum('canon').default('story-canon'),
});

export const timelineSchema = recordBase.extend({
  id: prefixedId('tl-'),
  title: z.string(),
  description: z.string().optional(),
  order: z.number().describe('Relative sort position. Only the ordering matters; it is NOT a calendar year.'),
  when: z
    .object({
      label: z.string().optional().describe('Human-readable timing, e.g. "Before the entrance exam"'),
      era: taxEnum('eraTypes').optional(),
      episode: epRef.optional(),
      date: dateStr.optional().describe('ONLY when an in-universe date is explicitly established'),
    })
    .default({}),
  after: z.array(idStr).default([]).describe('Timeline ids that must come before this event. Validated against `order` and dates.'),
  characters: z.array(idStr).default([]),
  locations: z.array(idStr).default([]),
  classification: taxEnum('canon').default('story-canon'),
});

export type FactData = z.infer<typeof factSchema>;
export type KnowledgeData = z.infer<typeof knowledgeSchema>;
export type CorrectionData = z.infer<typeof correctionSchema>;
export type MysteryData = z.infer<typeof mysterySchema>;
export type TimelineData = z.infer<typeof timelineSchema>;
export type SourceData = z.infer<typeof sourceSchema>;
