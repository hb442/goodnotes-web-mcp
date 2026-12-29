import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const run = promisify(execFile);
const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

test('config prints a client entry that starts the server from any directory', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'goodnotes-cli-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const env = { ...process.env, GOODNOTES_MCP_HOME: path.join(directory, 'data') };
  const { stdout } = await run(process.execPath, [cli, 'config'], { cwd: directory, env });
  const entry = JSON.parse(stdout).mcpServers['goodnotes-web'];
  assert.ok(path.isAbsolute(entry.command) && path.isAbsolute(entry.args[0]));

  const client = new Client({ name: 'cli-test', version: '1' });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({ ...entry, cwd: directory, env: { ...env, ...entry.env } }),
  );
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'goodnotes_help',
    'goodnotes_read',
    'goodnotes_write',
  ]);
});
