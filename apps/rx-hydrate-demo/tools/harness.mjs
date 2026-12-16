// Starts the demo's SSR server and a headless Chrome, and drives Chrome over
// the DevTools protocol with nothing but Node's built-ins.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function freePort() {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });
}

/** Serves a build of the demo: `dist/apps/rx-hydrate-demo[-dev|-zone|…]`. */
export async function startServer(distDir) {
  const entry = resolve(distDir, 'server/server.mjs');
  if (!existsSync(entry)) {
    throw new Error(`No build at ${entry}. Build the demo first.`);
  }
  const port = await freePort();
  const child = spawn(process.execPath, [entry], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((ready, fail) => {
    child.once('exit', (code) => fail(new Error(`Server exited (${code})`)));
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (line.includes('listening')) ready();
    });
  });
  return {
    origin: `http://localhost:${port}`,
    stop: () => child.kill(),
  };
}

export async function startChrome() {
  const binary = CHROME_CANDIDATES.find((path) => existsSync(path));
  if (!binary) {
    throw new Error('Chrome not found. Set CHROME_PATH.');
  }
  const profile = mkdtempSync(join(tmpdir(), 'rx-hydrate-demo-'));
  const child = spawn(
    binary,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--disable-extensions',
      '--window-size=1280,900',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const endpoint = await new Promise((found, fail) => {
    child.once('exit', (code) => fail(new Error(`Chrome exited (${code})`)));
    createInterface({ input: child.stderr }).on('line', (line) => {
      const match = line.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) found(match[1]);
    });
  });

  const socket = new WebSocket(endpoint);
  await new Promise((open, fail) => {
    socket.addEventListener('open', open, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id !== undefined) {
      const { done, fail } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    } else {
      for (const listener of listeners) listener(message);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      const id = ++nextId;
      pending.set(id, { done, fail });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  return {
    /** Opens a fresh tab in its own browser context: no cache, no state. */
    async newPage() {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', {
        url: 'about:blank',
        browserContextId,
      });
      const { sessionId } = await send('Target.attachToTarget', {
        targetId,
        flatten: true,
      });
      const page = {
        send: (method, params) => send(method, params, sessionId),
        on(method, handler) {
          const listener = (message) => {
            if (message.sessionId === sessionId && message.method === method) {
              handler(message.params);
            }
          };
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        async evaluate(expression) {
          const { result, exceptionDetails } = await page.send(
            'Runtime.evaluate',
            { expression, returnByValue: true, awaitPromise: true },
          );
          if (exceptionDetails) {
            throw new Error(
              exceptionDetails.exception?.description ?? exceptionDetails.text,
            );
          }
          return result.value;
        },
        /** Polls until the expression is truthy in the page. */
        async waitFor(expression, timeout = 30_000) {
          const deadline = Date.now() + timeout;
          while (Date.now() < deadline) {
            const value = await page.evaluate(expression).catch(() => false);
            if (value) return value;
            await sleep(50);
          }
          throw new Error(`Timed out waiting for: ${expression}`);
        },
        async close() {
          await send('Target.closeTarget', { targetId });
          await send('Target.disposeBrowserContext', { browserContextId });
        },
      };
      await page.send('Page.enable');
      await page.send('Runtime.enable');
      return page;
    },
    async stop() {
      socket.close();
      child.kill();
      await new Promise((exited) => child.once('exit', exited));
      rmSync(profile, { recursive: true, force: true });
    },
  };
}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** `--name value` and `--flag` arguments as an object. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const name = argv[i].slice(2);
    const next = argv[i + 1];
    args[name] = next === undefined || next.startsWith('--') ? true : next;
    if (args[name] !== true) i++;
  }
  return args;
}
