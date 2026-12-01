// NOVA HARVEST — screenshot driver over Chrome DevTools Protocol.
// Launches the Hatch Chromium with the WebGL policy file, navigates to
// a shot URL, waits, captures console errors and a PNG screenshot.
// Node 22+ built-in WebSocket only; no dependencies.

import { execFile, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = '/opt/meta-chromium/chrome';
const POLICY = '/tmp/webgl-policy.txt';
const PORT = 9333;

const jobs = JSON.parse(process.argv[2]); // [{url, out}]
const policyHash = await new Promise((resolve, reject) => {
  execFile('sha256sum', [POLICY], (err, stdout) => {
    if (err) reject(err);
    else resolve(stdout.split(' ')[0]);
  });
});

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-web-security',
  '--allow-file-access-from-files',
  '--no-proxy-server',
  '--allow-insecure-localhost',
  '--no-first-run',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/nova-chrome-cdp-' + Date.now(),
  '--hide-scrollbars',
  `--hatch-webgl-allowed-domains-file=${POLICY}`,
  `--hatch-webgl-allowed-domains-sha256=${policyHash}`,
  jobs[0].url, // initial navigation: no initiator, so Local Network Access allows localhost
], { stdio: ['ignore', 'pipe', 'pipe'] });
chrome.stderr.on('data', (d) => {
  const line = String(d);
  if (!/dbus|DBus|SODA/.test(line)) process.stderr.write(`[chrome] ${line}`);
});

async function waitForEndpoint(tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('devtools endpoint never came up');
}

async function runJob(job) {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const target = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const consoleMessages = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      consoleMessages.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleMessages.push(`EXCEPTION: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
    }
    if (msg.method === 'Network.loadingFailed') {
      consoleMessages.push(`NETFAIL: ${msg.params.errorText}`);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  // The page already navigated at startup; just let it settle.
  await new Promise((r) => setTimeout(r, job.waitMs ?? 1500));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(job.out, Buffer.from(shot.data, 'base64'));
  // Expose the game object for a quick state probe.
  const probe = await send('Runtime.evaluate', {
    expression: `(() => { const g = window.__novaHarvest; if (!g) return 'NO GAME'; return JSON.stringify({ state: g.state, score: g.score, wave: g.wave, hulls: g.ship.hulls, comets: g.comets.length, shards: g.shards.length, maws: g.maws.length, combo: g.combo }); })()`,
    returnByValue: true,
  });
  console.log(`${job.out}: ${probe.result?.value ?? 'probe failed'}`);
  if (consoleMessages.length > 0) {
    console.log(`  console/network issues (${consoleMessages.length}):`);
    for (const m of consoleMessages.slice(0, 10)) console.log(`  - ${m}`);
  } else {
    console.log('  no console errors');
  }
  ws.close();
}

try {
  await waitForEndpoint();
  for (const job of jobs) await runJob(job);
} finally {
  chrome.kill('SIGKILL');
}
console.log('done');
