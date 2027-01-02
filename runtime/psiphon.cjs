// Psiphon como metodo de saida do Archive Code: escreve um JSON de configuracao com os
// valores publicos de bootstrap da rede, sobe psiphon-tunnel-core.exe e usa o proxy HTTP
// local que ele abre em 127.0.0.1:18121. Portado do modulo `studio/psiphon.cjs` do
// Combo2X (que veio do `engine/psiphon.rs` do OpenCode Infinite Rune), adaptado aos
// caminhos e ao estado do Archive: binario em runtime/bin, dados e estado na pasta de
// configuracao do Archive.
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn, execFile, execFileSync } = require('node:child_process');

const PSIPHON_HTTP = 18121;
const TRACE = 'https://www.cloudflare.com/cdn-cgi/trace';
const IPIFY = 'https://api.ipify.org';

const CLIENT_VERSION = '45';
const PROPAGATION_CHANNEL_ID = '92AACC5BABE0944C';
const SPONSOR_ID = '1BC527D3D09985CF';
const REMOTE_SERVER_LIST_SIGNATURE_PUBLIC_KEY =
  'MIICIDANBgkqhkiG9w0BAQEFAAOCAg0AMIICCAKCAgEAt7Ls+/39r+T6zNW7GiVpJfzq/xvL9SBH5rIFnk0RXYEYavax3WS6HOD35eTAqn8AniOwiH+DOkvgSKF2caqk/y1dfq47Pdymtwzp9ikpB1C5OfAysXzBiwVJlCdajBKvBZDerV1cMvRzCKvKwRmvDmHgphQQ7WfXIGbRbmmk6opMBh3roE42KcotLFtqp0RRwLtcBRNtCdsrVsjiI1Lqz/lH+T61sGjSjQ3CHMuZYSQJZo/KrvzgQXpkaCTdbObxHqb6/+i1qaVOfEsvjoiyzTxJADvSytVtcTjijhPEV6XskJVHE1Zgl+7rATr/pDQkw6DPCNBS1+Y6fy7GstZALQXwEDN/qhQI9kWkHijT8ns+i1vGg00Mk/6J75arLhqcodWsdeG/M/moWgqQAnlZAGVtJI1OgeF5fsPpXu4kctOfuZlGjVZXQNW34aOzm8r8S0eVZitPlbhcPiR4gT/aSMz/wd8lZlzZYsje/Jr8u/YtlwjjreZrGRmG8KMOzukV3lLmMppXFMvl4bxv6YFEmIuTsOhbLTwFgh7KYNjodLj/LsqRVfwz31PgWQFTEPICV7GCvgVlPRxnofqKSjgTWI4mxDhBpVcATvaoBl1L/6WLbFvBsoAUBItWwctO2xalKxF5szhGm8lccoc5MZr8kfE0uxMgsxz4er68iCID+rsCAQM=';
const SERVER_ENTRY_SIGNATURE_PUBLIC_KEY = 'sHuUVTWaRyh5pZwy4UguSgkwmBe0EHtJJkoF5WrxmvA=';

// URLs da lista de servidores remota sao base64 (valores de bootstrap do cliente publico).
const REMOTE_SERVER_LIST_URLS = [
  ['aHR0cHM6Ly9zMy5hbWF6b25hd3MuY29tL3BzaXBob24vd2ViL21qcjQtcDIzci1wdXdsL3NlcnZlcl9saXN0X2NvbXByZXNzZWQ=', 0, false],
  ['aHR0cHM6Ly93d3cucmFjZWVnZ3V4ZGFzLmNvbS93ZWIvbWpyNC1wMjNyLXB1d2wvc2VydmVyX2xpc3RfY29tcHJlc3NlZA==', 2, true],
  ['aHR0cHM6Ly93d3cuc3lzdGVtc2FmYXJpdW5pdmVyc2l0eWRlYnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9zZXJ2ZXJfbGlzdF9jb21wcmVzc2Vk', 2, true],
  ['aHR0cHM6Ly93d3cuYmxvZ3NmbWNhbmNlcmNpdGl6ZW4uY29tL3dlYi9tanI0LXAyM3ItcHV3bC9zZXJ2ZXJfbGlzdF9jb21wcmVzc2Vk', 2, true]
];

