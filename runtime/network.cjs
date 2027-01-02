const net = require('node:net');
const http = require('node:http');
const { initialize, resolvePaths, environment } = require('./paths.cjs');
const createSettings = require('./agents-settings.cjs');
const warpLib = require('./warp.cjs');
const vpnLib = require('./vpn.cjs');
const psiphonLib = require('./psiphon.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];
const WARP_PROXY_PORT = 40000;
// Porta fixa do relay local: o motor (servico/CLI) guarda HTTP_PROXY no env desde o
// nascimento do processo, entao o relay precisa sobreviver a troca de instancia do app e
// ser o mesmo endereco para todos os processos (main, launch-cli, daemon). Quem sobe
// primeiro vira o dono; os outros falam com ele pelo endpoint de controle _relay.
const RELAY_PORT = 17891;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let warpController = null;
let vpnController = null;
let psiphonCtl = null;
let configDir = '';
let warpProxyState = { ready: false, error: '', port: 0 };
let psiphonProxyState = { ready: false, error: '', port: 0 };
let ipOptions = { ipMethod: 'auto', ipCommand: '', ipRestore: '', effort: 'auto' };

// Relay HTTP local entre o motor e a saida escolhida. O motor nasce com HTTP_PROXY
// apontando para ca (o env nao muda em tempo de execucao); em modo 'warp' o relay
// encaminha para o proxy HTTP do WARP e em modo 'direct' conecta direto no destino.
// Assim "Internet normal" funciona na hora, sem reiniciar o Archive Code, e "Rotacionar
// IP" volta o relay para o WARP sem reiniciar o motor.
let relayState = { server: null, port: 0, mode: 'direct', upstream: 0, external: false };
// Troca para Internet normal em andamento neste processo: fecha a janela entre o relay
// ir para 'direct' e o systemMode ser gravado em disco.
let systemRequested = false;

function relayTarget(authority) {
  const text = String(authority || '').trim();
  const match = /^\[([^\]]+)\]:(\d+)$/.exec(text) || /^([^:\/]+):(\d+)$/.exec(text);
  if (match) return { host: match[1], port: Number(match[2]) || 443 };
  return { host: text.replace(/^\[|\]$/g, ''), port: 443 };
}

function relayConnect(req, client, head) {
  const target = relayTarget(req.url);
  const useWarp = relayState.mode === 'warp' && relayState.upstream > 0;
  const fail = () => { try { client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n'); } catch {} };
  if (!target.host) { fail(); return; }
  if (!useWarp) {
    const upstream = net.connect(target.port, target.host);
    upstream.once('connect', () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head && head.length) upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
      upstream.once('close', () => client.destroy());
      client.once('close', () => upstream.destroy());
    });
    upstream.once('error', fail);
    client.once('error', () => upstream.destroy());
    return;
  }
  const authority = target.host + ':' + target.port;
  const upstream = net.connect(relayState.upstream, '127.0.0.1');
  let header = Buffer.alloc(0);
  let ready = false;
  upstream.once('connect', () => {
    upstream.write('CONNECT ' + authority + ' HTTP/1.1\r\nHost: ' + authority + '\r\n\r\n');
  });
  upstream.on('data', function onData(chunk) {
    if (ready) return;
    header = Buffer.concat([header, chunk]);
    if (header.length > 16384 && header.indexOf('\r\n\r\n') < 0) { upstream.destroy(); fail(); return; }
    const split = header.indexOf('\r\n\r\n');
    if (split < 0) return;
    upstream.removeListener('data', onData);
    const statusLine = header.subarray(0, header.indexOf('\r\n')).toString('latin1');
    const code = Number(statusLine.split(' ')[1]);
    if (code !== 200) { upstream.destroy(); fail(); return; }
    ready = true;
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    const rest = header.subarray(split + 4);
    if (rest.length) client.write(rest);
    if (head && head.length) upstream.write(head);
    upstream.pipe(client);
    client.pipe(upstream);
    upstream.once('close', () => client.destroy());
    client.once('close', () => upstream.destroy());
  });
  upstream.once('error', fail);
  client.once('error', () => upstream.destroy());
}

function relayRequest(req, res) {
  let target;
  try { target = new URL(req.url); } catch { res.writeHead(400); res.end(); return; }
  const headers = { ...req.headers, host: target.host };
  delete headers['proxy-connection'];
  delete headers['proxy-authorization'];
  const useWarp = relayState.mode === 'warp' && relayState.upstream > 0;
  const options = useWarp
    ? { host: '127.0.0.1', port: relayState.upstream, method: req.method, path: target.href, headers }
    : { host: target.hostname, port: Number(target.port) || 80, method: req.method, path: (target.pathname || '/') + (target.search || ''), headers };
  const upstream = http.request(options, answer => {
    res.writeHead(answer.statusCode || 502, answer.headers);
    answer.pipe(res);
  });
  upstream.on('error', () => { try { res.writeHead(502); res.end(); } catch {} });
  req.pipe(upstream);
}

