/**
 * Remark plugin: turns [[type:id]] and [[type:id|Label]] in Markdown/MDX bodies into links.
 *
 *   [[char:haruki-sobu]]            → link to the character, labelled with the character's name
 *   [[char:haruki-sobu|Haruki]]     → custom label
 *   [[ep:S3E17]]                    → episode by season/episode number
 *   [[arc:give-me-strength]]  [[quirk:x]]  [[academy:x]]  [[org:x]]  [[loc:x]]  [[fact:fact-0001]] …
 *
 * Prefixes are listed in PREFIX_TO_COLLECTION (src/lib/collections.ts). Broken targets are caught
 * by `npm run validate`; at build time they render as plain text with a "broken-link" class.
 */
import { PREFIX_TO_COLLECTION, entityPath, parseEpisodeRef, titleCase, type CollName } from './collections';
import { titleIndex } from './scan';

const WIKI = /\[\[([a-z]+):([A-Za-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

export interface WikiTarget {
  collection: CollName;
  id: string;
  label?: string;
}

export function parseWikilinks(text: string): WikiTarget[] {
  const out: WikiTarget[] = [];
  for (const m of text.matchAll(WIKI)) {
    const collection = PREFIX_TO_COLLECTION[m[1].toLowerCase()];
    if (collection) out.push({ collection, id: m[2], label: m[3] });
  }
  return out;
}

/** Resolve "S3E17"-style ids to the real episode file id using the content index. */
function resolveId(collection: CollName, id: string): string {
  if (collection !== 'episodes') return id;
  const ref = parseEpisodeRef(id);
  if (!ref) return id;
  for (const [epId, info] of titleIndex().episodes ?? []) {
    if (info.season === ref.season && info.episode === ref.episode) return epId;
  }
  return id;
}

export function remarkWikilinks(options: { base?: string } = {}) {
  const base = (options.base ?? '/').replace(/\/$/, '');
  return (tree: any) => {
    const idx = titleIndex();
    const walk = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;
      // Never rewrite inside code or existing links
      if (node.type === 'link' || node.type === 'linkReference' || node.type === 'code' || node.type === 'inlineCode') return;
      const next: any[] = [];
      for (const child of node.children) {
        if (child.type === 'text' && child.value.includes('[[')) {
          let last = 0;
          const value: string = child.value;
          for (const m of value.matchAll(WIKI)) {
            const collection = PREFIX_TO_COLLECTION[m[1].toLowerCase()];
            if (!collection) continue;
            const start = m.index ?? 0;
            if (start > last) next.push({ type: 'text', value: value.slice(last, start) });
            const id = resolveId(collection, m[2]);
            const info = idx[collection]?.get(id);
            const label = m[3] ?? info?.title ?? titleCase(id);
            if (info) {
              next.push({ type: 'link', url: `${base}${entityPath(collection, id)}`, title: null, children: [{ type: 'text', value: label }] });
            } else {
              next.push({ type: 'emphasis', data: { hProperties: { className: ['broken-link'], title: `Broken wikilink: ${m[1]}:${m[2]}` } }, children: [{ type: 'text', value: label }] });
            }
            last = start + m[0].length;
          }
          if (last < value.length) next.push({ type: 'text', value: value.slice(last) });
        } else {
          walk(child);
          next.push(child);
        }
      }
      node.children = next;
    };
    walk(tree);
  };
}
