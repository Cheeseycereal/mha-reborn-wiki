import type { APIRoute } from 'astro';
import { getWorld } from '../../../lib/world';
import { characterMarkdown } from '../../../lib/exports';

export async function getStaticPaths() {
  const world = await getWorld();
  return world.entries.characters.map((c) => ({ params: { id: c.id } }));
}
export const GET: APIRoute = async ({ params, site }) => {
  const world = await getWorld();
  return new Response(characterMarkdown(world, world.char(params.id!)!, site), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
