const net = require('node:net');
const http = require('node:http');
const { initialize, resolvePaths, environment } = require('./paths.cjs');
const createSettings = require('./agents-settings.cjs');
const warpLib = require('./warp.cjs');
const vpnLib = require('./vpn.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];
const WARP_PROXY_PORT = 40000;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let warpController = null;
let vpnController = null;
let configDir = '';
let warpProxyState = { ready: false, error: '', port: 0 };
let ipOptions = { ipMethod: 'warp', ipCommand: '', ipRestore: '', effort: 'auto' };

// Relay HTTP local entre o motor e a saida escolhida. O motor nasce com HTTP_PROXY
// apontando para ca (o env nao muda em tempo de execucao); em modo 'warp' o relay
// encaminha para o proxy HTTP do WARP e em modo 'direct' conecta direto no destino.
// Assim "Internet normal" funciona na hora, sem reiniciar o Archive Code, e "Rotacionar
// IP" volta o relay para o WARP sem reiniciar o motor.
let relayState = { server: null, port: 0, mode: 'direct', upstream: 0 };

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

function startRelay() {
  if (relayState.server) return Promise.resolve(relayState.port);
  return new Promise((resolve, reject) => {
    const server = http.createServer(relayRequest);
    server.on('connect', relayConnect);
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      server.on('error', () => {});
      server.unref();
      relayState.server = server;
      relayState.port = server.address().port;
      resolve(relayState.port);
    });
  });
}

function setRelayMode(mode, upstreamPort) {
  if (mode === 'warp') {
    if (Number(upstreamPort) > 0) relayState.upstream = Number(upstreamPort);
    relayState.mode = relayState.upstream > 0 ? 'warp' : 'direct';
  } else {
    relayState.mode = 'direct';
  }
  return { ...relayState, server: undefined };
}

function relayInfo() {
  return { port: relayState.port, mode: relayState.mode, upstream: relayState.upstream };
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
  return warp();
}

function configure(profile, options = {}) {
  configDir = options.config || configDir;
  if (options.ipOptions) Object.assign(ipOptions, options.ipOptions);
  warpController = warpLib.createController({ profile, ipOptions: () => readIpOptions() });
  vpnController = vpnLib.createVpnController({ warp: warpController, findWarpExe: () => warpLib.findWarpCli() });
  warpProxyState = { ready: false, error: '', port: 0 };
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

// Garante o WARP em modo proxy HTTP local e devolve a porta que o relay usa para sair
// pelo tunel. O WARP em modo proxy sobe para quem entra pelo proxy; a sonda e a rotacao
// do warp.cjs tambem entram por ele. Uma unica chamada em voo: boot e prepare compartilham
// a mesma tentativa em vez de disparar dois `mode proxy`/`connect` em paralelo.
let warpProxyPending = null;

function ensureWarpProxyMode(deps = {}) {
  if (warpProxyPending) return warpProxyPending;
  const attempt = (async () => {
    try {
      if (warpController && typeof warpController.systemMode === 'function' && warpController.systemMode()) return 0;
    } catch {}
    const run = deps.run || (args => warpLib.run(args));
    const connected = deps.connected || warpConnectedNow;
    const waitConnected = deps.waitConnected || waitWarpConnected;
    const waitPort = deps.waitPort || waitPortOpen;
    let settings = await run(['settings']);
    let port = parseWarpProxyPort(settings);
    let switched = false;
    if (!port) {
      await run(['mode', 'proxy']);
      switched = true;
      port = parseWarpProxyPort(await run(['settings']));
    }
    if (!port) {
      await run(['proxy', 'port', String(WARP_PROXY_PORT)]);
      port = parseWarpProxyPort(await run(['settings'])) || WARP_PROXY_PORT;
    }
    if (!(await connected())) {
      try { await run(['connect']); } catch {}
      if (!(await waitConnected(true, 12000))) throw Error('O proxy local do Cloudflare WARP não conectou.');
    }
    if (!(await waitPort(port, switched ? 5000 : 7000))) {
      // Troca de modo com a conexao antiga de pe: reinicia para o proxy subir.
      try { await run(['disconnect']); } catch {}
      await waitConnected(false, 6000);
      try { await run(['connect']); } catch {}
      if (!(await waitConnected(true, 12000))) throw Error('O proxy local do Cloudflare WARP não conectou.');
      if (!(await waitPort(port, 8000))) throw Error('O proxy HTTP do Cloudflare WARP não abriu a porta ' + port + '.');
    }
    setRelayMode('warp', port);
    warpProxyState = { ready: true, error: '', port };
    return port;
  })();
  const pending = attempt.catch(error => {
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
  if (opts.ipMethod === 'warp') {
    // O motor sempre recebe o relay local no env; o relay comeca em 'direct' para o app
    // funcionar mesmo sem WARP e passa a 'warp' quando o proxy do WARP responde. Se o
    // operador escolheu Internet normal (systemMode), o relay fica direto e o WARP nao
    // reconecta sozinho no proximo boot.
    try {
      const relayPort = await startRelay();
      setRelayMode('direct');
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
      }
    } catch (error) {
      warpProxyState = { ready: false, error: error?.message || String(error), port: 0 };
    }
  }
  return { paths, env, warpProxy: { ...warpProxyState } };
}

async function status(overrides) {
  const merged = { ...readIpOptions(), ...(overrides && typeof overrides === 'object' ? overrides : {}) };
  const result = await active(merged).status();
  if (merged.ipMethod === 'warp' && warpProxyState.error && !warpProxyState.ready && !result.Connected) {
    return { ...result, Reason: 'start-failed', Message: warpProxyState.error };
  }
  return result;
}

async function rotate(overrides) {
  const options = { ...readIpOptions(), ...(overrides || {}) };
  const result = await active(options).rotate();
  if (options.ipMethod === 'warp' && result && result.Connected) {
    if (!(relayState.mode === 'warp' && relayState.upstream > 0)) {
      try {
        const port = await ensureWarpProxyMode();
        if (port) setRelayMode('warp', port);
      } catch {}
    }
  }
  return result;
}

async function useSystem(overrides) {
  const options = { ...readIpOptions(), ...(overrides || {}) };
  const previousMode = relayState.mode;
  if (options.ipMethod === 'warp') setRelayMode('direct');
  try {
    return await active(options).useSystem();
  } catch (error) {
    if (options.ipMethod === 'warp' && previousMode === 'warp' && relayState.upstream > 0) setRelayMode('warp');
    throw error;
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
  startRelay,
  setRelayMode,
  relayInfo,
  status,
  rotate,
  useSystem
};
