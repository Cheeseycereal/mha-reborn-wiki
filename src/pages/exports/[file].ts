import type { APIRoute } from 'astro';
import { getWorld } from '../../lib/world';
import { EXPORT_FILES } from '../../lib/exports';

export function getStaticPaths() {
  return EXPORT_FILES.map((f) => ({ params: { file: f.file } }));
}

export const GET: APIRoute = async ({ params, site }) => {
  const def = EXPORT_FILES.find((f) => f.file === params.file)!;
  const world = await getWorld();
  return new Response(def.build(world, site), { headers: { 'Content-Type': `${def.mime}; charset=utf-8` } });
};
