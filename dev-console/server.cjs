#!/usr/bin/env node
'use strict';

/**
 * Caddie dev console — local control panel with a fixed allow-list of commands.
 *
 *   npm run console
 *   → http://127.0.0.1:4590/   (or the next free port; override with CONSOLE_PORT)
 */

const http = require('http');
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.CONSOLE_PORT || 4590);
const HOST = '127.0.0.1';
const DATA_DIR = path.join(os.homedir(), 'Library', 'Application Support', 'my-vacation-assistant');
const SHOTS_DIR = path.join(os.tmpdir(), 'wayfinder-shots');
const LIVE_DIR = path.join(os.tmpdir(), 'wayfinder-live');
const ELECTRON_MARK = path.join(ROOT, 'node_modules', 'electron', 'dist');

const NODE_BIN = path.dirname(process.execPath);
const COMMAND_ENV = { WF_ROOT: ROOT, WF_DATA: DATA_DIR, WF_ELECTRON: ELECTRON_MARK };
const SPAWN_ENV = {
  ...process.env,
  ...COMMAND_ENV,
  PATH: [NODE_BIN, process.env.PATH].filter(Boolean).join(path.delimiter),
};

const sh = (script) => ['bash', '-c', script];

const COMMANDS = [
  // ---------- App ----------
  {
    id: 'dev',
    group: 'App',
    title: 'Start Caddie (dev)',
    badge: 'interactive',
    desc: 'Launches the Electron app with hot reload. Renderer dev server on :5173. Keep it running in a Terminal.',
    display: 'npm run dev',
    cmd: ['npm', 'run', 'dev'],
  },
  {
    id: 'preview',
    group: 'App',
    title: 'Run production build',
    badge: 'interactive',
    desc: 'Builds main, preload and renderer, then launches the app from out/ exactly as it will ship.',
    display: 'npm run start',
    cmd: ['npm', 'run', 'start'],
  },
  {
    id: 'stop',
    group: 'App',
    title: 'Quit Caddie',
    badge: 'task',
    desc: 'Stops every Electron process started from this project (dev, preview or test runs).',
    display: 'pkill -f "$WF_ELECTRON"',
    cmd: sh('if pkill -f "$WF_ELECTRON"; then echo "Stopped Caddie."; else echo "Caddie was not running."; fi'),
  },

  // ---------- Check ----------
  {
    id: 'typecheck',
    group: 'Check',
    title: 'Typecheck',
    badge: 'task',
    desc: 'TypeScript for main, preload, shared and renderer.',
    display: 'npm run typecheck',
    cmd: ['npm', 'run', 'typecheck'],
  },
  {
    id: 'smoke',
    group: 'Check',
    title: 'End-to-end smoke test',
    badge: 'task',
    desc: 'Builds, then drives the real app against a mock LLM and a local test site: assistant tools, research browser, itinerary, map, PDF. Screenshots go to the temp folder.',
    display: `npm run smoke -- ${SHOTS_DIR}`,
    cmd: ['npm', 'run', 'smoke', '--', SHOTS_DIR],
  },
  {
    id: 'open-shots',
    group: 'Check',
    title: 'Open smoke screenshots',
    badge: 'task',
    desc: 'Screenshots and the exported PDF from the last smoke run.',
    display: `open ${SHOTS_DIR}`,
    cmd: sh(`mkdir -p '${SHOTS_DIR}' && open '${SHOTS_DIR}' && echo "Opened ${SHOTS_DIR}"`),
  },
  {
    id: 'live-check',
    group: 'Check',
    title: 'Live check (real model + web)',
    badge: 'needs key',
    desc: 'Connects to the local Anthropic proxy, picks Sonnet, plans a multi-stop trip, then attaches a booking PDF and a ticket screenshot and checks they are parsed. Start the console with WAYFINDER_TEST_KEY set. Run it alone: it drives a real window.',
    display: `WAYFINDER_TEST_KEY=… node scripts/live-check.mjs ${LIVE_DIR}`,
    cmd: sh(
      `if [ -z "$WAYFINDER_TEST_KEY" ]; then echo "WAYFINDER_TEST_KEY is not set. Restart with: WAYFINDER_TEST_KEY=<key> npm run console"; exit 1; fi; npx electron-vite build && node scripts/live-check.mjs '${LIVE_DIR}'`
    ),
  },

  // ---------- Ship ----------
  {
    id: 'install-mac',
    group: 'Ship',
    title: 'Install to Applications',
    badge: 'task',
    desc: 'Builds Caddie.app, re-signs it and replaces /Applications/Caddie.app. Quit the installed app first. Takes a minute or two.',
    display: 'npm run install:mac',
    cmd: ['npm', 'run', 'install:mac'],
  },
  {
    id: 'package',
    group: 'Ship',
    title: 'Build Caddie.app',
    badge: 'task',
    desc: 'Packages release/mac-arm64/Caddie.app without installing it.',
    display: 'npm run package',
    cmd: ['npm', 'run', 'package'],
  },
  {
    id: 'open-app',
    group: 'Ship',
    title: 'Open installed app',
    badge: 'task',
    desc: 'Launches /Applications/Caddie.app like Finder would.',
    display: 'open -a /Applications/Caddie.app',
    cmd: sh('[ -d /Applications/Caddie.app ] && open -a /Applications/Caddie.app && echo "Opened Caddie." || echo "Not installed yet. Run Install to Applications first."'),
  },
  {
    id: 'quit-installed',
    group: 'Ship',
    title: 'Quit installed app',
    badge: 'task',
    desc: 'Closes the app in /Applications, so it can be updated.',
    display: 'osascript -e \'tell application "Caddie" to quit\'',
    cmd: sh('if pgrep -f "/Applications/Caddie.app/Contents/MacOS" >/dev/null; then osascript -e \'tell application "Caddie" to quit\' && echo "Quit Caddie."; else echo "Installed Caddie is not running."; fi'),
  },

  // ---------- AI endpoints ----------
  {
    id: 'proxy-health',
    group: 'AI endpoints',
    title: 'Local proxy health',
    badge: 'task',
    desc: 'Pings the local AI proxy on :6655 (Anthropic at /anthropic, OpenAI at /openai/v1).',
    display: 'curl -s http://localhost:6655/',
    cmd: sh('curl -s -m 5 http://localhost:6655/ || echo "Proxy is not reachable on :6655"'),
  },
  {
    id: 'ollama-models',
    group: 'AI endpoints',
    title: 'Ollama models',
    badge: 'task',
    desc: 'Lists models served by a local Ollama on :11434.',
    display: 'curl -s http://localhost:11434/v1/models',
    cmd: sh('curl -s -m 5 http://localhost:11434/v1/models || echo "Ollama is not running on :11434"'),
  },
  {
    id: 'lmstudio-models',
    group: 'AI endpoints',
    title: 'LM Studio models',
    badge: 'task',
    desc: 'Lists models served by LM Studio on :1234.',
    display: 'curl -s http://localhost:1234/v1/models',
    cmd: sh('curl -s -m 5 http://localhost:1234/v1/models || echo "LM Studio is not running on :1234"'),
  },

  // ---------- Setup ----------
  {
    id: 'install',
    group: 'Setup',
    title: 'Install dependencies',
    badge: 'task',
    desc: 'npm install, then rebuilds better-sqlite3 for Electron (postinstall).',
    display: 'npm install',
    cmd: ['npm', 'install'],
  },
  {
    id: 'electron-binary',
    group: 'Setup',
    title: 'Download Electron binary',
    badge: 'task',
    desc: 'Fixes "Electron uninstall" when npm skipped Electron\'s download step.',
    display: 'node node_modules/electron/install.js',
    cmd: ['node', 'node_modules/electron/install.js'],
  },
  {
    id: 'rebuild-sqlite',
    group: 'Setup',
    title: 'Rebuild SQLite for Electron',
    badge: 'task',
    desc: 'Fixes NODE_MODULE_VERSION errors after upgrading Electron or Node.',
    display: 'npx electron-rebuild -f -w better-sqlite3',
    cmd: ['npx', 'electron-rebuild', '-f', '-w', 'better-sqlite3'],
  },
  {
    id: 'build',
    group: 'Setup',
    title: 'Build',
    badge: 'task',
    desc: 'Production bundle into out/ without launching.',
    display: 'npm run build',
    cmd: ['npm', 'run', 'build'],
  },

  // ---------- Data ----------
  {
    id: 'open-data',
    group: 'Data',
    title: 'Open data folder',
    badge: 'task',
    desc: 'Where trips (wayfinder.db) and the research browser profile live.',
    display: 'open "$WF_DATA"',
    cmd: sh('mkdir -p "$WF_DATA" && open "$WF_DATA" && echo "Opened $WF_DATA" && ls -lh "$WF_DATA"'),
  },
  {
    id: 'backup',
    group: 'Data',
    title: 'Back up trips',
    badge: 'task',
    desc: 'Consistent SQLite backup of all trips, options and chats into ~/Documents/Caddie Backups. Safe while the app runs.',
    display: 'sqlite3 wayfinder.db ".backup …"',
    cmd: sh(
      'set -e; [ -f "$WF_DATA/wayfinder.db" ] || { echo "No database yet at $WF_DATA"; exit 1; }; ' +
        'dest="$HOME/Documents/Caddie Backups"; mkdir -p "$dest"; file="$dest/wayfinder-$(date +%Y%m%d-%H%M%S).db"; ' +
        'sqlite3 "$WF_DATA/wayfinder.db" ".backup \'$file\'"; echo "Backed up to $file"; ls -lh "$dest" | tail -5'
    ),
  },
  {
    id: 'reset-data',
    group: 'Data',
    title: 'Start fresh (keeps a backup)',
    badge: 'task',
    danger: true,
    desc: 'Moves wayfinder.db aside as .bak-<timestamp> so the app starts empty. Quit Caddie first. Settings and API key are in the same DB.',
    display: 'mv wayfinder.db wayfinder.db.bak-<ts>',
    cmd: sh(
      'if pgrep -f "$WF_ELECTRON" >/dev/null; then echo "Caddie is running — quit it first."; exit 1; fi; ' +
        'ts=$(date +%Y%m%d-%H%M%S); moved=0; for f in wayfinder.db wayfinder.db-wal wayfinder.db-shm; do ' +
        'if [ -f "$WF_DATA/$f" ]; then mv "$WF_DATA/$f" "$WF_DATA/$f.bak-$ts"; echo "Moved $f -> $f.bak-$ts"; moved=1; fi; done; ' +
        '[ $moved = 1 ] || echo "Nothing to reset."'
    ),
  },
  {
    id: 'clear-browser',
    group: 'Data',
    title: 'Sign out of research browser',
    badge: 'task',
    danger: true,
    desc: 'Deletes the research browser profile (cookies, logins, cache). Trips are untouched. Quit Caddie first.',
    display: 'rm -rf "$WF_DATA/Partitions/research"',
    cmd: sh(
      'if pgrep -f "$WF_ELECTRON" >/dev/null; then echo "Caddie is running — quit it first."; exit 1; fi; ' +
        'if [ -d "$WF_DATA/Partitions/research" ]; then rm -rf "$WF_DATA/Partitions/research"; echo "Research browser profile cleared."; else echo "No research profile found."; fi'
    ),
  },
];

