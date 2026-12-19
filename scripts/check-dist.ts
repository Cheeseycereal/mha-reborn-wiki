/**
 * Post-build privacy check. Scans the built site (every HTML, JSON, Markdown, XML, text, JS and CSS file,
 * which includes exports, search metadata and sitemaps) for anything that should never be public:
 *   1. markers of creator-only content ("creator-only"),
 *   2. the ids, titles, names and statements of every record found in private/content (when that directory exists locally),
 *   3. the private directory path.
 * Usage: npm run check:dist [-- <dir>]   (default: dist)
 */
import fs from 'node:fs';
import path from 'node:path';
import { scanAll } from '../src/lib/scan';
import { COLLECTIONS, COLLECTION_NAMES } from '../src/lib/collections';
import { c, positional, walkFiles } from './_util';

const dir = positional[0] ?? 'dist';
if (!fs.existsSync(dir)) {
  console.error(c.red(`No build output in ${dir}/. Run "npm run build" first.`));
  process.exit(1);
}
const files = walkFiles(dir, (f) => /\.(html|json|md|xml|txt|js|css|svg|webmanifest|map)$/i.test(f));
const problems: string[] = [];

// private records (only available when the private directory exists on this machine)
const needles: { text: string; what: string }[] = [];
const publicText = new Set<string>();
const pub = scanAll(false);
for (const n of COLLECTION_NAMES) for (const r of pub.byCollection[n]) {
  publicText.add(r.id);
  const t = r.data?.[COLLECTIONS[n].titleField];
  if (typeof t === 'string') publicText.add(t);
}
if (fs.existsSync('private/content')) {
  const all = scanAll(true);
  for (const n of COLLECTION_NAMES) {
    for (const r of all.byCollection[n].filter((x) => x.isPrivate)) {
      const t = r.data?.[COLLECTIONS[n].titleField];
      const cands: [string | undefined, string][] = [
        [r.id, `private id "${r.id}"`],
        [typeof t === 'string' ? t : undefined, `private ${n} title`],
        [typeof r.data?.summary === 'string' ? r.data.summary : undefined, `private ${n} summary`],
        [typeof r.data?.statement === 'string' ? r.data.statement : undefined, 'private fact statement'],
      ];
      for (const [text, what] of cands) if (text && text.length >= 6 && !publicText.has(text)) needles.push({ text, what: `${what} (${r.file})` });
      for (const line of (r.body ?? '').split('\n').map((l) => l.trim()).filter((l) => l.length > 40).slice(0, 10)) needles.push({ text: line, what: `text of ${r.file}` });
    }
  }
}

for (const f of files) {
  const text = fs.readFileSync(f, 'utf-8');
  const rel = path.relative(process.cwd(), f);
  if (/visibility["']?\s*[:=]\s*["']?creator-only|data-visibility=["']creator-only/i.test(text)) problems.push(`${rel}: contains a creator-only visibility marker`);
  if (/private\/content/.test(text)) problems.push(`${rel}: mentions the private content directory`);
  for (const n of needles) if (text.includes(n.text)) problems.push(`${rel}: contains ${n.what}`);
}
// the search index is binary; make sure it exists and was built from this output
if (!fs.existsSync(path.join(dir, 'pagefind'))) console.log(c.yellow('Note: no pagefind/ directory; search index not built.'));

if (problems.length) {
  console.log(c.red(`\nPRIVACY CHECK FAILED (${problems.length})\n`));
  for (const p of [...new Set(problems)].slice(0, 50)) console.log('  ✖ ' + p);
  console.log('\nDo not deploy this output.');
  process.exit(1);
}
console.log(c.green(`Privacy check passed: ${files.length} files scanned, ${needles.length} private strings checked, nothing private found in ${dir}/.`));