function relaySnapshot() {
  return { port: relayState.port, mode: relayState.mode, upstream: relayState.upstream, external: relayState.external };
}

function readBody(req, limit = 4096) {
  return new Promise(resolve => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) { req.destroy(); resolve(''); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => resolve(''));
  });
}

// Endpoints de controle do relay compartilhado. Ficam fora do caminho do trafego
// (CONNECT/GET) e so respondem em loopback: status devolve o modo atual; mode troca o
// modo de quem realmente e dono do socket, mesmo que a chamada venha do main ou do
// daemon AutoWARP, que rodam em processos separados do servico.
function relayControl(req, res) {
  const url = String(req.url || '');
  if (url === '/__archive_relay/status' && req.method === 'GET') {
    sendRelayJson(res, 200, { archiveRelay: true, ...relaySnapshot() });
    return true;
  }
  if (url === '/__archive_relay/mode' && req.method === 'POST') {
    readBody(req).then(raw => {
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch {}
      if (!parsed || typeof parsed !== 'object') { sendRelayJson(res, 400, { ok: false }); return; }
      applyRelayMode(parsed.mode === 'warp' ? 'warp' : 'direct', parsed.upstream);
      sendRelayJson(res, 200, { ok: true, ...relaySnapshot() });
    });
    return true;
  }
  return false;
}

function sendRelayJson(res, status, payload) {
  try {
    const raw = JSON.stringify(payload);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(raw), 'Cache-Control': 'no-store' });
    res.end(raw);
  } catch {}
}

function relayReachable(port, timeoutMs = 900) {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port, path: '/__archive_relay/status', timeout: timeoutMs }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (raw.length < 4096) raw += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)?.archiveRelay === true); } catch { resolve(false); }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve(false); });
  });
}

function postRelayMode(mode, upstream) {
  return new Promise(resolve => {
    if (!relayState.port || !relayState.external) { resolve(false); return; }
    const body = JSON.stringify({ mode: mode === 'warp' ? 'warp' : 'direct', upstream: Number(upstream) || 0 });
    const req = http.request({
      host: '127.0.0.1', port: relayState.port, path: '/__archive_relay/mode', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }, timeout: 1500
    }, res => { res.resume(); res.on('end', () => resolve(res.statusCode === 200)); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve(false); });
    req.end(body);
  });
}

async function startRelay() {
  if (relayState.server || (relayState.port && relayState.external)) return relayState.port;
  // 1) tenta a porta fixa (dono). 2) se ocupada por um relay do Archive, usa o existente.
  // 3) se ocupada por outro programa, cai para porta efemera e registra no env do processo.
  const fixed = await new Promise(resolve => {
    const server = http.createServer((req, res) => { if (!relayControl(req, res)) relayRequest(req, res); });
    server.on('connect', relayConnect);
    const onError = error => { try { server.close(); } catch {} resolve({ error }); };
    server.once('error', onError);
    server.listen(RELAY_PORT, '127.0.0.1', () => {
      server.removeListener('error', onError);
      server.on('error', () => {});
      server.unref();
      resolve({ server });
    });
  });
  if (fixed.server) {
    relayState.server = fixed.server;
    relayState.port = RELAY_PORT;
    relayState.external = false;
    return relayState.port;
  }
  if (await relayReachable(RELAY_PORT)) {
    relayState.port = RELAY_PORT;
    relayState.external = true;
    return relayState.port;
  }
  const ephemeral = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { if (!relayControl(req, res)) relayRequest(req, res); });
    server.on('connect', relayConnect);
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      server.on('error', () => {});
      server.unref();
      resolve(server);
    });
  });
  relayState.server = ephemeral;
  relayState.port = ephemeral.address().port;
  relayState.external = false;
  return relayState.port;
}

// Internet normal vence: com o systemMode ligado (ou a troca em curso) o relay nao volta
// para o WARP. Uma ordem atrasada do boot/daemon nao pode prender o motor em 502 com o
// WARP ja desconectado.
function systemModeActive() {
  return systemRequested || isSystemMode();
}

// O relay + proxy local do WARP so valem para os metodos que usam o WARP (warp e auto).
// Comando proprio (e VPN de terceiros no auto) nao pode herdar a saida pelo tunel do WARP.
function warpProxyAllowed() {
  const method = readIpOptions().ipMethod;
  return method === 'warp' || method === 'auto';
}

