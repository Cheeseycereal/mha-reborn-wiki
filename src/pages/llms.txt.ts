import type { APIRoute } from 'astro';
import { getWorld } from '../lib/world';
import { llmsTxt } from '../lib/exports';

export const GET: APIRoute = async ({ site }) => new Response(llmsTxt(await getWorld(), site), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
