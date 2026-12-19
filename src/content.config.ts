import { defineCollection } from 'astro:content';
import { glob, type Loader } from 'astro/loaders';
import { COLLECTIONS, type CollName } from './lib/collections';
import { SCHEMAS } from './schemas/registry';
import { contentRoots, fileStem, includePrivateFromEnv, scanCollection } from './lib/scan';

/**
 * One independent record per file. Article collections (characters, episodes, quirks…) use one
 * Markdown/MDX/JSON file per record and the file name IS the permanent id.
 * "Records" collections (facts, knowledge, corrections, mysteries, timeline, sources) are JSON files
 * holding either one record or an array of records, each with its own `id`.
 *
 * The private content directory (private/content) is only loaded when INCLUDE_PRIVATE=true, and that
 * build is written to dist-private/ instead of dist/.
 */
function articleLoader(name: CollName): Loader {
  return glob({
    base: '.',
    pattern: contentRoots(includePrivateFromEnv()).map((r) => `${r.dir}/${name}/**/*.{md,mdx,json}`),
    generateId: ({ entry }) => fileStem(entry),
  });
}

function recordsLoader(name: CollName): Loader {
  return {
    name: `reborn-records-${name}`,
    load: async ({ store, parseData, generateDigest, logger, watcher }) => {
      const run = async () => {
        store.clear();
        const { records, problems } = scanCollection(name, includePrivateFromEnv());
        for (const p of problems) logger.warn(`${p.file}: ${p.message}`);
        for (const rec of records) {
          if (!rec.id) {
            logger.warn(`${rec.file}: record has no "id" and was skipped`);
            continue;
          }
          const data = await parseData({ id: rec.id, data: rec.data, filePath: rec.file });
          store.set({ id: rec.id, data, digest: generateDigest(rec.data), filePath: rec.file });
        }
      };
      await run();
      if (watcher) {
        const dirs = contentRoots(includePrivateFromEnv()).map((r) => `${r.dir}/${name}`);
        watcher.add(dirs);
        const onChange = async (file: string) => {
          if (dirs.some((d) => file.replace(/\\/g, '/').includes(d))) await run();
        };
        watcher.on('change', onChange);
        watcher.on('add', onChange);
        watcher.on('unlink', onChange);
      }
    },
  };
}

const make = <K extends CollName>(name: K) =>
  defineCollection({
    loader: COLLECTIONS[name].format === 'article' ? articleLoader(name) : recordsLoader(name),
    schema: SCHEMAS[name],
  });

export const collections = {
  characters: make('characters'),
  quirks: make('quirks'),
  episodes: make('episodes'),
  arcs: make('arcs'),
  academies: make('academies'),
  classes: make('classes'),
  relationships: make('relationships'),
  organizations: make('organizations'),
  agencies: make('agencies'),
  locations: make('locations'),
  worldbuilding: make('worldbuilding'),
  production: make('production'),
  library: make('library'),
  sources: make('sources'),
  facts: make('facts'),
  knowledge: make('knowledge'),
  corrections: make('corrections'),
  mysteries: make('mysteries'),
  timeline: make('timeline'),
};