const OBFUSCATED_SERVER_LIST_ROOT_URLS = [
  ['aHR0cHM6Ly9zMy5hbWF6b25hd3MuY29tL3BzaXBob24vd2ViL21qcjQtcDIzci1wdXdsL29zbA==', 0, false],
  ['aHR0cHM6Ly93d3cucmFjZWVnZ3V4ZGFzLmNvbS93ZWIvbWpyNC1wMjNyLXB1d2wvb3Ns', 2, true],
  ['aHR0cHM6Ly93d3cuc3lzdGVtc2FmYXJpdW5pdmVyc2l0eWRlYnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9vc2w=', 2, true],
  ['aHR0cHM6Ly93d3cuYmxvZ3NmbWNhbmNlcmNpdGl6ZW4uY29tL3dlYi9tanI0LXAyM3ItcHV3bC9vc2w=', 2, true]
];

// Regioes que a rede publica oferece. A rotacao anda por esta lista; uma regiao que a
// rede recusa cai para "melhor servidor disponivel" em vez de ficar morta.
const REGIONS = [
  'AT', 'AU', 'BE', 'BR', 'CA', 'CH', 'CZ', 'DE', 'DK', 'ES', 'FI', 'FR', 'GB', 'HK', 'IE', 'IN',
  'IT', 'JP', 'KR', 'MX', 'NL', 'NO', 'NZ', 'PL', 'RO', 'RS', 'SE', 'SG', 'SK', 'US', 'ZA'
];

let activePsiphonProc = null;
let appPortActive = 0;
let inFlight = null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function binaryName(name, platform = process.platform) {
  return platform === 'win32' ? name + '.exe' : name;
}

function urlEntries(list) {
  return list.map(([URL, OnlyAfterAttempts, SkipVerify]) => ({ URL, OnlyAfterAttempts, SkipVerify }));
}

function buildPsiphonConfig({ region = '', dataDir, configPath = '' } = {}) {
  if (!dataDir) throw new Error('Diretorio de dados do Psiphon e obrigatorio.');
  const config = {
    ClientPlatform: 'Windows',
    ClientVersion: CLIENT_VERSION,
    PropagationChannelId: PROPAGATION_CHANNEL_ID,
    SponsorId: SPONSOR_ID,
    RemoteServerListURLs: urlEntries(REMOTE_SERVER_LIST_URLS),
    ObfuscatedServerListRootURLs: urlEntries(OBFUSCATED_SERVER_LIST_ROOT_URLS),
    RemoteServerListSignaturePublicKey: REMOTE_SERVER_LIST_SIGNATURE_PUBLIC_KEY,
    ServerEntrySignaturePublicKey: SERVER_ENTRY_SIGNATURE_PUBLIC_KEY,
    DataRootDirectory: dataDir,
    EmitDiagnosticNotices: true,
    UseIndistinguishableTLS: true,
    DisableTactics: false,
    LocalHttpProxyPort: PSIPHON_HTTP,
    DisableLocalHttpProxy: false,
    LocalSocksProxyPort: 0,
    DisableLocalSocksProxy: true
  };
  const clean = String(region || '').trim().toUpperCase();
  if (clean) config.EgressRegion = clean;
  return { config, path: configPath };
}

function parseAppPort(text) {
  const key = 'http=127.0.0.1:';
  const raw = String(text || '');
  const at = raw.indexOf(key);
  if (at < 0) return 0;
  const rest = raw.slice(at + key.length);
  const digits = rest.split(/[^0-9]/)[0] || '';
  const port = Number(digits);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : 0;
}

function canConnect(port, timeoutMs = 150) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: '127.0.0.1', port });
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch {}
      resolve(ok);
    };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

// O aplicativo oficial do Psiphon (quando esta aberto) publica a porta do proxy HTTP dele
// no registro; nesse caso o Archive usa esse proxy em vez de subir um core proprio.
async function findAppPort({ query = defaultRegQuery, connect = canConnect, platform = process.platform } = {}) {
  if (platform !== 'win32') return 0;
  let out = '';
  try {
    out = query();
  } catch {
    return 0;
  }
  const port = parseAppPort(out);
  if (!port) return 0;
  return (await connect(port)) ? port : 0;
}

function defaultRegQuery() {
  return execFileSync('reg', ['query', 'HKCU\\Software\\Psiphon3', '/v', 'PsiphonProxyInfo'], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 3000,
    stdio: ['ignore', 'pipe', 'ignore']
  });
}