// O relay + proxy local do Psiphon so valem no metodo psiphon.
function psiphonProxyAllowed() {
  return readIpOptions().ipMethod === 'psiphon';
}

function applyRelayMode(mode, upstreamPort) {
  if (mode === 'warp') {
    if (systemModeActive()) { relayState.mode = 'direct'; return; }
    if (Number(upstreamPort) > 0) relayState.upstream = Number(upstreamPort);
    relayState.mode = relayState.upstream > 0 ? 'warp' : 'direct';
  } else {
    relayState.mode = 'direct';
  }
}

// Troca o modo local e, quando o relay pertence a outro processo, manda a ordem por HTTP.
// O envio e disparado sem esperar (setRelayMode sincrono); use syncRelayMode para esperar.
function setRelayMode(mode, upstreamPort) {
  applyRelayMode(mode, upstreamPort);
  if (relayState.external) postRelayMode(relayState.mode, relayState.upstream).catch(() => {});
  return { ...relayState, server: undefined };
}

async function syncRelayMode(mode, upstreamPort) {
  applyRelayMode(mode, upstreamPort);
  if (relayState.external) await postRelayMode(relayState.mode, relayState.upstream);
  return { port: relayState.port, mode: relayState.mode, upstream: relayState.upstream, external: relayState.external };
}

function relayInfo() {
  return { port: relayState.port, mode: relayState.mode, upstream: relayState.upstream, external: relayState.external };
}

// Le a escolha de rede salva pelo overlay (archive-ui.json no config do Archive).
function readIpOptions() {
  if (!configDir) return ipOptions;
  try {
    const saved = createSettings(configDir).read();
    ipOptions = {
      ipMethod: saved.ipMethod,
      ipCommand: saved.ipCommand,
      ipRestore: saved.ipRestore,
      effort: saved.effort,
      autoUpdate: saved.autoUpdate
    };
  } catch {}
  return ipOptions;
}

function warp() {
  if (!warpController) warpController = warpLib.createController({ ipOptions: { ...ipOptions } });
  return warpController;
}

function vpn() {
  if (!vpnController) vpnController = vpnLib.createVpnController({ warp: warp(), findWarpExe: () => warpLib.findWarpCli() });
  return vpnController;
}

// Controlador do metodo Psiphon: mesma forma do controlador WARP (status/rotate/useSystem),
// com o core local em 127.0.0.1:18121 e a mesma flag de Internet normal (warp-burned.json)
// para o relay local sair direto sem reiniciar o app.
function proxyPortFromUrl(url) {
  const match = /:(\d+)\/?$/.exec(String(url || ''));
  const port = Number(match?.[1]);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : 0;
}

