// Runs the server on your own computer: the AI app starts it and talks over stdin and stdout.
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { makeServer } from './server.ts';

serveStdio(() => makeServer());
