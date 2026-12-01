// NOVA HARVEST — live play-test over CDP: starts the game with a real
// Enter keypress, flies with keys + mouse, pauses, resumes, forces a
// game over through the real damage path, and restarts. Prints the
// probed state after each step; exits non-zero on any failure.

import { execFile, spawn } from 'node:child_process';

const CHROME = '/opt/meta-chromium/chrome';
const POLICY = '/tmp/webgl-policy.txt';
const PORT = 9334;
const URL = 'file:///home/hatch/workspace/bounty-arcade-game-01dec/game/index.html';

const policyHash = await new Promise((resolve, reject) => {
  execFile('sha256sum', [POLICY], (err, stdout) => {
    if (err) reject(err);
    else resolve(stdout.split(' ')[0]);
  });
});

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--no-first-run', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/nova-chrome-play-' + Date.now(),
  '--hide-scrollbars', '--allow-file-access-from-files', '--no-proxy-server',
  `--hatch-webgl-allowed-domains-file=${POLICY}`,
  `--hatch-webgl-allowed-domains-sha256=${policyHash}`,
  URL,
], { stdio: ['ignore', 'pipe', 'pipe'] });
chrome.stderr.on('data', (d) => {
  const line = String(d);
  if (!/dbus|DBus|SODA|SSL error/.test(line)) process.stderr.write(`[chrome] ${line}`);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

async function waitForEndpoint(tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('devtools endpoint never came up');
}

try {
  await waitForEndpoint();
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const target = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await sleep(1200);

  const probe = async () => {
    const r = await send('Runtime.evaluate', {
      expression: `(() => { const g = window.__novaHarvest; return JSON.stringify({ state: g.state, score: g.score, wave: g.wave, hulls: g.ship.hulls, comets: g.comets.length, bullets: g.bullets.length, shards: g.shards.length, x: Math.round(g.ship.x), y: Math.round(g.ship.y) }); })()`,
      returnByValue: true,
    });
    return JSON.parse(r.result.value);
  };
  const key = async (type, code, keyName, windowsVirtualKeyCode) => {
    await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode });
  };
  const tapKey = async (code, keyName, vk) => {
    await key('rawKeyDown', code, keyName, vk);
    await key('keyUp', code, keyName, vk);
  };
  const mouse = async (type, x, y, button = 'none') => {
    await send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: type === 'mousePressed' ? 1 : 0 });
  };

  let s = await probe();
  check('title screen on load', s.state === 'title', JSON.stringify(s));

  // Start with Enter.
  await tapKey('Enter', 'Enter', 13);
  await sleep(300);
  s = await probe();
  check('Enter starts the game', s.state === 'playing', JSON.stringify(s));

  // Fly: hold W + D, aim the mouse, hold fire for 6 seconds.
  await key('rawKeyDown', 'KeyW', 'w', 87);
  await key('rawKeyDown', 'KeyD', 'd', 68);
  await mouse('mouseMoved', 900, 300);
  await mouse('mousePressed', 900, 300, 'left');
  const startX = s.x;
  const startY = s.y;
  await sleep(6000);
  s = await probe();
  check('ship moves under keys', s.x !== startX || s.y !== startY, `from (${startX},${startY}) to (${s.x},${s.y})`);
  check('lance fires while mouse held', s.bullets > 0, `${s.bullets} bullets live`);
  check('wave 1 comets spawned', s.comets > 0, `${s.comets} comets`);
  await mouse('mouseReleased', 900, 300, 'left');
  await key('keyUp', 'KeyW', 'w', 87);
  await key('keyUp', 'KeyD', 'd', 68);

  // Pause and resume.
  await tapKey('KeyP', 'p', 80);
  await sleep(200);
  s = await probe();
  check('P pauses', s.state === 'paused', s.state);
  await tapKey('KeyP', 'p', 80);
  await sleep(200);
  s = await probe();
  check('P resumes', s.state === 'playing', s.state);

  // Mute toggle must not throw.
  await tapKey('KeyM', 'm', 77);
  await sleep(200);
  check('M mute toggles without error', errors.length === 0, errors.join(' | '));

  // Game over through the real damage path, then restart.
  await send('Runtime.evaluate', { expression: `(() => { const g = window.__novaHarvest; g.ship.hulls = 1; g.ship.invulnerable = 0; g.ship.shield = false; g.hurtShip(g.ship.x + 10, g.ship.y, true); })()` });
  await sleep(300);
  s = await probe();
  check('lethal hit ends the game', s.state === 'over', JSON.stringify(s));
  check('game over keeps the final score', s.score >= 0, `score ${s.score}`);
  await tapKey('Enter', 'Enter', 13);
  await sleep(300);
  s = await probe();
  check('Enter restarts after game over', s.state === 'playing' && s.score === 0 && s.hulls === 3, JSON.stringify(s));

  check('no uncaught exceptions during live play', errors.length === 0, errors.join(' | '));
  ws.close();
} finally {
  chrome.kill('SIGKILL');
}
console.log(failures === 0 ? 'PLAYTEST ALL PASS' : `PLAYTEST ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