function createPsiphonController() {
  const ROTATE_ATTEMPTS = 4;
  let pending = null;

  function savedState() {
    return psiphonLib.readPsiphonState(configDir) || {};
  }

  async function currentPort() {
    if (await psiphonLib.listening(psiphonLib.PSIPHON_HTTP)) return psiphonLib.PSIPHON_HTTP;
    if (process.platform === 'win32') {
      const appPort = await psiphonLib.findAppPort().catch(() => 0);
      if (appPort) return appPort;
    }
    return 0;
  }

  async function hasCore() {
    if (psiphonLib.findCoreExe()) return true;
    if (process.platform === 'win32') return (await psiphonLib.findAppPort().catch(() => 0)) > 0;
    return false;
  }

  async function status() {
    const state = savedState();
    const lastIp = typeof state.ip === 'string' ? state.ip : '';
    if (isSystemMode()) {
      return {
        Mode: 'system', Method: 'psiphon', Connected: false, Busy: !!pending,
        Address: lastIp, PreviousAddress: lastIp, Changed: false, Reason: '',
        Message: 'Internet normal ativada. O tráfego sai direto, fora do Psiphon.'
      };
    }
    const port = await currentPort();
    if (port) {
      const region = String(state.lastRegion || '').toUpperCase();
      return {
        Mode: 'psiphon', Method: 'psiphon', Connected: true, Busy: !!pending,
        Address: lastIp, PreviousAddress: lastIp, Changed: false, Reason: '',
        Region: region, Source: state.source || '',
        Message: 'Psiphon conectado' + (region ? ' (' + region + ')' : '')
      };
    }
    if (!(await hasCore())) {
      return {
        Mode: 'unavailable', Method: 'psiphon', Connected: false, Busy: !!pending,
        Address: lastIp, PreviousAddress: lastIp, Changed: false, Reason: 'no-core',
        Message: 'Psiphon indisponível neste PC: psiphon-tunnel-core.exe não encontrado em runtime\\bin.'
      };
    }
    return {
      Mode: 'psiphon', Method: 'psiphon', Connected: false, Busy: !!pending,
      Address: lastIp, PreviousAddress: lastIp, Changed: false, Reason: '',
      Message: 'Psiphon parado. Use Rotacionar IP para conectar.'
    };
  }

  async function ensure() {
    while (pending) { try { await pending; } catch {} }
    if (isSystemMode()) return { ok: false, skipped: true, message: 'Internet normal ativa.' };
    const port = await currentPort();
    if (port) {
      const state = savedState();
      return { ok: true, port, ip: state.ip || '', region: state.lastRegion || '', source: state.source || 'existing' };
    }
    const attempt = (async () => {
      const wanted = String(savedState().lastRegion || '').trim().toUpperCase();
      let res = await psiphonLib.startPsiphon({ region: wanted, userData: configDir });
      if (!res.ok && wanted && res.retryable) {
        res = await psiphonLib.startPsiphon({ region: '', userData: configDir, waitMs: 45000 });
        if (res.ok) res = { ...res, fallbackFrom: wanted };
      }
      if (!res.ok) return { ok: false, message: res.message, retryable: !!res.retryable };
      psiphonLib.writePsiphonState(configDir, { lastRegion: res.region || '', ip: res.ip || '', source: res.source || '' });
      return { ok: true, port: proxyPortFromUrl(res.proxyUrl) || psiphonLib.PSIPHON_HTTP, ip: res.ip || '', region: res.region || '', source: res.source || '' };
    })();
    let wrapped;
    wrapped = attempt.finally(() => { if (pending === wrapped) pending = null; });
    pending = wrapped;
    return wrapped;
  }

  async function rotate() {
    if (pending) return pending;
    const attempt = (async () => {
      const state = savedState();
      const previous = typeof state.ip === 'string' ? state.ip : '';
      const base = { Mode: 'psiphon', Method: 'psiphon', PreviousAddress: previous };
      // Rotacionar por este metodo tira a Internet normal (igual rotateWarp grava systemMode=false).
      clearSystemMode();
      if (!(await hasCore())) {
        return { ...base, Connected: false, Busy: false, Address: previous, Changed: false, Reason: 'no-core', Attempts: 0,
          Message: 'Psiphon indisponível neste PC: psiphon-tunnel-core.exe não encontrado em runtime\\bin.' };
      }
      let lastRegion = String(state.lastRegion || '').trim().toUpperCase();
      let lastIp = previous;
      let lastPort = 0;
      let lastMessage = '';
      let attempts = 0;
      for (let attemptNo = 1; attemptNo <= ROTATE_ATTEMPTS; attemptNo++) {
        attempts = attemptNo;
        const target = psiphonLib.nextRegion({ previous: lastRegion });
        await psiphonLib.stopPsiphon();
        let res = await psiphonLib.startPsiphon({ region: target, userData: configDir, waitMs: attemptNo === 1 ? 60000 : 45000 });
        if (!res.ok && res.retryable && target) {
          const fallback = await psiphonLib.startPsiphon({ region: '', userData: configDir, waitMs: 45000 });
          if (fallback.ok) res = { ...fallback, fallbackFrom: target };
        }
        if (!res.ok) {
          lastMessage = res.message || 'O Psiphon não conectou.';
          if (!res.retryable) break;
          continue;
        }
        const ip = res.ip || '';
        const region = res.region || '';
        lastIp = ip || lastIp;
        lastPort = proxyPortFromUrl(res.proxyUrl) || lastPort;
        lastRegion = region || target || lastRegion;
        psiphonLib.writePsiphonState(configDir, { lastRegion: region, ip, source: res.source || '' });
        if (ip && ip !== previous) {
          return { ...base, Connected: true, Busy: false, Address: ip, Changed: true, Reason: 'ok',
            Attempts: attempts, Strategy: 'psiphon', Region: region, ProxyPort: lastPort,
            Message: 'IP novo verificado (' + (region || 'melhor servidor') + ')' };
        }
      }
      if (lastIp && lastIp === previous && lastPort) {
        return { ...base, Connected: true, Busy: false, Address: lastIp, Changed: false, Reason: 'unchanged',
          Attempts: attempts, Strategy: 'psiphon', ProxyPort: lastPort,
          Message: 'O Psiphon reconectou mas o IP continuou o mesmo (' + lastIp + ').' };
      }
      return { ...base, Connected: false, Busy: false, Address: previous, Changed: false, Reason: 'network',
        Attempts: attempts, Strategy: 'psiphon', Message: lastMessage || 'O Psiphon não conectou.' };
    })();
    let wrapped;
    wrapped = attempt.finally(() => { if (pending === wrapped) pending = null; });
    pending = wrapped;
    return wrapped;
  }

  async function useSystem() {
    if (pending) return Promise.reject(Error('Aguarde a troca de conexão terminar.'));
    const attempt = (async () => {
      await psiphonLib.stopPsiphon();
      try {
        if (warpController && typeof warpController.setSystemMode === 'function') warpController.setSystemMode(true);
      } catch {}
      const state = savedState();
      let address = typeof state.ip === 'string' ? state.ip : '';
      try { address = (warpController && typeof warpController.publicIp === 'function' ? await warpController.publicIp() : '') || address; } catch {}
      if (address) psiphonLib.writePsiphonState(configDir, { lastRegion: state.lastRegion || '', ip: address, source: state.source || '' });
      return {
        Mode: 'system', Method: 'psiphon', Connected: false, Busy: false,
        Address: address, PreviousAddress: address, Changed: false, Reason: '',
        Message: 'Internet normal ativada. O tráfego sai direto, fora do Psiphon.'
      };
    })();
    let wrapped;
    wrapped = attempt.finally(() => { if (pending === wrapped) pending = null; });
    pending = wrapped;
    return wrapped;
  }

  return { status, rotate, useSystem, ensure };
}

