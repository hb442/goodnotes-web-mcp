# Running Goodnotes MCP on Linux in Docker

> **Community guide.** Unofficial, based on findings from a single self-hosted deployment (Docker + Traefik on a Linux host). The project itself is developed and live-tested on Windows with Chrome; Linux is untested upstream. Verify against your own environment, and check the project license (personal, noncommercial use).

## 1. Choose a base image with the browser included

Do not download a browser during the image build. `playwright install` pulls Chromium from the Playwright CDN, which can time out on slow or restricted networks. Use the official Playwright image pinned to the same version as the project's `package.json` (`playwright` 1.65.0 for release v0.21.1):

```dockerfile
FROM mcr.microsoft.com/playwright:v1.65.0-noble
```

It ships Chromium and all system dependencies, and matches the pinned version.

## 2. Install real Google Chrome for the Goodnotes session

Playwright's bundled Chromium is a "Chrome for Testing" build. It reports the brand `Chromium` (not `Google Chrome`) in the User-Agent Client Hints (`navigator.userAgentData.brands`, `sec-ch-ua`), and Goodnotes Web rejects it with its "not supported browser" screen. No user-agent spoofing is required: Goodnotes Web works fine on Linux with genuine Chrome. Install `google-chrome-stable` in the image and select it once:

```dockerfile
RUN wget -q -O /tmp/chrome.deb \
      https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
    && apt-get install -y --no-install-recommends /tmp/chrome.deb \
    && rm -f /tmp/chrome.deb
```

```sh
node src/cli.mjs login --browser chrome
```

Each browser brand keeps a separate profile; switching browsers later requires signing in again.

## 3. Known container pitfalls

### 3.1 `/tmp/.X11-unix` must exist for non-root Xvfb

When the container runs as a non-root user, Xvfb cannot create `/tmp/.X11-unix` and dies silently. `x11vnc` then fails with `XOpenDisplay failed`, and noVNC shows no screen. Create it in the image:

```dockerfile
RUN mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix
```

### 3.2 Chromium sandbox vs. Docker's default seccomp profile

