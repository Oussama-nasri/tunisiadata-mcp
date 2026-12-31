import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import worker from '../../src/index.ts';

const post = (body: unknown, headers: Record<string, string> = {}, env = {}) =>
  worker.fetch(
    new Request('https://example.test/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env,
  );
const list = { jsonrpc: '2.0', id: 1, method: 'tools/list' };

// The 2026-07-28 protocol dropped the opening handshake; most apps still speak the 2025 one.
// This one goes through the real entry point, which reads the real clock.
beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T08:00:00Z') }));
afterAll(() => void vi.useRealTimers());

test.each(['2026-07-28', '2025-11-25'])('serves a real client speaking %s', async (version) => {
  const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode: version > '2026' ? 'auto' : 'legacy' } });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://example.test/mcp'), {
      fetch: (url, init) => worker.fetch(new Request(url, init)),
    }),
  );
  expect(client.getNegotiatedProtocolVersion()).toBe(version);
  expect((await client.listTools()).tools).toHaveLength(37);
  const result: any = await client.callTool({ name: 'tunisia_trains', arguments: { from: 'Tunis', to: 'Sfax', date: '2026-12-30' } });
  expect(result.structuredContent.trains[0].departs).toBe('07:25');
  await client.close();
});

test('turns away other websites, floods and oversized bodies', async () => {
  expect((await post(list, { Origin: 'https://evil.test' })).status).toBe(403);
  expect((await post(list, {}, { LIMITER: { limit: async () => ({ success: false }) } })).status).toBe(429);
  expect((await post('x'.repeat(70_000))).status).toBe(413);
  expect((await worker.fetch(new Request('https://example.test/mcp'))).status).toBe(405);
});