function psiphon() {
  if (!psiphonCtl) psiphonCtl = createPsiphonController();
  return psiphonCtl;
}

// O motor do Archive (Bun) precisa do proxy HTTP em HTTP_PROXY/HTTPS_PROXY/ALL_PROXY;
// socks5h:// e recusado pelo Bun (UnsupportedProxyProtocol). O WARP em modo proxy do
// Infinity expoe HTTP CONNECT em 127.0.0.1:<porta> anunciada pelo proprio warp-cli.
function setProxyEnv(env, proxy) {
  for (const name of proxyKeys) env[name] = proxy;
  // O servico local (127.0.0.1:3088), o MCP e o sidecar nunca podem sair pelo proxy.
  for (const name of ['NO_PROXY', 'no_proxy']) {
    const current = String(env[name] || '').split(',').map(s => s.trim()).filter(Boolean);
    const merged = [...new Set([...current, ...LOOPBACK])];
    env[name] = merged.join(',');
  }
  return env;
}

function active(options) {
  const merged = options && typeof options === 'object' ? { ...readIpOptions(), ...options } : readIpOptions();
  if (merged.ipMethod === 'auto') return vpn();
  if (merged.ipMethod === 'psiphon') return psiphon();
  return warp();
}

function configure(profile, options = {}) {
  configDir = options.config || configDir;
  if (options.ipOptions) Object.assign(ipOptions, options.ipOptions);
  warpController = warpLib.createController({ profile, ipOptions: () => readIpOptions() });
  vpnController = vpnLib.createVpnController({ warp: warpController, findWarpExe: () => warpLib.findWarpCli() });
  warpProxyState = { ready: false, error: '', port: 0 };
  psiphonProxyState = { ready: false, error: '', port: 0 };
  psiphonCtl = null;
  return warpController;
}

function removeLegacyProxy(env) {
  for (const name of proxyKeys) {
    if (/^http:\/\/127\.0\.0\.1:17890\/?$/.test(env[name] || '')) delete env[name];
  }
  return env;
}

// O cliente Cloudflare WARP em modo proxy anuncia a porta no `warp-cli settings`
// ("Mode: WarpProxy on port <porta>"), igual ao Free do Infinity. O `warp-cli proxy port`
// fixa a porta quando o cliente ainda nao esta nela; `mode proxy` troca o modo em si.
const WARP_PROXY_PATTERN = /Mode:\s*WarpProxy on port (\d+)\s*$/mi;

function parseWarpProxyPort(text) {
  const match = WARP_PROXY_PATTERN.exec(String(text || ''));
  if (!match) return 0;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65535 ? port : 0;
}

function portOpen(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise(resolve => {
    const socket = net.connect(port, host);
    const timer = setTimeout(() => { try { socket.destroy(); } catch {} resolve(false); }, timeoutMs);
    socket.once('connect', () => { clearTimeout(timer); try { socket.destroy(); } catch {} resolve(true); });
    socket.once('error', () => { clearTimeout(timer); resolve(false); });
  });
}

async function warpConnectedNow() {
  try { return /Status update:\s*Connected\b/i.test(await warpLib.run(['status'])); } catch { return false; }
}

async function waitWarpConnected(want, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((await warpConnectedNow()) === want) return true;
    if (Date.now() >= deadline) return false;
    await delay(350);
  }
}

async function waitPortOpen(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await portOpen(port)) return true;
    if (Date.now() >= deadline) return false;
    await delay(250);
  }
}

// Derruba o cliente WARP se estiver conectado (tunel ou proxy) e espera o status mudar.
// Cliente WARP conectado disputa a rota com Kaspersky/outras VPNs e segura a saida direta.
async function ensureWarpDisconnected(timeoutMs = 8000) {
  if (!(await warpConnectedNow())) return true;
  try { await warpLib.run(['disconnect']); } catch {}
  return waitWarpConnected(false, timeoutMs);
}

