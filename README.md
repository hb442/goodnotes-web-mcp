# Goodnotes MCP Server for Claude, Codex and other AI assistants

**Let your AI assistant search, read and edit the notes you already have in Goodnotes.**

## Install with one prompt

> [!TIP]
> **Copy this prompt, paste it into Claude Code or Codex, and let it do the setup.** You only sign in to Goodnotes yourself.
>
> ```text
> Install the Goodnotes MCP server from https://github.com/hb442/goodnotes-web-mcp
> on this computer and connect it to the app I am using.
>
> If you can run commands here, do the steps yourself and stop only where I have
> to act. If you cannot, guide me through them one at a time.
>
> 1. Check that Node.js 22.13 or newer and Google Chrome or Microsoft Edge are
>    installed. Ask me before installing anything that is missing.
> 2. Run:
>    npm install -g --ignore-scripts https://github.com/hb442/goodnotes-web-mcp/tarball/main
> 3. Run: goodnotes-web-mcp login
>    (add --browser msedge if I only have Edge)
>    It opens a separate browser window and waits until that window is closed, so
>    allow several minutes. I sign in to Goodnotes there myself and then close the
>    window. Never ask me for my password.
> 4. Run: goodnotes-web-mcp doctor
>    It should report "signedIn": true.
> 5. Run: goodnotes-web-mcp config
>    Add the printed "goodnotes-web" entry to the MCP settings of this app and
>    keep my other servers.
> 6. Tell me to restart the app. After that, list my Goodnotes documents as a
>    test. Do not edit anything yet.
> ```
>
> Use the copy button in the top right corner of the box. You need an app that can launch local MCP servers; a chatbot that only runs in the browser cannot use the finished connection. Prefer to do it yourself? [Install by hand](#install-by-hand).

<p align="center">
  <img src="docs/assets/hero.svg" alt="Goodnotes Web MCP — connect your notes to your AI assistant. Read, organize and build learning boards." width="1000">
</p>

<p align="center">
  <a href="#install-with-one-prompt"><strong>Install</strong></a> ·
  <a href="docs/DE.md">Deutsch</a> ·
  <a href="https://github.com/hb442/goodnotes-web-mcp/releases">Releases</a> ·
  <a href="docs/TOOLS.md">Action reference</a> ·
  <a href="https://github.com/hb442/goodnotes-web-mcp/issues">Report an issue</a>
</p>

## What it does

Find a passage, organize your notebooks, revise a card, or turn a lecture into a learning board with source images and practice questions.

Goodnotes' own ChatGPT and Claude integration [creates new documents only](https://support.goodnotes.com/hc/en-us/articles/15790373823887) and cannot edit or analyze documents already in your library. This MCP server works with your existing library, through a separate local browser session on Goodnotes Web.

- **Work with your notes:** read, search, organize and build editable learning materials.
- **Keep edits deliberate:** explicit document permissions, saved operation receipts and reload checks.
- **Start with a copy:** try a duplicated board and inspect the result before using originals.

Experimental **v0.21.1**, with 107 actions. Developed and live-tested on Windows with Chrome.

**Unofficial community project.** Not affiliated with Goodnotes. Licensed for **personal, noncommercial use**; [read the terms](LICENSE). The server uses its own browser profile and does not capture or control your desktop.

## From a lecture to a learning board

<p align="center">
  <img src="docs/assets/study-workflow.svg" alt="Illustrative workflow: copy a source lecture, prepare a layout, then build a board with a summary, source figure, practice question and answer. Source-page references stay with the material." width="1000">
</p>

*Illustrative layout with fictional material, not a Goodnotes screenshot. Real workflows can use crops from your original lecture slides.*

1. **Copy the source.** Work from a separate lecture copy and read its exported pages.
2. **Plan the material.** Your assistant supplies the summary, questions and page references. The MCP measures the layout and prepares a preview.
3. **Build and check.** Create native text cards and images, save progress, and verify each completed step. Larger lessons can become linked boards with an overview.

[Create a learning board →](docs/STUDY-BOARDS.md) · [Revise selected cards →](docs/STUDY-REVISIONS.md) · [Build a linked collection →](docs/STUDY-COLLECTIONS.md)

## What you can ask your assistant

| Your task | Example request |
| --- | --- |
| **Study a lecture** | “Use a copy of this lecture to make a learning board with original figures, page references, a summary and five practice questions.” |
| **Improve an existing board** | “On a copy of this managed board, shorten the summary card and add two questions. Keep my other notes.” |
| **Find something again** | “Search my indexed notes for opportunity cost and show the matching page excerpts.” |
| **Organize your library** | “List the notebooks in this folder and propose clearer names before changing them.” |
| **Prepare revision material** | “From these pages, prepare a concise study summary and an Anki-compatible TSV file.” |

These are requests for your MCP assistant, not built-in one-click commands. The assistant reads the source and authors the learning content; the server handles the supported Goodnotes operations.

**Also supported:** PDF import/export, local English/German OCR, native handwriting recognition, text formatting, image cropping, page organization, guarded copying/moving, and resumable batches. [See all capabilities](docs/CAPABILITIES.md) or browse the [action reference](docs/TOOLS.md).

## Install by hand

You need **Node.js 22.13+**, **Google Chrome or Microsoft Edge**, a Goodnotes account that can access its documents on the Web, and an MCP client that can launch local programs. macOS and Linux have not been tested live; for Linux there is a [community guide for Docker](docs/DOCKER.md).

### 1. Install and sign in

```sh
npm install -g --ignore-scripts https://github.com/hb442/goodnotes-web-mcp/tarball/main
goodnotes-web-mcp login
goodnotes-web-mcp doctor
```

`login` opens a separate Chrome window. Sign in yourself, then **close every window belonging to that separate profile**. The sign-in window runs without automation, and your normal browser profile is not imported. `doctor` checks the result.

Using Edge? Run `goodnotes-web-mcp login --browser msedge`. To update later, run the install command again. [Full setup, source checkout and troubleshooting](docs/SETUP.md).

### 2. Connect your assistant

```sh
goodnotes-web-mcp config
```

This prints a ready-made entry with the correct paths for your computer. Add it to your client's MCP settings and restart the client:

```json
{
  "mcpServers": {
    "goodnotes-web": {
      "command": "/path/to/node",
      "args": ["/path/to/goodnotes-web-mcp/src/server.mjs"],
      "env": { "GOODNOTES_MCP_MODE": "compact" }
    }
  }
}
```

The entry enables **compact mode**: three entry tools discover the same 107 actions as needed. Remove `env` to expose every individual tool. [Compact mode](docs/COMPACT.md) · [Codex configuration](examples/codex-compact.toml).

A cloud-only MCP client cannot launch this local server directly. Goodnotes and your AI client have their own account and usage requirements; the server does not require a separate paid AI API key.

### 3. Try a copied board

Duplicate a non-critical board in Goodnotes, give the copy a clear title, and authorize that exact URL and title:

```sh
goodnotes-web-mcp allow "https://web.goodnotes.com/s/YOUR_DOCUMENT_ID" "MCP Test Board"
```

Restart the MCP connection after changing CLI permissions. Existing documents are not writable by default; documents explicitly created or duplicated through the MCP are authorized automatically.

> “Open my authorized test copy, read a text card, and show me its current content. After I choose the edit, update that card and verify the saved result.”

[First edit and recovery guide →](docs/SETUP.md#a-typical-edit)

## What to know before using it

- **It follows the Goodnotes Web UI.** There is no supported Goodnotes editing API behind this project. UI changes can break operations, and most controls currently expect English labels.
- **Verification has a defined scope.** Reload checks confirm the observed Web result. They do not prove delivery to an iPad or prevent simultaneous edits by someone else. Uncertain writes stop for review instead of being replayed.
- **Some features are outside its scope.** Sharing, comments, audio, permanent deletion, lossless `.goodnotes` decoding and full discovery of an infinite board are not exposed. OCR and handwriting recognition are approximate.
- **Local does not mean invisible to your AI client.** Browser credentials, exports and checkpoints are stored locally. Requested tool results go to your MCP client and its model provider. Explicit imports upload the selected file to Goodnotes. [Data and permissions](docs/SETUP.md#local-data) · [Security](SECURITY.md).

The [validation record](docs/VALIDATION.md) separates automated tests, live checks and measured timings. Runtime depends on the document and Goodnotes loading; a complete board has no fixed seven-minute guarantee. [Read all limitations](docs/LIMITATIONS.md).

## Find your way around

| Start here | Go deeper |
| --- | --- |
| [Deutsche Anleitung](docs/DE.md) | [All actions](docs/TOOLS.md) |
| [Setup and first edit](docs/SETUP.md) | [Automation and recovery](docs/AUTOMATION.md) |
| [Learning boards](docs/STUDY-BOARDS.md) | [Revisions](docs/STUDY-REVISIONS.md) · [Collections](docs/STUDY-COLLECTIONS.md) |
| [Releases and downloads](https://github.com/hb442/goodnotes-web-mcp/releases) | [Validation](docs/VALIDATION.md) · [Limitations](docs/LIMITATIONS.md) |
| [Report a reproducible issue](https://github.com/hb442/goodnotes-web-mcp/issues) | [Development guide](docs/DEVELOPMENT.md) |

<details>
<summary><strong>Developing locally</strong></summary>

```sh
npm run check
npm test
npm run test:integration
npm run package:release
```

Browser tests use a synthetic local fixture. Packaging uses an explicit source allowlist and excludes profiles, credentials and private documents. Creating a package does not upload it. Follow the [development and release guide](docs/DEVELOPMENT.md) for live checks and publishing.

</details>

## License

Current distributions use the **[Personal Noncommercial License](LICENSE)**: private use by individuals, including their own studies, with modifications and free sharing under the same terms. Professional, commercial or institutional use requires separate permission. This is source-available software with use restrictions, not an OSI-approved open-source license.

The historical v0.21.0 release was published under MIT; those existing permissions remain unaffected. Third-party components keep their own licenses. [Examples and release history](docs/LICENSING.md).

---

<p align="center"><sub>Goodnotes Web MCP is an independent community project. Goodnotes is a trademark of its respective owner.</sub></p>