The manually spawned login browser dies instantly by signal (`The login browser exited with code null`): Docker's default seccomp profile blocks the user namespaces Chromium's sandbox needs. Either use the [Playwright seccomp profile](https://github.com/microsoft/playwright/blob/main/utils/docker/seccomp_profile.json), or open seccomp for this container and drop `no-new-privileges` (both interfere with the sandbox):

```yaml
security_opt:
  - seccomp=unconfined
```

### 3.3 Profile SingletonLock (exit code 21)

`The login browser exited with code 21` means the profile directory is still in use, typically by an orphaned window from a previous attempt. Close leftover windows, then remove the lock files before retrying:

```sh
rm -f /data/browser-profile-chrome/Singleton*
```

## 4. Known limitation: the raw login window may run no page JavaScript

Observed in one deployment, root cause not identified: the manually spawned login browser (a plain Chrome process, no Playwright defaults) rendered Goodnotes' static "not supported browser" fallback. DevTools showed an empty `<div id="root">` and the `<noscript>` fallback — the app bundle never executed. Every Playwright-launched session on the same profile and display worked normally.

**Workaround:** sign in through a Playwright-launched window on the same profile (see the compose example below, `/app/login-headful.mjs`). Persist the browser choice first — `cli.mjs login --browser chrome` saves the selection *before* spawning the window, so it survives a failed window — then verify:

```sh
node src/cli.mjs doctor   # expect "signedIn": true
```

This deserves upstream investigation; it may be specific to headful Chromium under Xvfb without Playwright's default arguments.

## 5. Serving the stdio server over HTTP

Remote or cloud MCP clients cannot launch a local stdio process (see [SETUP.md](SETUP.md)), which also warns never to expose stdio through an unauthenticated bridge. A working pattern:

- Wrap the server with a stdio to Streamable HTTP bridge, e.g. `supergateway` (`--outputTransport streamableHttp`, endpoint `/mcp`, `--healthEndpoint`).
- Put it behind your reverse proxy **with authentication** (basic auth at the proxy is enough; clients that detect Basic Auth send the base64 of `user:password` as the token).
- Protocol notes: POST only — a plain `GET /mcp` answers `Method not allowed`, which is normal; clients must send `Accept: application/json, text/event-stream`, or the bridge rejects the request.

> [!WARNING]
> The bridge itself has no login. Every container on the same Docker network can reach port 8000 directly and use your Goodnotes session without passing the reverse proxy's authentication. Give this container a dedicated network that only the reverse proxy joins, as in the example below, and never publish ports 8000 or 6080 on the host.

Verify end to end through your proxy:

```sh
curl -i -X POST https://goodnotes-mcp.example.com/mcp \
  -H "Authorization: Basic $(printf '%s' 'USER:PASS' | base64)" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0"}}}'
```

## 6. Complete example (Docker Compose + Traefik)

Labels and middleware names below are placeholders; adapt them to your proxy. The build uses Compose `dockerfile_inline` (requires Docker Compose 2.17 or later).

Before the first start:

- Create the dedicated network with `docker network create goodnotes-mcp` and attach only your reverse proxy to it.
- Set `APPDATA_DIR` and `VNC_PASSWORD` in an `.env` file next to the Compose file. The noVNC screen shows a signed-in Goodnotes browser, so the container does not start without a password. VNC uses only the first eight characters; keep the proxy authentication in front of it as well.

```yaml
services:
  goodnotes-web-mcp:
    build:
      context: https://github.com/hb442/goodnotes-web-mcp.git#v0.21.1
      dockerfile_inline: |
        FROM mcr.microsoft.com/playwright:v1.65.0-noble
        RUN apt-get update && apt-get install -y --no-install-recommends \
              xvfb x11vnc novnc websockify curl wget ca-certificates \
            && wget -q -O /tmp/chrome.deb \
                 https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
            && apt-get install -y --no-install-recommends /tmp/chrome.deb \
            && rm -f /tmp/chrome.deb \
            && mkdir -p /tmp/.X11-unix \
            && chmod 1777 /tmp/.X11-unix \
            && rm -rf /var/lib/apt/lists/*
        WORKDIR /app
        COPY . .
        RUN npm ci --ignore-scripts \
            && npm install --no-save supergateway@4.5.0 \
            && npm cache clean --force
        # Playwright-based sign-in window (workaround for section 4).
        RUN printf '%s\n' \
              'import { createRequire } from "node:module";' \
              'const require = createRequire("/app/");' \
              'const { chromium } = require("playwright");' \
              'const ctx = await chromium.launchPersistentContext("/data/browser-profile-chrome", {' \
              '  channel: "chrome",' \
              '  headless: false,' \
              '  viewport: { width: 1600, height: 1000 },' \
              '});' \
              'const page = ctx.pages()[0] || (await ctx.newPage());' \
              'await page.goto("https://web.goodnotes.com/login");' \
              'console.log("Sign in in the window, then close it.");' \
              'await new Promise((resolve) => ctx.once("close", resolve));' \
              > /app/login-headful.mjs
        RUN mkdir -p /data \
            && printf '%s\n' \
              '#!/bin/sh' \
              'set -e' \
              'rm -f /tmp/.X99-lock' \
              'Xvfb :99 -screen 0 1600x1000x24 -nolisten tcp &' \
              'timeout 10 sh -c "while [ ! -S /tmp/.X11-unix/X99 ]; do sleep 0.2; done" || { echo "Xvfb did not start" >&2; exit 1; }' \
              'x11vnc -storepasswd "$$VNC_PASSWORD" /tmp/.vncpass >/dev/null 2>&1 || { echo "VNC_PASSWORD is not usable" >&2; exit 1; }' \
              'x11vnc -display :99 -forever -shared -rfbauth /tmp/.vncpass -quiet &' \
              'websockify --web=/usr/share/novnc 6080 localhost:5900 &' \
              'exec npx supergateway --stdio "node /app/src/server.mjs" --outputTransport streamableHttp --port 8000 --healthEndpoint /health' \
              > /entrypoint.sh \
            && chmod +x /entrypoint.sh
        ENV DISPLAY=:99 \
            GOODNOTES_MCP_HOME=/data \
            HOME=/data
        EXPOSE 8000 6080
        ENTRYPOINT ["/entrypoint.sh"]
    container_name: goodnotes-web-mcp
    restart: unless-stopped
    init: true
    security_opt:
      - seccomp=unconfined
    shm_size: "1gb"
    user: "1000:1000"
    environment:
      VNC_PASSWORD: ${VNC_PASSWORD:?Set VNC_PASSWORD in .env}
    volumes:
      - ${APPDATA_DIR}/goodnotes-web-mcp:/data
    networks:
      - goodnotes-mcp
    healthcheck:
      test: ["CMD", "curl", "-fsS", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s
    labels:
      - "traefik.enable=true"
      - "traefik.docker.network=goodnotes-mcp"
      # Public, authenticated MCP endpoint
      - "traefik.http.routers.goodnotes-mcp-rtr.entrypoints=https"
      - "traefik.http.routers.goodnotes-mcp-rtr.rule=Host(`goodnotes-mcp.example.com`)"
      - "traefik.http.routers.goodnotes-mcp-rtr.middlewares=YOUR-AUTH-CHAIN@file"
      - "traefik.http.routers.goodnotes-mcp-rtr.service=goodnotes-mcp-svc"
      - "traefik.http.services.goodnotes-mcp-svc.loadbalancer.server.port=8000"
      # Internal-only noVNC screen for sign-in (keep off the public internet)
      - "traefik.http.routers.goodnotes-novnc-rtr.entrypoints=https"
      - "traefik.http.routers.goodnotes-novnc-rtr.rule=Host(`goodnotes-vnc.example.com`)"
      - "traefik.http.routers.goodnotes-novnc-rtr.middlewares=YOUR-AUTH-CHAIN@file"
      - "traefik.http.routers.goodnotes-novnc-rtr.service=goodnotes-novnc-svc"
      - "traefik.http.services.goodnotes-novnc-svc.loadbalancer.server.port=6080"

networks:
  # Dedicated network: only this container and your reverse proxy.
  goodnotes-mcp:
    external: true
```

## 7. First-run checklist

1. `docker compose build && docker compose up -d`
2. Open `https://goodnotes-vnc.example.com/vnc.html` (internal) and enter your VNC password.
3. `docker exec goodnotes-web-mcp node src/cli.mjs login --browser chrome` (saves the browser choice; the spawned window may hit section 4 — that is fine, the choice is already saved).
4. `docker exec -it goodnotes-web-mcp node /app/login-headful.mjs`, sign in via the noVNC screen, close the window.
5. `docker exec goodnotes-web-mcp node src/cli.mjs doctor` → `"signedIn": true`
6. Authorize a duplicated test document with `cli.mjs allow`, restart the container, then connect your MCP client to `https://…/mcp`.
