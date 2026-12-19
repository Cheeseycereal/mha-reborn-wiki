/** Build <select> options from the values actually present in the data (so filters never list dead options). */
export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

export function buildFilter(key: string, label: string, values: Iterable<string | undefined | null>, labeler: (v: string) => string = (v) => v): FilterDef {
  const set = new Set<string>();
  for (const v of values) if (v) set.add(v);
  return {
    key,
    label,
    options: [...set].map((value) => ({ value, label: labeler(value) })).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export const tokens = (values: (string | undefined | null)[]) => values.filter(Boolean).join(' ');