// Sai do WARP ao trocar o metodo de rede para VPN/comando proprio: relay local em 'direct'
// e cliente WARP desconectado. O relay continua de pe porque o motor nasceu apontando para
// ele quando o metodo era WARP; sem isso a VPN/comando herdaria a saida pelo WARP.
let leaveWarpPending = null;

function leaveWarp() {
  if (leaveWarpPending) return leaveWarpPending;
  const attempt = (async () => {
    try { await syncRelayMode('direct'); } catch {}
    const disconnected = await ensureWarpDisconnected(8000).catch(() => false);
    warpProxyState = { ready: false, error: '', port: 0 };
    return { disconnected, relay: 'direct' };
  })().finally(() => { if (leaveWarpPending === attempt) leaveWarpPending = null; });
  leaveWarpPending = attempt;
  return attempt;
}

function clearSystemMode() {
  try {
    if (warpController && typeof warpController.clearSystemMode === 'function') warpController.clearSystemMode();
  } catch {}
}

// Sai do Psiphon ao trocar o metodo de rede: derruba o core (so processo chamado psiphon
// na porta local) e devolve o relay para 'direct'. O relay continua de pe porque o motor
// pode ter nascido apontando para ele quando o metodo era Psiphon.
let leavePsiphonPending = null;

function leavePsiphon() {
  if (leavePsiphonPending) return leavePsiphonPending;
  const attempt = (async () => {
    try { await psiphonLib.stopPsiphon(); } catch {}
    try { await syncRelayMode('direct'); } catch {}
    psiphonProxyState = { ready: false, error: '', port: 0 };
    return { stopped: true, relay: 'direct' };
  })().finally(() => { if (leavePsiphonPending === attempt) leavePsiphonPending = null; });
  leavePsiphonPending = attempt;
  return attempt;
}

// Sobe o proxy local do Psiphon (reaproveita core/app oficial ja ativo) e aponta o relay
// para ele. Single-flight: boot e troca de metodo compartilham a mesma tentativa.
let psiphonProxyPending = null;

function ensurePsiphonProxyMode() {
  if (psiphonProxyPending) return psiphonProxyPending;
  const attempt = (async () => {
    const abort = () => systemModeActive() || !psiphonProxyAllowed();
    if (abort()) return 0;
    const res = await psiphon().ensure();
    if (abort()) { try { await psiphonLib.stopPsiphon(); } catch {} return 0; }
    if (!res.ok) {
      if (res.skipped) return 0;
      throw Error(res.message || 'O Psiphon não conectou.');
    }
    const port = Number(res.port) || 0;
    if (!port) throw Error('O proxy local do Psiphon não abriu a porta 127.0.0.1:' + psiphonLib.PSIPHON_HTTP + '.');
    if (abort()) { try { await psiphonLib.stopPsiphon(); } catch {} return 0; }
    await syncRelayMode('warp', port);
    psiphonProxyState = { ready: true, error: '', port };
    return port;
  })();
  const pending = attempt.catch(error => {
    if (systemModeActive() || !psiphonProxyAllowed()) return 0;
    psiphonProxyState = { ...psiphonProxyState, ready: false, error: error?.message || String(error), port: 0 };
    throw error;
  }).finally(() => { if (psiphonProxyPending === pending) psiphonProxyPending = null; });
  psiphonProxyPending = pending;
  return pending;
}

// Garante o WARP em modo proxy HTTP local e devolve a porta que o relay usa para sair
// pelo tunel. O WARP em modo proxy sobe para quem entra pelo proxy; a sonda e a rotacao
// do warp.cjs tambem entram por ele. Uma unica chamada em voo: boot e prepare compartilham
// a mesma tentativa em vez de disparar dois `mode proxy`/`connect` em paralelo.
let warpProxyPending = null;