function findCoreExe({ env = process.env, platform = process.platform, exists = fs.existsSync, pathEnv = env.PATH || env.Path || '' } = {}) {
  const fromEnv = env.ARCHIVE_PSIPHON_CORE ? path.resolve(env.ARCHIVE_PSIPHON_CORE) : '';
  if (fromEnv && exists(fromEnv)) return fromEnv;

  const names = platform === 'win32' ? ['psiphon-tunnel-core.exe'] : ['psiphon-tunnel-core', 'psiphon-tunnel-core.exe'];
  // runtime/bin da instalacao (__dirname e <install>/runtime, tanto no app quanto no
  // daemon AutoWARP), resources/bin do Electron e a instalacao padrao do Archive.
  const resourceDirs = [
    path.join(__dirname, 'bin'),
    path.join(__dirname, '..', 'resources', 'bin'),
    typeof process.resourcesPath === 'string' ? path.join(process.resourcesPath, 'bin') : '',
    env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'Programs', 'ArchiveOpencode', 'runtime', 'bin') : ''
  ].filter(Boolean);
  for (const dir of resourceDirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (exists(candidate)) return candidate;
    }
  }

  if (platform === 'win32') {
    const installed = [
      'C:\\Program Files\\Psiphon3\\psiphon-tunnel-core.exe',
      'C:\\Program Files (x86)\\Psiphon3\\psiphon-tunnel-core.exe'
    ];
    if (env.LOCALAPPDATA) {
      installed.push(path.join(env.LOCALAPPDATA, 'Programs', 'Psiphon3', 'psiphon-tunnel-core.exe'));
      installed.push(path.join(env.LOCALAPPDATA, 'Programs', 'Psiphon3', 'bin', 'psiphon-tunnel-core.exe'));
    }
    const found = installed.find((candidate) => exists(candidate));
    if (found) return found;
  }

  for (const dir of String(pathEnv).split(path.delimiter).filter(Boolean)) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (exists(candidate)) return candidate;
    }
  }
  return '';
}

// userData e a pasta de configuracao do Archive: dados do core em <userData>/psiphon,
// config em <userData>/psiphon.config.json e estado da ultima regiao/IP em
// <userData>/psiphon-state.json.
function writeConfig({ region = '', userData }) {
  if (!userData) throw new Error('Pasta de dados do Archive nao informada.');
  const dataDir = path.join(userData, 'psiphon');
  const configPath = path.join(userData, 'psiphon.config.json');
  fs.mkdirSync(dataDir, { recursive: true });
  const built = buildPsiphonConfig({ region, dataDir, configPath });
  fs.writeFileSync(configPath, JSON.stringify(built.config), 'utf8');
  return configPath;
}

function proxyUrlFor(port = appPortActive || PSIPHON_HTTP) {
  return 'http://127.0.0.1:' + port;
}

function curlArgs(proxyUrl, target, secs) {
  return ['-q', '-s', '-m', String(secs), '--noproxy', '', '-x', proxyUrl, target];
}

function curlEnv(env = process.env) {
  // NO_PROXY/HTTP_PROXY herdados (do relay ou de outro metodo) nao podem decidir como
  // esta sonda chega ao proxy do Psiphon: -x e a rota explicita.
  const clean = { ...env };
  for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy']) {
    delete clean[key];
  }
  return clean;
}

function runCurl(args, timeoutMs, env = process.env) {
  return new Promise((resolve) => {
    execFile(
      binaryName('curl'),
      args,
      { windowsHide: true, timeout: timeoutMs, maxBuffer: 262144, env: curlEnv(env) },
      (error, stdout) => {
        resolve({ ok: !error, out: String(stdout || '') });
      }
    );
  });
}

async function traceThroughProxy(proxyUrl, { secs = 10, timeoutMs = 15000 } = {}) {
  const trace = await runCurl(curlArgs(proxyUrl, TRACE, secs), timeoutMs);
  if (trace.ok) {
    const ip = /^ip=([^\r\n]+)$/m.exec(trace.out)?.[1]?.trim() || '';
    if (net.isIP(ip)) return ip;
  }
  const ipify = await runCurl(curlArgs(proxyUrl, IPIFY, secs), timeoutMs);
  const bare = ipify.out.trim();
  return ipify.ok && net.isIP(bare) ? bare : '';
}

