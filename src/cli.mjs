#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import {
  loadConfig,
  authorizeDocument,
  revokeDocument,
  dataDirectory,
  HOME_URL,
} from './config.mjs';
import { login, openSession } from './session.mjs';
import { authorizeFolder, revokeFolder } from './folders.mjs';

const [command, ...args] = process.argv.slice(2);
try {
  const config = await loadConfig();
  if (command === 'config') {
    // Absolute paths work in every client without a PATH lookup or a Windows .cmd wrapper.
    console.log(
      JSON.stringify(
        {
          mcpServers: {
            'goodnotes-web': {
              command: process.execPath,
              args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
              env: { GOODNOTES_MCP_MODE: 'compact' },
            },
          },
        },
        null,
        2,
      ),
    );
  } else if (command === 'allow-folder') {
    console.log(
      JSON.stringify(
        await authorizeFolder(config.directory, JSON.parse(args[0]), args.slice(1).join(' ')),
        null,
        2,
      ),
    );
  } else if (command === 'revoke-folder') {
    console.log(JSON.stringify(await revokeFolder(config.directory, JSON.parse(args[0])), null, 2));
  } else if (command === 'login') {
    if (args.length && (args[0] !== '--browser' || args.length !== 2))
      throw new Error('Usage: goodnotes-web-mcp login --browser chrome|msedge|chromium');
    await login(config, { browser: args[1] || 'chrome' });
  } else if (command === 'allow') {
    const [url, ...title] = args;
    console.log(
      JSON.stringify(await authorizeDocument(config.directory, url, title.join(' ')), null, 2),
    );
  } else if (command === 'revoke') {
    console.log(JSON.stringify(await revokeDocument(config.directory, args[0]), null, 2));
  } else if (command === 'doctor') {
    const session = await openSession(config);
    try {
      await session.page.goto(HOME_URL, { waitUntil: 'domcontentloaded' });
      await session.page
        .locator('#homeSidebarDocumentsOptionId')
        .waitFor({ state: 'visible', timeout: 30000 });
      console.log(
        JSON.stringify(
          {
            ok: true,
            signedIn: true,
            browser: config.browser,
            allowedDocuments: config.documents.length,
            dataDirectory: dataDirectory(),
          },
          null,
          2,
        ),
      );
    } finally {
      await session.close();
    }
  } else {
    console.log(
      [
        'Usage: goodnotes-web-mcp <command>',
        '',
        '  login [--browser chrome|msedge]        Sign in to Goodnotes in a separate browser window',
        '  doctor                                 Check the sign-in',
        '  config                                 Print the entry for your MCP client',
        '  allow <document-URL> "Exact title"     Allow edits to one existing document',
        '  revoke <document-URL>                  Remove that permission',
        '  allow-folder <JSON-itemPath> "Title"   Allow changes to one folder',
        '  revoke-folder <JSON-itemPath>          Remove that permission',
        '',
        'In a source checkout, use "node src/cli.mjs <command>" instead.',
      ].join('\n'),
    );
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