function ensureWarpProxyMode(deps = {}) {
  if (warpProxyPending) return warpProxyPending;
  const attempt = (async () => {
    const abort = () => systemModeActive() || !warpProxyAllowed();
    if (abort()) return 0;
    const run = deps.run || (args => warpLib.run(args));
    const connected = deps.connected || warpConnectedNow;
    const waitConnected = deps.waitConnected || waitWarpConnected;
    const waitPort = deps.waitPort || waitPortOpen;
    // Internet normal entrou durante a subida: nao toca no relay e derruba o WARP se ele
    // tiver sido reconectado no meio do caminho.
    const bail = async () => {
      if (systemModeActive()) { try { await run(['disconnect']); } catch {} }
      return 0;
    };
    let settings = await run(['settings']);
    if (abort()) return bail();
    let port = parseWarpProxyPort(settings);
    let switched = false;
    if (!port) {
      await run(['mode', 'proxy']);
      switched = true;
      if (abort()) return bail();
      port = parseWarpProxyPort(await run(['settings']));
    }
    if (!port) {
      await run(['proxy', 'port', String(WARP_PROXY_PORT)]);
      if (abort()) return bail();
      port = parseWarpProxyPort(await run(['settings'])) || WARP_PROXY_PORT;
    }
    if (!(await connected())) {
      if (abort()) return bail();
      try { await run(['connect']); } catch {}
      if (!(await waitConnected(true, 12000))) throw Error('O proxy local do Cloudflare WARP não conectou.');
    }
    if (abort()) return bail();
    if (!(await waitPort(port, switched ? 5000 : 7000))) {
      // Troca de modo com a conexao antiga de pe: reinicia para o proxy subir.
      try { await run(['disconnect']); } catch {}
      await waitConnected(false, 6000);
      if (abort()) return bail();
      try { await run(['connect']); } catch {}
      if (!(await waitConnected(true, 12000))) throw Error('O proxy local do Cloudflare WARP não conectou.');
      if (!(await waitPort(port, 8000))) throw Error('O proxy HTTP do Cloudflare WARP não abriu a porta ' + port + '.');
    }
    if (abort()) return bail();
    await syncRelayMode('warp', port);
    warpProxyState = { ready: true, error: '', port };
    return port;
  })();
  const pending = attempt.catch(error => {
    if (systemModeActive() || !warpProxyAllowed()) return 0;
    warpProxyState = { ...warpProxyState, ready: false, error: error?.message || String(error) };
    throw error;
  }).finally(() => { if (warpProxyPending === pending) warpProxyPending = null; });
  warpProxyPending = pending;
  return pending;
}

async function prepare(options = {}) {
  const paths = initialize(resolvePaths(options));
  configure(paths.profile, { config: paths.config });
  const env = removeLegacyProxy(environment(paths));
  const opts = readIpOptions();
  // VPN universal (auto): a VPN ativa do sistema decide a saida. WARP (ou nenhuma VPN mas
  // com warp-cli instalado) usa o relay + proxy local do WARP; Windscribe, Proton, Mullvad,
  // IVPN, Kaspersky e outras saem pelo tunel do proprio app, sem proxy no motor.
  let viaWarp = opts.ipMethod === 'warp';
  if (opts.ipMethod === 'auto') {
    try {
      const info = await vpn().detect();
      const detected = info.detected;
      viaWarp = detected ? detected.id === 'warp' : !!warpLib.findWarpCli();
    } catch { viaWarp = true; }
  }
  if (viaWarp) {
    // O motor sempre recebe o relay local no env; o relay comeca em 'direct' para o app
    // funcionar mesmo sem WARP e passa a 'warp' quando o proxy do WARP responde. Se o
    // operador escolheu Internet normal (systemMode), o relay fica direto e o WARP nao
    // reconecta sozinho no proximo boot.
    try {
      const relayPort = await startRelay();
      await syncRelayMode('direct');
      setProxyEnv(env, 'http://127.0.0.1:' + relayPort);
      warpProxyState = { ready: true, error: '', port: 0 };
      const systemChosen = !!(warpController && typeof warpController.systemMode === 'function' && warpController.systemMode());
      if (!systemChosen) {
        // WARP proxy local: tenta rapido (max 6s) para NAO travar o boot; se demorar,
        // o relay fica direto e passa para WARP sozinho quando a conexao terminar.
        const p = ensureWarpProxyMode();
        p.catch(() => {}); // evita unhandled rejection
        try {
          await Promise.race([
            p,
            new Promise((_, rej) => setTimeout(() => rej(new Error('warp connect timeout')), 6000))
          ]);
        } catch (error) {
          if (relayState.mode !== 'warp') {
            setRelayMode('direct');
            warpProxyState = { ...warpProxyState, ready: false, error: error?.message || String(error), port: 0 };
          }
        }
      } else {
        // Internet normal escolhida: o cliente WARP pode ter subido sozinho no boot (tunel
        // ou proxy) e segurar a rota; garante o WARP desconectado antes de liberar o app.
        try { await ensureWarpDisconnected(6000); } catch {}
      }
    } catch (error) {
      warpProxyState = { ready: false, error: error?.message || String(error), port: 0 };
    }
  } else if (opts.ipMethod === 'psiphon') {
    // Psiphon: mesmo esquema do WARP (relay local no env + proxy HTTP do core em 18121).
    // O motor nasce apontando para o relay; trocar de metodo com o app aberto pede
    // reiniciar quando o servico nasceu sem ele. Internet normal fica direto e nao sobe o core.
    try {
      await ensureWarpDisconnected(6000).catch(() => {});
      const relayPort = await startRelay();
      await syncRelayMode('direct');
      setProxyEnv(env, 'http://127.0.0.1:' + relayPort);
      psiphonProxyState = { ready: true, error: '', port: 0 };
      const systemChosen = !!(warpController && typeof warpController.systemMode === 'function' && warpController.systemMode());
      if (!systemChosen) {
        const p = ensurePsiphonProxyMode();
        p.catch(() => {}); // evita unhandled rejection
        try {
          await Promise.race([
            p,
            new Promise((_, rej) => setTimeout(() => rej(new Error('psiphon connect timeout')), 6000))
          ]);
        } catch (error) {
          if (relayState.mode !== 'warp') {
            setRelayMode('direct');
            psiphonProxyState = { ...psiphonProxyState, ready: false, error: error?.message || String(error), port: 0 };
          }
        }
      }
    } catch (error) {
      psiphonProxyState = { ready: false, error: error?.message || String(error), port: 0 };
    }
  } else if (opts.ipMethod === 'custom') {
    // Metodo proprio: o WARP nao pode ficar conectado em segundo plano disputando a rota
    // com a VPN/ferramenta do operador; o relay nem entra no env deste metodo.
    try { await ensureWarpDisconnected(6000); } catch {}
  }
  return { paths, env, warpProxy: { ...warpProxyState }, psiphonProxy: { ...psiphonProxyState } };
}

