/**
 * Layout for relationship charts and family trees. Pure geometry: it returns node boxes and SVG path
 * strings; components only draw them. The same information is always rendered as a readable table
 * next to the chart, so nothing exists only inside a picture.
 */
import type { Entry, World } from './world';
import tax from '../data/taxonomies.json';
import { labelFor } from './format';

export interface GNode { id: string; label: string; href?: string; x: number; y: number; w: number; h: number; focus?: boolean }
export interface GEdge { key: string; style: 'solid' | 'dashed' | 'dotted' | 'double'; label?: string; path: string; lx: number; ly: number }
export interface Graph { nodes: GNode[]; edges: GEdge[]; width: number; height: number }

const H = 38;
const widthFor = (label: string) => Math.max(104, Math.min(230, Math.round(label.length * 8.4 + 28)));
const clip = (s: string, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function styleFor(types: Set<string>): GEdge['style'] {
  if (types.has('family')) return 'double';
  if (types.has('rivalry')) return 'dotted';
  if (types.has('friendship') || types.has('former')) return 'dashed';
  return 'solid';
}

/** Star chart: the focus character in the middle, everyone they share a relationship record with around them. */
export function egoGraph(world: World, focusId: string): Graph | null {
  const focus = world.char(focusId);
  if (!focus) return null;
  const partners = new Map<string, Set<string>>();
  for (const rel of world.relationshipsOf(focusId)) {
    for (const p of rel.data.participants) {
      if (p.character === focusId) continue;
      (partners.get(p.character) ?? partners.set(p.character, new Set()).get(p.character)!).add(rel.data.type);
    }
  }
  if (!partners.size) return null;

  const ids = [...partners.keys()];
  const n = ids.length;
  const rx = Math.max(190, 34 * n);
  const ry = Math.max(120, 24 * n);
  const cx = rx + 140;
  const cy = ry + 60;
  const nodes: GNode[] = [];
  const fl = clip(focus.title);
  nodes.push({ id: focusId, label: fl, x: cx - 80, y: cy - H / 2, w: 160, h: H, focus: true });
  ids.forEach((id, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const e = world.char(id);
    const label = clip(e?.title ?? id);
    const w = widthFor(label);
    nodes.push({ id, label, href: e?.path, x: cx + rx * Math.cos(a) - w / 2, y: cy + ry * Math.sin(a) - H / 2, w, h: H });
  });
  const edges: GEdge[] = ids.map((id) => {
    const t = nodes.find((x) => x.id === id)!;
    const tx = t.x + t.w / 2;
    const ty = t.y + t.h / 2;
    const types = partners.get(id)!;
    return {
      key: id,
      style: styleFor(types),
      label: [...types].map((x) => labelFor(tax.relationshipTypes, x)).join(' / '),
      path: `M${cx},${cy} L${tx},${ty}`,
      lx: (cx + tx) / 2,
      ly: (cy + ty) / 2,
    };
  });
  return { nodes, edges, width: cx * 2, height: cy * 2 };
}

type FamKind = 'parent-child' | 'spouse' | 'sibling' | 'grand' | 'relative';
interface FamEdge { a: string; b: string; kind: FamKind }

const PARENT = new Set(['parent', 'guardian']);
const CHILD = new Set(['child', 'ward']);

export function familyEdges(world: World): FamEdge[] {
  const out: FamEdge[] = [];
  for (const rel of world.entries.relationships) {
    if (rel.data.type !== 'family') continue;
    const ps: { id: string; role: string }[] = rel.data.participants.map((p: any) => ({ id: p.character, role: String(p.role ?? '').toLowerCase().trim() }));
    for (const x of ps)
      for (const y of ps) {
        if (x.id === y.id) continue;
        if (PARENT.has(x.role) && CHILD.has(y.role)) out.push({ a: x.id, b: y.id, kind: 'parent-child' });
        else if (x.role === 'grandparent' && y.role === 'grandchild') out.push({ a: x.id, b: y.id, kind: 'grand' });
        else if (x.id < y.id && x.role === 'spouse' && y.role === 'spouse') out.push({ a: x.id, b: y.id, kind: 'spouse' });
        else if (x.id < y.id && x.role === 'sibling' && y.role === 'sibling') out.push({ a: x.id, b: y.id, kind: 'sibling' });
        else if (x.id < y.id && (x.role === 'relative' || y.role === 'relative')) out.push({ a: x.id, b: y.id, kind: 'relative' });
      }
  }
  return out;
}

/** Characters that appear in at least one family relationship. */
export function charactersWithFamily(world: World): Entry[] {
  const ids = new Set<string>();
  for (const e of familyEdges(world)) {
    ids.add(e.a);
    ids.add(e.b);
  }
  return [...ids].map((id) => world.char(id)).filter(Boolean) as Entry[];
}

export function familyGraph(world: World, focusId: string): Graph | null {
  const edges = familyEdges(world);
  if (!edges.some((e) => e.a === focusId || e.b === focusId)) return null;

  // BFS assigning generation levels
  const level = new Map<string, number>([[focusId, 0]]);
  const order: string[] = [focusId];
  const used: FamEdge[] = [];
  for (let i = 0; i < order.length; i++) {
    const cur = order[i];
    for (const e of edges) {
      if (e.a !== cur && e.b !== cur) continue;
      const other = e.a === cur ? e.b : e.a;
      const l = level.get(cur)!;
      let nl = l;
      if (e.kind === 'parent-child') nl = e.a === cur ? l + 1 : l - 1;
      else if (e.kind === 'grand') nl = e.a === cur ? l + 2 : l - 2;
      if (!level.has(other)) {
        level.set(other, nl);
        order.push(other);
      }
      if (!used.includes(e)) used.push(e);
    }
  }
  const minL = Math.min(...level.values());
  const rows = new Map<number, string[]>();
  for (const id of order) {
    const l = level.get(id)! - minL;
    rows.set(l, [...(rows.get(l) ?? []), id]);
  }
  // keep spouses adjacent
  for (const [l, ids] of rows) {
    for (const e of used.filter((x) => x.kind === 'spouse')) {
      const i = ids.indexOf(e.a);
      const j = ids.indexOf(e.b);
      if (i >= 0 && j >= 0 && Math.abs(i - j) > 1) {
        ids.splice(j, 1);
        ids.splice(ids.indexOf(e.a) + 1, 0, e.b);
      }
    }
    rows.set(l, ids);
  }

  const gapX = 30;
  const gapY = 96;
  const labels = new Map<string, string>();
  const widths = new Map<string, number>();
  for (const id of order) {
    const label = clip(world.charName(id));
    labels.set(id, label);
    widths.set(id, widthFor(label));
  }
  const rowWidth = (ids: string[]) => ids.reduce((s, id) => s + widths.get(id)! + gapX, -gapX);
  const maxW = Math.max(...[...rows.values()].map(rowWidth));
  const width = maxW + 80;
  const nodes: GNode[] = [];
  for (const [l, ids] of rows) {
    let x = (width - rowWidth(ids)) / 2;
    for (const id of ids) {
      const w = widths.get(id)!;
      nodes.push({ id, label: labels.get(id)!, href: world.char(id)?.path, x, y: 30 + l * (H + gapY), w, h: H, focus: id === focusId });
      x += w + gapX;
    }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const gedges: GEdge[] = used.map((e, i) => {
    const A = byId.get(e.a)!;
    const B = byId.get(e.b)!;
    const ac = A.x + A.w / 2;
    const bc = B.x + B.w / 2;
    if (e.kind === 'spouse') {
      const [L, R] = A.x < B.x ? [A, B] : [B, A];
      const y = L.y + H / 2;
      return { key: `${i}`, style: 'double', path: `M${L.x + L.w},${y} L${R.x},${y}`, lx: (L.x + L.w + R.x) / 2, ly: y - 8 };
    }
    if (e.kind === 'sibling') {
      const top = Math.min(A.y, B.y) - 6;
      return { key: `${i}`, style: 'dotted', label: 'siblings', path: `M${ac},${A.y} Q${(ac + bc) / 2},${top - 26} ${bc},${B.y}`, lx: (ac + bc) / 2, ly: top - 14 };
    }
    if (e.kind === 'relative') {
      return { key: `${i}`, style: 'dashed', label: 'relatives', path: `M${ac},${A.y + H} L${bc},${B.y}`, lx: (ac + bc) / 2, ly: (A.y + B.y + H) / 2 };
    }
    // parent → child (and grandparent → grandchild) as an elbow
    const y1 = A.y + H;
    const y2 = B.y;
    const mid = (y1 + y2) / 2;
    return {
      key: `${i}`,
      style: e.kind === 'grand' ? 'dashed' : 'solid',
      label: e.kind === 'grand' ? 'grandparent' : undefined,
      path: `M${ac},${y1} L${ac},${mid} L${bc},${mid} L${bc},${y2}`,
      lx: bc,
      ly: mid - 4,
    };
  });
  const height = 30 + (Math.max(...rows.keys()) + 1) * (H + gapY) - gapY + 30;
  return { nodes, edges: gedges, width, height };
}

/** Plain-text rows for the table that always accompanies a family tree. */
export function familyRows(world: World, focusId: string): { relation: string; person: Entry | undefined; id: string; relationship?: Entry }[] {
  const out: { relation: string; person: Entry | undefined; id: string; relationship?: Entry }[] = [];
  for (const rel of world.relationshipsOf(focusId)) {
    if (rel.data.type !== 'family') continue;
    const me = rel.data.participants.find((p: any) => p.character === focusId);
    for (const p of rel.data.participants) {
      if (p.character === focusId) continue;
      out.push({ relation: [p.role, me?.role && `(this character: ${me.role})`].filter(Boolean).join(' '), person: world.char(p.character), id: p.character, relationship: rel });
    }
  }
  return out;
}