function spawnCore(exe, configPath, { spawnImpl = spawn, env = process.env } = {}) {
  // O core precisa chegar a rede do Psiphon direto, nunca pelo proxy herdado do
  // launcher (relay/WARP): isso rotearia o tunel para dentro dele mesmo.
  const cleanEnv = { ...env };
  for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) {
    delete cleanEnv[key];
  }
  return spawnImpl(exe, ['-config', configPath, '-formatNotices'], {
    env: cleanEnv,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'ignore']
  });
}

function processImage(pid) {
  try {
    const out = execFileSync('tasklist', ['/FI', 'PID eq ' + pid, '/FO', 'CSV', '/NH'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 3000
    });
    const first = (out.split(/\r?\n/)[0] || '').trim().replace(/^"/, '');
    return (first.split('"')[0] || '').toLowerCase();
  } catch {
    return '';
  }
}

// Libera 127.0.0.1:18121 so de um processo chamado psiphon. Qualquer outro dono da porta
// e de outra coisa e fica intocado (mesma regra do kill_lingering do Rune).
function killLingering({ port = PSIPHON_HTTP, platform = process.platform } = {}) {
  if (platform !== 'win32') return;
  let out = '';
  try {
    out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
  } catch {
    return;
  }
  const needle = '127.0.0.1:' + port;
  for (const line of out.split(/\r?\n/)) {
    if (!line.includes(needle) || !line.includes('LISTENING')) continue;
    const parts = line.trim().split(/\s+/);
    const pid = parts[parts.length - 1];
    if (!pid || pid === '0') continue;
    if (!processImage(pid).includes('psiphon')) continue;
    try {
      execFileSync('taskkill', ['/PID', pid, '/F', '/T'], { windowsHide: true, timeout: 5000 });
    } catch {}
  }
}

async function stopPsiphon({ killLingering: cleanLingering = true, platform = process.platform } = {}) {
  const child = activePsiphonProc;
  activePsiphonProc = null;
  if (child) {
    try {
      if (child.exitCode === null || child.exitCode === undefined) child.kill();
    } catch {}
  }
  if (cleanLingering) {
    try { killLingering({ platform }); } catch {}
  }
  // A porta emprestada do app oficial so continua valida enquanto o app responde.
  if (appPortActive) {
    const alive = platform === 'win32' ? await findAppPort({ platform }) : 0;
    if (!alive) appPortActive = 0;
  }
}

function stopPsiphonChild() {
  const child = activePsiphonProc;
  activePsiphonProc = null;
  if (child) {
    try {
      if (child.exitCode === null || child.exitCode === undefined) child.kill();
    } catch {}
  }
}

function listening(port = PSIPHON_HTTP) {
  return canConnect(port, 150);
}

async function startPsiphon({
  region = '',
  userData = '',
  waitMs = 60000,
  probeIntervalMs = 2000,
  sleep = wait,
  getIp,
  spawnImpl,
  env,
  coreExe,
  appPort = findAppPort,
  connect = canConnect,
  platform = process.platform,
  trace = traceThroughProxy
} = {}) {
  const wanted = String(region || '').trim().toUpperCase();
  const probe = async (port) => {
    const url = 'http://127.0.0.1:' + port;
    if (typeof getIp === 'function') return (await getIp(url).catch(() => '')) || '';
    return trace(url).catch(() => '');
  };

  if (platform === 'win32' && typeof appPort === 'function') {
    const borrowed = await appPort().catch(() => 0);
    if (borrowed) {
      appPortActive = borrowed;
      const ip = await probe(borrowed);
      if (ip) {
        await stopPsiphon({ platform });
        return {
          ok: true,
          ip,
          proxyUrl: 'http://127.0.0.1:' + borrowed,
          region: '',
          source: 'app',
          message: 'Psiphon conectado pelo aplicativo Psiphon'
        };
      }
    }
  }
  appPortActive = 0;

  if (await connect(PSIPHON_HTTP)) {
    const existing = await probe(PSIPHON_HTTP);
    if (existing) {
      return {
        ok: true,
        ip: existing,
        proxyUrl: proxyUrlFor(PSIPHON_HTTP),
        region: '',
        source: 'existing',
        message: 'Psiphon ja esta ativo'
      };
    }
  }

  await stopPsiphon({ platform });

  const exe = coreExe || findCoreExe({ platform });
  if (!exe || !fs.existsSync(exe)) {
    return {
      ok: false,
      retryable: false,
      message:
        'Psiphon nao esta disponivel: coloque psiphon-tunnel-core.exe em runtime\\bin da instalacao do Archive Code, no PATH, instale o app Psiphon ou defina ARCHIVE_PSIPHON_CORE.'
    };
  }
  if (!userData) return { ok: false, retryable: false, message: 'Pasta de dados do Archive nao informada para o Psiphon.' };

  let configPath;
  try {
    configPath = writeConfig({ region: wanted, userData });
  } catch (error) {
    return { ok: false, retryable: false, message: 'Configuracao do Psiphon: ' + (error?.message || error) };
  }

  let child;
  try {
    child = spawnCore(exe, configPath, { spawnImpl, env });
  } catch (error) {
    return { ok: false, retryable: false, message: 'Psiphon nao pode iniciar: ' + (error?.message || error) };
  }
  activePsiphonProc = child;
  let exited = false;
  let spawnError = '';
  if (typeof child.once === 'function') {
    child.once('exit', () => {
      exited = true;
      if (activePsiphonProc === child) activePsiphonProc = null;
    });
    child.once('error', (error) => {
      spawnError = String(error?.message || error);
      if (activePsiphonProc === child) activePsiphonProc = null;
    });
  }
  if (typeof child.unref === 'function') child.unref();

  const started = Date.now();
  const deadline = started + Math.max(1, waitMs);
  let lastProbe = 0;
  while (Date.now() < deadline) {
    if (spawnError) {
      await stopPsiphon({ platform });
      return { ok: false, retryable: false, message: 'Psiphon nao pode iniciar: ' + spawnError };
    }
    if (exited || (typeof child.exitCode === 'number' && child.exitCode !== null)) {
      activePsiphonProc = null;
      await stopPsiphon({ platform });
      return { ok: false, retryable: true, message: 'Psiphon encerrou antes de conectar.' };
    }
    if (Date.now() - lastProbe >= probeIntervalMs && (await connect(PSIPHON_HTTP))) {
      lastProbe = Date.now();
      const ip = await probe(PSIPHON_HTTP);
      if (ip) {
        const suffix = wanted ? ' (' + wanted + ')' : '';
        return {
          ok: true,
          ip,
          proxyUrl: proxyUrlFor(PSIPHON_HTTP),
          region: wanted,
          source: 'core',
          message: 'Psiphon conectado' + suffix
        };
      }
    }
    await sleep(400);
  }

  await stopPsiphon({ platform });
  return { ok: false, retryable: true, message: 'Psiphon nao conectou em ' + Math.round(waitMs / 1000) + ' s.' };
}

function nextRegion({ previous = '', country = '', random = Math.random } = {}) {
  const configured = String(country || '').trim().toUpperCase();
  if (configured) return configured;
  const prev = String(previous || '').trim().toUpperCase();
  const pool = REGIONS.filter((region) => region !== prev);
  if (!pool.length) return '';
  const idx = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[idx];
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function statePath(userData) {
  return path.join(userData, 'psiphon-state.json');
}

function readPsiphonState(userData) {
  if (!userData) return null;
  return readJson(statePath(userData));
}

function writePsiphonState(userData, state) {
  if (!userData) return null;
  try {
    const file = statePath(userData);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const value = { ...state, updatedAt: new Date().toISOString() };
    fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8');
    return value;
  } catch {
    return null;
  }
}

function psiphonAvailable(options = {}) {
  return Boolean(findCoreExe(options));
}

module.exports = {
  PSIPHON_HTTP,
  TRACE,
  IPIFY,
  CLIENT_VERSION,
  PROPAGATION_CHANNEL_ID,
  SPONSOR_ID,
  REMOTE_SERVER_LIST_SIGNATURE_PUBLIC_KEY,
  SERVER_ENTRY_SIGNATURE_PUBLIC_KEY,
  REMOTE_SERVER_LIST_URLS,
  OBFUSCATED_SERVER_LIST_ROOT_URLS,
  REGIONS,
  urlEntries,
  buildPsiphonConfig,
  parseAppPort,
  canConnect,
  findAppPort,
  findCoreExe,
  writeConfig,
  traceThroughProxy,
  spawnCore,
  killLingering,
  stopPsiphon,
  stopPsiphonChild,
  listening,
  startPsiphon,
  nextRegion,
  readPsiphonState,
  writePsiphonState,
  psiphonAvailable
};