async function status(overrides) {
  const merged = { ...readIpOptions(), ...(overrides && typeof overrides === 'object' ? overrides : {}) };
  const result = await active(merged).status();
  const autoWarp = merged.ipMethod === 'auto' && result && result.Method === 'warp';
  if ((merged.ipMethod === 'warp' || autoWarp) && warpProxyState.error && !warpProxyState.ready && !result.Connected) {
    return { ...result, Reason: 'start-failed', Message: warpProxyState.error };
  }
  if (merged.ipMethod === 'psiphon' && result && result.Method === 'psiphon' && psiphonProxyState.error && !psiphonProxyState.ready && !result.Connected) {
    return { ...result, Reason: 'start-failed', Message: psiphonProxyState.error };
  }
  return result;
}

async function rotate(overrides) {
  const options = { ...readIpOptions(), ...(overrides || {}) };
  const result = await active(options).rotate();
  const rotatedWarp = result && result.Method === 'warp';
  if ((options.ipMethod === 'warp' || (options.ipMethod === 'auto' && rotatedWarp)) && result && result.Connected) {
    try {
      const port = await ensureWarpProxyMode();
      if (port) await syncRelayMode('warp', port);
    } catch {}
  }
  if (options.ipMethod === 'psiphon' && result && result.Method === 'psiphon' && result.Connected) {
    try {
      const port = Number(result.ProxyPort) || psiphonLib.PSIPHON_HTTP;
      await syncRelayMode('warp', port);
      psiphonProxyState = { ready: true, error: '', port };
    } catch {}
  }
  return result;
}

function isSystemMode() {
  try { return !!(warpController && typeof warpController.systemMode === 'function' && warpController.systemMode()); } catch { return false; }
}

async function useSystem(overrides) {
  const options = { ...readIpOptions(), ...(overrides || {}) };
  const previousMode = relayState.mode;
  const previousUpstream = relayState.upstream;
  const viaRelay = options.ipMethod === 'warp' || options.ipMethod === 'auto' || options.ipMethod === 'psiphon';
  if (viaRelay) {
    systemRequested = true;
    await syncRelayMode('direct');
  }
  try {
    const result = await active(options).useSystem();
    // Reforca o direto depois da desconexao: o disconnect leva alguns segundos e uma ordem
    // atrasada nao pode deixar o relay em 'warp' apontando para uma porta morta.
    if (viaRelay) await syncRelayMode('direct');
    return result;
  } catch (error) {
    if (viaRelay && previousMode === 'warp' && previousUpstream > 0) {
      systemRequested = false;
      await syncRelayMode('warp', previousUpstream);
    }
    throw error;
  } finally {
    systemRequested = false;
  }
}

module.exports = {
  prepare,
  removeLegacyProxy,
  configure,
  readIpOptions,
  setProxyEnv,
  parseWarpProxyPort,
  ensureWarpProxyMode,
  ensureWarpDisconnected,
  leaveWarp,
  psiphonProxyAllowed,
  ensurePsiphonProxyMode,
  leavePsiphon,
  clearSystemMode,
  startRelay,
  setRelayMode,
  syncRelayMode,
  relayInfo,
  isSystemMode,
  status,
  rotate,
  useSystem
};
