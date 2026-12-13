#!/usr/bin/env node
/**
 * Camera teardown and privacy check for the in-browser QR scanner on /join.
 *
 *   npx expo export --platform web      # builds dist/
 *   npm run qa:scanner                  # this script
 *
 * Serves dist/ on 127.0.0.1 with the production Content-Security-Policy and SPA fallback read from
 * vercel.json, opens it in a headless Chrome or Edge already installed on the machine (set
 * CHROME_PATH to choose one), and swaps the browser camera for a fake one that shows generated QR
 * codes. No new dependency: it talks to the browser over the DevTools protocol with Node's own
 * WebSocket (Node 22+). Nothing leaves the machine; the fake camera never touches a real device.
 *
 * Checks: no camera before the tap; camera-only, rear-first request; a wrong QR keeps the camera on;
 * the camera turns off on Stop camera, on page hide, on an unexpected track end, on leaving the screen
 * (Back), on a request that finishes after Stop, and on a valid scan; focus returns to the scan button;
 * a valid scan reaches /join-confirm with the token in session storage and no redeem request; the
 * token is never logged or sent before the confirm screen; no CSP violations or page errors on /join.
 * Exits 1 if any check fails.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const dist = join(root, 'dist');
const TOKEN = '7'.repeat(64);
const TIMEOUT = 15_000;

if (typeof WebSocket !== 'function') fail('Node 22 or newer is needed (global WebSocket).');
if (!existsSync(join(dist, 'index.html'))) fail('dist/ is missing. Run: npx expo export --platform web');

function fail(message) {
  console.error(`qa:scanner: ${message}`);
  process.exit(2);
}

// --- Static server with the production headers ---------------------------------------------------

const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value;
if (!csp) fail('No Content-Security-Policy found in vercel.json.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json', '.svg': 'image/svg+xml' };

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  const file = normalize(join(dist, path));
  const headers = { 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' };
  if (!file.startsWith(dist + sep) && file !== dist) {
    res.writeHead(403, headers).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    // vercel.json rewrites everything except _expo/ and assets/ to the single page.
    if (/^\/(_expo|assets)\//.test(path)) {
      res.writeHead(404, headers).end();
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Type': 'text/html' }).end(await readFile(join(dist, 'index.html')));
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

// --- Browser ------------------------------------------------------------------------------------

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ];
  return candidates.find((p) => p && existsSync(p));
}

const executable = findBrowser();
if (!executable) fail('No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.');
const profile = mkdtempSync(join(tmpdir(), 'kasambahai-qa-'));
const browser = spawn(executable, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  'about:blank',
]);

let cleanedUp = false;
function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  browser.kill();
  server.close();
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // A locked temp profile on Windows is left for the OS to clear.
  }
}
process.on('exit', cleanup);

const browserWs = await new Promise((ok, no) => {
  let seen = '';
  const timer = setTimeout(() => no(new Error('Browser did not start')), TIMEOUT);
  browser.stderr.on('data', (chunk) => {
    seen += chunk;
    const match = /DevTools listening on (ws:\/\/\S+)/.exec(seen);
    if (match) {
      clearTimeout(timer);
      ok(match[1]);
    }
  });
  browser.on('exit', () => no(new Error('Browser exited early')));
});
const debugPort = new URL(browserWs).port;
const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page');

// --- DevTools protocol client ---------------------------------------------------------------------

const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((ok, no) => {
  ws.onopen = ok;
  ws.onerror = no;
});
let nextId = 0;
const pending = new Map();
const listeners = new Map();
ws.onmessage = ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id !== undefined) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) p.no(new Error(`${p.method}: ${msg.error.message}`));
    else p.ok(msg.result);
  } else {
    for (const fn of listeners.get(msg.method) ?? []) fn(msg.params);
  }
};
const send = (method, params = {}) =>
  new Promise((ok, no) => {
    const id = ++nextId;
    pending.set(id, { ok, no, method });
    ws.send(JSON.stringify({ id, method, params }));
  });
const on = (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn]);

async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(`Page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
  return result.value;
}

async function waitFor(expression, label, timeout = TIMEOUT) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

const byName = (name) => `document.querySelector('[role="button"][aria-label=${JSON.stringify(name)}]')`;

/** Real mouse press at the centre of the named button, the way a person taps it. */
async function tap(name) {
  await waitFor(byName(name), `button "${name}"`);
  const box = await evaluate(`(() => { const el = ${byName(name)}; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }
}

// --- Fake camera, installed before the app's own scripts on every page load ---------------------

const QRCode = createRequire(join(root, 'package.json'))('qrcode'); // installed with react-native-qrcode-svg
const images = {
  valid: await QRCode.toDataURL(`https://kasambahai.vercel.app/join?t=${TOKEN}`, { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#101A2E', light: '#FFFFFF' } }),
  invalid: await QRCode.toDataURL('https://example.com/', { margin: 2 }),
};
const fakeCamera = `(() => {
  const images = ${JSON.stringify(images)};
  const qa = (window.__qa = { calls: [], tracks: [], mode: 'ok', image: 'invalid', release: null });
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    qa.calls.push(JSON.parse(JSON.stringify(constraints)));
    if (qa.mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext('2d');
    const picture = new Image();
    picture.src = images[qa.image];
    await picture.decode();
    const draw = () => {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 640, 480);
      context.drawImage(picture, 170, 90, 300, 300);
    };
    draw();
    setInterval(draw, 100);
    const stream = canvas.captureStream(10);
    qa.tracks.push(...stream.getTracks());
    if (qa.mode === 'hold') await new Promise((done) => { qa.release = done; });
    return stream;
  };
})();`;

// --- Evidence collected while the checks run --------------------------------------------------------

const requests = [];
const consoleText = [];
const problems = [];
on('Network.requestWillBeSent', ({ request }) => requests.push({ url: request.url, body: request.postData ?? '', at: Date.now() }));
on('Runtime.consoleAPICalled', ({ type, args }) => {
  const text = args.map((a) => a.value ?? a.description ?? '').join(' ');
  consoleText.push(text);
  if (type === 'error') problems.push(`console.error: ${text}`);
});
on('Runtime.exceptionThrown', ({ exceptionDetails }) => problems.push(`exception: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`));
on('Log.entryAdded', ({ entry }) => {
  if (entry.level === 'error') problems.push(`${entry.source}: ${entry.text}`);
});

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: false });
await send('Page.addScriptToEvaluateOnNewDocument', { source: fakeCamera });

