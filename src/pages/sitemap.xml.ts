import type { APIRoute } from 'astro';
import { getWorld } from '../lib/world';
import { sitemapXml } from '../lib/exports';

export const GET: APIRoute = async ({ site }) => new Response(sitemapXml(await getWorld(), site), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
