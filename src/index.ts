import { createMcpHandler } from '@modelcontextprotocol/server';
import { landingPage } from './landing.ts';
import { makeServer } from './server.ts';

interface Env {
  LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const maxBodyBytes = 64 * 1024;
const mcp = createMcpHandler(() => makeServer());
const text = (body: string, status: number, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'X-Content-Type-Options': 'nosniff', ...headers } });

export default {
  async fetch(request: Request, env: Env = {}): Promise<Response> {
    const { pathname, origin } = new URL(request.url);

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
    if (pathname === '/')
      return new Response(landingPage(`${origin}/mcp`), {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
          'X-Content-Type-Options': 'nosniff',
        },
      });
    return text('Not found', 404);
  },
};
