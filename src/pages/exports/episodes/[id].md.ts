import type { APIRoute } from 'astro';
import { getWorld } from '../../../lib/world';
import { episodeMarkdown } from '../../../lib/exports';

export async function getStaticPaths() {
  const world = await getWorld();
  return world.entries.episodes.map((e) => ({ params: { id: e.id } }));
}
export const GET: APIRoute = async ({ params, site }) => {
  const world = await getWorld();
  return new Response(episodeMarkdown(world, world.get('episodes', params.id!)!, site), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