const COMMAND_MAP = new Map(COMMANDS.map((command) => [command.id, command]));

function listening(port) {
  try {
    return execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' }).trim().length > 0;
  } catch {
    return false;
  }
}

function appRunning() {
  try {
    return execFileSync('pgrep', ['-f', ELECTRON_MARK], { encoding: 'utf8' }).trim().length > 0;
  } catch {
    return false;
  }
}

function dbSize() {
  try {
    return fs.statSync(path.join(DATA_DIR, 'wayfinder.db')).size;
  } catch {
    return null;
  }
}

function status() {
  return {
    app: appRunning(),
    devServer: listening(5173),
    proxy: listening(6655),
    ollama: listening(11434),
    lmstudio: listening(1234),
    dbSize: dbSize(),
    testKey: !!process.env.WAYFINDER_TEST_KEY,
  };
}

function shellQuote(value) {
  if (/^[A-Za-z0-9_\-./:=]+$/.test(value)) return value;
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function openInTerminal(command) {
  const envPrefix = Object.entries(COMMAND_ENV)
    .map(([k, v]) => `${k}=${shellQuote(v)}`)
    .join(' ');
  const full = `cd ${shellQuote(ROOT)} && ${envPrefix} ${command.cmd.map(shellQuote).join(' ')}`;
  if (process.platform === 'darwin') {
    const escaped = full.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const osa = `tell application "Terminal"\nactivate\ndo script "${escaped}"\nend tell`;
    spawn('osascript', ['-e', osa], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  const term = process.env.TERMINAL || 'x-terminal-emulator';
  spawn(term, ['-e', `bash -lc ${shellQuote(full)}`], { detached: true, stdio: 'ignore' }).unref();
}

function streamCommand(res, command) {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', 'Transfer-Encoding': 'chunked' });
  res.write(`$ cd ${ROOT}\n$ ${command.display}\n\n`);

  const child = spawn(command.cmd[0], command.cmd.slice(1), { cwd: ROOT, env: { ...SPAWN_ENV, FORCE_COLOR: '0' } });
  child.stdout.on('data', (chunk) => res.write(chunk));
  child.stderr.on('data', (chunk) => res.write(chunk));
  child.on('error', (err) => {
    res.write(`\n[error] ${err.message}\n`);
    res.end();
  });
  child.on('close', (code) => {
    res.write(`\n[exit ${code}]\n`);
    res.end();
  });
  res.on('close', () => {
    if (child.exitCode == null && !child.killed) child.kill('SIGTERM');
  });
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

function readBody(req, cb) {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 1e5) req.destroy();
  });
  req.on('end', () => {
    try {
      cb(raw ? JSON.parse(raw) : {});
    } catch {
      cb({});
    }
  });
}

// Only accept same-origin requests so other local web pages can't trigger commands.
function sameOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `http://${req.headers.host}`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/') {
    return fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
      if (err) return json(res, 404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  }

  if (req.method === 'GET' && (url.pathname === '/icon.png' || url.pathname === '/brand.svg')) {
    const icon = url.pathname === '/icon.png';
    return fs.readFile(path.join(ROOT, 'resources', icon ? 'icon.png' : 'brand-dark.svg'), (err, data) => {
      if (err) return json(res, 404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': icon ? 'image/png' : 'image/svg+xml' });
      res.end(data);
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/commands') {
    return json(res, 200, {
      cwd: ROOT,
      dataDir: DATA_DIR,
      status: status(),
      commands: COMMANDS.map(({ id, group, title, badge, desc, display, danger }) => ({ id, group, title, badge, desc, display, danger: !!danger })),
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/status') return json(res, 200, status());

  if (req.method === 'POST' && (url.pathname === '/api/terminal' || url.pathname === '/api/stream')) {
    if (!sameOrigin(req)) return json(res, 403, { error: 'Forbidden' });
    return readBody(req, (body) => {
      const command = COMMAND_MAP.get(body.id);
      if (!command) return json(res, 400, { error: 'Unknown command' });
      if (url.pathname === '/api/terminal') {
        openInTerminal(command);
        return json(res, 200, { ok: true, opened: command.display });
      }
      streamCommand(res, command);
    });
  }

  return json(res, 404, { error: 'Not found' });
});

function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
  spawn(cmd, [url], { detached: true, stdio: 'ignore' }).unref();
}

let attempt = PORT;
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE' && attempt < PORT + 20) {
    console.error(`  Port ${attempt} is busy, trying ${attempt + 1}`);
    attempt += 1;
    setImmediate(() => server.listen(attempt, HOST));
    return;
  }
  throw err;
});

server.once('listening', () => {
  const url = `http://${HOST}:${server.address().port}/`;
  console.log('\n  Caddie · Dev Console');
  console.log(`  ${url}`);
  console.log(`  project: ${ROOT}`);
  console.log(`  data:    ${DATA_DIR}`);
  console.log('\n  Press Ctrl+C to stop the console.\n');
  if (!process.env.NO_OPEN) openBrowser(url);
});

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

server.listen(PORT, HOST);
