import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { readFileSync } from 'node:fs';
import type { Deps } from '../src/core.ts';
import { makeServer } from '../src/server.ts';

export const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8'));

/** Answers from a list of "part of the URL" → body, and records what was asked. */
export function fakeFetch(answers: Record<string, unknown>, status = 200) {
  const asked: URL[] = [];
  const fetch: Deps['fetch'] = async (url) => {
    asked.push(new URL(url));
    const hit = Object.keys(answers).find((part) => url.includes(part));
    if (!hit) throw new Error(`Unexpected request: ${url}`);
    return Response.json(answers[hit], { status });
  };
  return { fetch, asked };
}

/** Calls a tool the way an AI app does: through a real MCP client. */
export async function connect(deps: Partial<Deps> = {}) {
  const server = makeServer({
    fetch: async (url) => { throw new Error(`Unexpected request: ${url}`); },
    now: () => new Date('2026-12-28T08:00:00Z'), // Monday, 09:00 in Tunisia
    ...deps,
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await Promise.all([server.connect(b), client.connect(a)]);
  return {
    client,
    async call(name: string, args: Record<string, unknown>) {
      const result: any = await client.callTool({ name, arguments: args });
      return { error: result.isError ? (result.content[0].text as string) : undefined, data: result.structuredContent };
    },
  };
}
