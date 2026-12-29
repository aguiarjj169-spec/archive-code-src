// Roda o harness do preview (#test) no Edge headless e imprime o resultado do bloco #pv-result.
// Uso: node tools/preview/run-test.cjs [--hash #test] [--shot saida.png] [--port 9333] [--timeout 12000]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function findEdge() {
  const candidates = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'];
  const core = 'C:\\Program Files (x86)\\Microsoft\\EdgeCore';
  if (fs.existsSync(core)) {
    for (const dir of fs.readdirSync(core).sort().reverse()) candidates.unshift(path.join(core, dir, 'msedge.exe'));
  }
  return candidates.find(p => fs.existsSync(p)) || '';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const hash = arg('--hash', '#test');
  const shot = arg('--shot', '');
  const port = Number(arg('--port', '9333'));
  const timeout = Number(arg('--timeout', '15000'));
  const edge = findEdge();
  if (!edge) throw new Error('msedge.exe nao encontrado');
  const page = path.join(__dirname, 'index.html');
  const url = 'file:///' + page.replace(/\\/g, '/') + hash;
  const profile = path.join(os.tmpdir(), 'opencode', 'edge-preview-cdp-' + port);
  const child = spawn(edge, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--disable-sync',
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
    '--window-size=1280,900', url
  ], { stdio: 'ignore' });

  let wsUrl = '';
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
      const target = list.find(t => t.type === 'page' && /index\.html/.test(t.url || ''));
      if (target) { wsUrl = target.webSocketDebuggerUrl; break; }
    } catch {}
    await sleep(250);
  }
  if (!wsUrl) throw new Error('alvo do preview nao apareceu no CDP');

  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });

  let text = '';
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await send('Runtime.evaluate', {
      expression: "(function(){var p=document.getElementById('pv-result');return p&&!p.hidden?p.textContent:'';})()",
      returnByValue: true
    });
    text = result.result?.value || '';
    if (text) break;
    await sleep(300);
  }
  if (shot) {
    const image = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(shot, Buffer.from(image.data, 'base64'));
  }
  console.log(text || 'SEM RESULTADO (timeout)');
  ws.close();
  try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
}

main().catch(error => { console.error('ERRO:', error.message); process.exit(1); });