// --- Checks -------------------------------------------------------------------------------------

const results = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name}${detail ? `  (${detail})` : ''}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`FAIL  ${name}\n      ${error.message}`);
  }
}
function expect(condition, message) {
  if (!condition) throw new Error(message);
}

const tracks = () => evaluate('window.__qa.tracks.map((t) => t.readyState)');
const allEnded = async () => (await tracks()).every((s) => s === 'ended');
const focused = () => evaluate(`document.activeElement?.getAttribute('aria-label') ?? null`);
const bodyHas = (text) => `document.body.innerText.includes(${JSON.stringify(text)})`;
const videoAttached = 'document.querySelector("video")?.srcObject';

async function openJoin() {
  await send('Page.navigate', { url: `${origin}/join` });
  await waitFor(byName('Scan QR code'), 'the /join screen');
}

try {
  await openJoin();

  await check('Opening /join does not ask for the camera', async () => {
    expect((await evaluate('window.__qa.calls.length')) === 0, 'getUserMedia was called before the tap');
  });

  await check('Tap asks for the camera only, rear camera first', async () => {
    await tap('Scan QR code');
    await waitFor('window.__qa.calls.length === 1', 'the camera request');
    const asked = await evaluate('window.__qa.calls[0]');
    expect(asked.audio === false, `audio was ${JSON.stringify(asked.audio)}`);
    expect(asked.video?.facingMode?.ideal === 'environment', `video was ${JSON.stringify(asked.video)}`);
    return JSON.stringify(asked);
  });

  await check('Video plays inline and muted (iOS)', async () => {
    await waitFor(videoAttached, 'the camera picture');
    const v = await evaluate('(() => { const v = document.querySelector("video"); return { inline: v.hasAttribute("playsinline"), muted: v.muted, autoplay: v.autoplay }; })()');
    expect(v.inline && v.muted && v.autoplay, JSON.stringify(v));
  });

  await check('A wrong QR code is reported and the camera stays on', async () => {
    await waitFor(bodyHas('not a KasambahAI household code'), 'the wrong-code message');
    expect(await evaluate(`location.pathname === '/join'`), 'the page moved');
    expect((await tracks()).every((s) => s === 'live'), 'the camera turned off');
  });

  await check('Stop camera turns the camera off and returns focus to Scan QR code', async () => {
    await tap('Stop camera');
    await waitFor(byName('Scan QR code'), 'the scan button');
    expect(await allEnded(), `tracks: ${await tracks()}`);
    expect(!(await evaluate('document.querySelector("video")')), 'the video is still on the page');
    expect((await focused()) === 'Scan QR code', `focus is on ${await focused()}`);
  });

  await check('Hiding the page (app switch, phone lock) turns the camera off', async () => {
    await tap('Scan QR code');
    await waitFor(videoAttached, 'the camera picture');
    await evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`);
    await waitFor(byName('Scan QR code'), 'the scan button');
    expect(await allEnded(), `tracks: ${await tracks()}`);
    await evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })`);
  });

  await check('A camera that stops on its own is reported as stopped unexpectedly', async () => {
    await tap('Scan QR code');
    await waitFor(videoAttached, 'the camera picture');
    await evaluate(`(() => { const t = window.__qa.tracks.at(-1); t.stop(); t.dispatchEvent(new Event('ended')); })()`);
    await waitFor(bodyHas('The camera stopped unexpectedly'), 'the stopped-unexpectedly message');
    expect(!(await evaluate('document.querySelector("video")')), 'the video is still on the page');
    expect((await focused()) === 'Try the camera again', `focus is on ${await focused()}`);
  });

  await check('A camera that answers after Stop is turned off at once', async () => {
    await evaluate(`window.__qa.mode = 'hold'`);
    await tap('Try the camera again');
    await waitFor('window.__qa.release', 'the held camera request');
    await tap('Stop camera');
    await waitFor(byName('Scan QR code'), 'the scan button');
    await evaluate('window.__qa.release()');
    await new Promise((r) => setTimeout(r, 300));
    expect(await allEnded(), `tracks: ${await tracks()}`);
    expect(!(await evaluate('document.querySelector("video")')), 'a video appeared after Stop');
    await evaluate(`window.__qa.mode = 'ok'`);
  });

  await check('Refused permission explains itself and offers a retry', async () => {
    await evaluate(`window.__qa.mode = 'denied'`);
    await tap('Scan QR code');
    await waitFor(bodyHas('Camera access is blocked'), 'the blocked-camera message');
    expect((await focused()) === 'Try the camera again', `focus is on ${await focused()}`);
    await evaluate(`window.__qa.mode = 'ok'`);
  });

  await check('Leaving the screen with Back turns the camera off', async () => {
    await tap('Try the camera again');
    await waitFor(videoAttached, 'the camera picture');
    await tap('Back');
    await waitFor(`location.pathname !== '/join'`, 'leaving /join');
    expect(await allEnded(), `tracks: ${await tracks()}`);
  });

  const joinProblems = [...problems];
  await check('No CSP violations or page errors on /join', async () => {
    expect(joinProblems.length === 0, joinProblems.join('\n      '));
  });

  await openJoin();
  let arrivedAt = 0;
  await check('A valid owner QR turns the camera off and opens /join-confirm', async () => {
    await evaluate(`window.__qa.image = 'valid'`);
    await tap('Scan QR code');
    await waitFor(`location.pathname === '/join-confirm'`, '/join-confirm');
    arrivedAt = Date.now();
    expect(await allEnded(), `tracks: ${await tracks()}`);
    const saved = await evaluate(`sessionStorage.getItem('kasambahai.pendingInvite')`);
    expect(saved === TOKEN, `pendingInvite was ${saved}`);
  });

  await check('Scanning never redeems the invitation', async () => {
    await new Promise((r) => setTimeout(r, 1000));
    const redeem = requests.filter((r) => /redeem/i.test(r.url));
    expect(redeem.length === 0, redeem.map((r) => r.url).join(', '));
  });

  await check('The token is never logged or sent before the confirm screen', async () => {
    const early = requests.filter((r) => r.at < arrivedAt && (r.url.includes(TOKEN) || r.body.includes(TOKEN)));
    expect(early.length === 0, early.map((r) => r.url).join(', '));
    expect(!consoleText.some((t) => t.includes(TOKEN)), 'the token appeared in the console');
    expect(!consoleText.some((t) => t.includes('data:image')), 'a camera frame appeared in the console');
  });
} catch (error) {
  console.log(`FAIL  run stopped: ${error.message}`);
  results.push({ name: 'run', ok: false });
} finally {
  ws.close();
  cleanup();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed  (${executable})`);
process.exit(failed ? 1 : 0);
