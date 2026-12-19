import { marked } from 'marked';
import { PREFIX_TO_COLLECTION, titleCase } from './collections';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "MM-DD" or "YYYY-MM-DD" → "January 5" (year only when an in-universe year is established). */
export function formatBirthday(value?: string): string | undefined {
  if (!value) return undefined;
  const m = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  const month = MONTHS[Number(m[2]) - 1];
  return m[1] ? `${month} ${Number(m[3])}, ${m[1]}` : `${month} ${Number(m[3])}`;
}

export function formatDate(value?: string | Date): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value + (value.length === 10 ? 'T00:00:00Z' : '')) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : (many ?? one + 's')}`;
}

export function labelFor(list: { id: string; label: string }[], id?: string): string {
  if (!id) return '';
  return list.find((x) => x.id === id)?.label ?? titleCase(id);
}

export const joinList = (items: (string | undefined | false | null)[], sep = ', ') => items.filter(Boolean).join(sep);

/** Replace [[prefix:id|Label]] in a plain string with HTML links using the supplied resolver. */
export function renderWikilinks(text: string, resolve: (collection: string, id: string) => { url: string; title: string } | undefined): string {
  return text.replace(/\[\[([a-z]+):([A-Za-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (whole, prefix: string, id: string, label?: string) => {
    const collection = PREFIX_TO_COLLECTION[prefix.toLowerCase()];
    if (!collection) return whole;
    const hit = resolve(collection, id);
    const text = label ?? hit?.title ?? titleCase(id);
    return hit ? `<a href="${hit.url}">${escapeHtml(text)}</a>` : `<em class="broken-link" title="Broken link ${prefix}:${id}">${escapeHtml(text)}</em>`;
  });
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

marked.setOptions({ gfm: true, breaks: false });

/** Render a short Markdown string (from frontmatter) to HTML. Trusted content only: authors are maintainers. */
export function mdToHtml(text: string, inline = false): string {
  return inline ? (marked.parseInline(text) as string) : (marked.parse(text) as string);
}
