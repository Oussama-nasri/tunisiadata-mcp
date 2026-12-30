import { createMcpHandler } from '@modelcontextprotocol/server';
import { makeServer } from './server.ts';
import { iftarCalendar } from './site/iftar.ts';
import { addresses, site } from './site/pages.ts';

interface Env {
  LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const maxBodyBytes = 64 * 1024;
const mcp = createMcpHandler(() => makeServer());
const text = (body: string, status: number, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'X-Content-Type-Options': 'nosniff', ...headers } });

export default {
  async fetch(request: Request, env: Env = {}): Promise<Response> {
    const { pathname, origin, searchParams } = new URL(request.url);

    if (pathname === '/mcp') {
      // Web pages on other sites have no reason to call this from a visitor's browser.
      const from = request.headers.get('Origin');
      if (from && from !== origin) return text('Origin not allowed', 403);
      if (request.method !== 'POST') return text('This is an MCP endpoint: use POST', 405, { Allow: 'POST' });

      const visitor = request.headers.get('CF-Connecting-IP') ?? 'local';
      if (env.LIMITER && !(await env.LIMITER.limit({ key: visitor })).success)
        return text('Too many requests', 429, { 'Retry-After': '60' });

      const body = await request.arrayBuffer();
      if (body.byteLength > maxBodyBytes) return text('Request too large', 413);
      return mcp.fetch(new Request(request.url, { method: 'POST', headers: request.headers, body }));
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Not allowed', 405, { Allow: 'GET, HEAD' });
    if (pathname === '/health') return Response.json({ status: 'ok' });
    if (pathname === '/robots.txt') return text(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, 200);
    if (pathname === '/sitemap.xml')
      return text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${addresses.map((path) => `<url><loc>${origin}${path}</loc></url>`).join('')}</urlset>`, 200, { 'Content-Type': 'application/xml' });

    const town = /^\/iftar\/([a-z-]+)\.ics$/.exec(pathname)?.[1];
    const file = town && iftarCalendar(town, searchParams);
    if (file) return text(file, 200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="iftar-${town}.ics"` });

    // Styles, scripts and fonts are files in public/. Cloudflare serves those before this code runs.
    const page = site(pathname, origin);
    if ('redirect' in page) return new Response(null, { status: 308, headers: { Location: page.redirect } });
    return text(page.html, page.status, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
  },
};
