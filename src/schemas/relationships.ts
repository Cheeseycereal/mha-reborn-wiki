import { z } from 'astro/zod';
import { articleBase, canonSchema, epRef, idStr, taxEnum } from './common';

export const participantSchema = z.object({
  character: idStr.describe('Stable character id'),
  role: z.string().optional().describe('For family relationships use: parent, child, spouse, sibling, guardian, ward, grandparent, grandchild, relative. Otherwise free text, e.g. "mentor".'),
  note: z.string().optional(),
});

export const relationshipSchema = articleBase.extend({
  title: z.string().optional().describe('Optional. When omitted the title is built from the participants.'),
  type: taxEnum('relationshipTypes'),
  subtype: z.string().optional().describe('e.g. "siblings", "childhood friends"'),
  participants: z.array(participantSchema).min(2, 'A relationship needs at least two participants').describe('Two or more characters'),
  era: taxEnum('eraTypes').optional().describe('Applicable era'),
  status: taxEnum('relationshipStatuses').optional(),
  description: z.string().optional(),
  history: z
    .array(
      z.object({
        episode: epRef.optional(),
        era: taxEnum('eraTypes').optional(),
        status: taxEnum('relationshipStatuses').optional(),
        text: z.string(),
        canon: canonSchema.optional(),
        spoilerFrom: epRef.optional(),
      }),
    )
    .default([])
    .describe('Development history, oldest first. Never delete old entries; add new ones.'),
  firstEstablished: epRef.optional(),
  latestConfirmation: epRef.optional(),
  episodes: z.array(epRef).default([]),
});

export type RelationshipData = z.infer<typeof relationshipSchema>;
