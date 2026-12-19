import type { World } from './world';

/**
 * Returns the spoiler "ordinal" for a record, or undefined when it is not spoiler-sensitive.
 *   ordinal >= 0 : hidden until the reader has reached that episode (season*100000 + episode)
 *   -1           : spoiler-sensitive without a specific episode (hidden whenever the filter is on)
 */
export function spoilerOrd(world: World, data: { spoilerFrom?: string; visibility?: string } | undefined): number | undefined {
  if (!data) return undefined;
  if (data.spoilerFrom) {
    const ord = world.epOrdinal(data.spoilerFrom);
    return ord >= 0 ? ord : -1;
  }
  if (data.visibility === 'spoiler') return -1;
  return undefined;
}
