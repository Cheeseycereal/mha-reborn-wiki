/**
 * Raw content scanner (Node only). Reads content files straight from disk without Astro.
 * Used by: the content loaders (records collections), the remark wikilink plugin, validate.ts,
 * check-dist.ts, new.ts and the placeholder remover.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { COLLECTION_NAMES, COLLECTIONS, type CollName } from './collections';

export const ROOT = process.cwd();
export const PUBLIC_CONTENT = 'src/content';
export const PRIVATE_CONTENT = 'private/content';

export interface RawRecord {
  collection: CollName;
  id: string;
  /** Path relative to the project root. */
  file: string;
  /** True when loaded from the private content directory. */
  isPrivate: boolean;
  data: any;
  body: string;
  /** Index inside the file when the file holds an array of records. */
  index?: number;
}

export interface ScanProblem {
  file: string;
  message: string;
}

export const includePrivateFromEnv = () => process.env.INCLUDE_PRIVATE === 'true';

export function contentRoots(includePrivate: boolean): { dir: string; isPrivate: boolean }[] {
  const roots = [{ dir: PUBLIC_CONTENT, isPrivate: false }];
  if (includePrivate) roots.push({ dir: PRIVATE_CONTENT, isPrivate: true });
  return roots;
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (dirent.name.startsWith('.')) continue;
    const full = path.join(dir, dirent.name);
    if (dirent.isDirectory()) out.push(...walk(full));
    else if (/\.(md|mdx|json)$/i.test(dirent.name)) out.push(full);
  }
  return out.sort();
}

export function parseFrontmatter(text: string): { data: any; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { data: {}, body: text };
  return { data: YAML.parse(m[1]) ?? {}, body: m[2] };
}

export function fileStem(file: string): string {
  return path.basename(file).replace(/\.(md|mdx|json)$/i, '');
}

export function scanCollection(collection: CollName, includePrivate = includePrivateFromEnv(), root = ROOT): { records: RawRecord[]; problems: ScanProblem[] } {
  const meta = COLLECTIONS[collection];
  const records: RawRecord[] = [];
  const problems: ScanProblem[] = [];
  for (const { dir, isPrivate } of contentRoots(includePrivate)) {
    for (const abs of walk(path.join(root, dir, collection))) {
      const file = path.relative(root, abs).split(path.sep).join('/');
      try {
        const text = fs.readFileSync(abs, 'utf-8');
        if (/\.json$/i.test(abs)) {
          const json = JSON.parse(text);
          if (json && typeof json === 'object' && !Array.isArray(json)) delete json.$schema;
          if (meta.format === 'records') {
            const items = Array.isArray(json) ? json : [json];
            items.forEach((item, index) => {
              if (item && typeof item === 'object') delete item.$schema;
              records.push({ collection, id: String(item?.id ?? ''), file, isPrivate, data: item, body: '', index });
            });
          } else {
            records.push({ collection, id: fileStem(file), file, isPrivate, data: json, body: '' });
          }
        } else {
          const { data, body } = parseFrontmatter(text);
          records.push({ collection, id: fileStem(file), file, isPrivate, data, body });
        }
      } catch (err: any) {
        problems.push({ file, message: `Could not parse file: ${err?.message ?? err}` });
      }
    }
  }
  return { records, problems };
}

export function scanAll(includePrivate = includePrivateFromEnv(), root = ROOT) {
  const byCollection = {} as Record<CollName, RawRecord[]>;
  const problems: ScanProblem[] = [];
  for (const name of COLLECTION_NAMES) {
    const r = scanCollection(name, includePrivate, root);
    byCollection[name] = r.records;
    problems.push(...r.problems);
  }
  return { byCollection, problems };
}

/** Quick lookup used by the remark plugin: collection → id → { title, season?, episode? }. */
export interface TitleInfo { title: string; season?: number; episode?: number }
let titleCache: Record<string, Map<string, TitleInfo>> | null = null;

export function titleIndex(): Record<string, Map<string, TitleInfo>> {
  if (titleCache) return titleCache;
  const idx: Record<string, Map<string, TitleInfo>> = {};
  const { byCollection } = scanAll();
  for (const name of COLLECTION_NAMES) {
    const map = new Map<string, TitleInfo>();
    for (const rec of byCollection[name]) {
      const t = rec.data?.[COLLECTIONS[name].titleField];
      map.set(rec.id, { title: typeof t === 'string' ? t : rec.id, season: rec.data?.season, episode: rec.data?.episode });
    }
    idx[name] = map;
  }
  titleCache = idx;
  return idx;
}
