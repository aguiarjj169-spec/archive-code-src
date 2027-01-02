// Troca de IP do Archive Code: VPN universal detectada (auto, padrao), Cloudflare WARP ou
// comando proprio.
// - auto/warp: Cloudflare WARP instalado. Estrategias em ordem: reconnect, rotate-keys,
//   registration new (nunca `registration delete`: apagar o registro derruba a sessao e
//   desloga o cliente) e endpoints MASQUE alternativos. Cada estrategia reconecta
//   (disconnect/connect) e confirma o IP novo pela sonda cdn-cgi/trace. So conta como IP novo
//   o endereco que muda o prefixo /64 (IPv6) ou o proprio IPv4 e que nao esta na lista de
//   vistos/queimados (warp-burned.json): reconectar no mesmo /64 troca so o sufixo e o gateway
//   continua tratando como o mesmo IP queimado. Nesse caso a rotacao segue para a proxima
//   estrategia. Se o registro sumir (MissingRegistration), a recuperacao cria um registro novo
//   com `registration new`, restaura o proxy local e reconecta — sem nunca apagar registro.
//   Se nenhuma estrategia mudar o prefixo, o retorno e Reason: 'unchanged' (nunca 'ok'), para
//   quem chamou insistir em vez de mandar a continuacao pelo mesmo IP queimado.
// - custom: o operador configura um comando (ipCommand) que troca o IP na ferramenta dele e,
//   opcionalmente, um comando de restauracao (ipRestore) executado depois da troca e no uso da
//   internet normal. O IP novo e confirmado pela mesma sonda.
// A sonda do gateway OpenCode (defaultProbe) e so diagnostico: nunca bloqueia a troca.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const tls = require('node:tls');
const { execFile, exec, spawnSync } = require('node:child_process');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const TRACE_URL = 'https://www.cloudflare.com/cdn-cgi/trace';
const GATEWAY_URL = 'https://opencode.ai/inference/openai/v1/chat/completions';
const PROBE_MODEL = 'deepseek-v4.1-flash-free';
// Endpoints MASQUE que conectam no pool atual (GRU). Sempre restaurados com `tunnel endpoint reset`.
// OBSERVADO em 2026-12-21 (warp-lab.cjs / warp-token-lab.cjs).
const ROTATION_ENDPOINTS = [
  '162.159.198.3:443',
  '162.159.198.4:443',
  '162.159.198.5:443',
  '162.159.198.6:443',
  '162.159.198.7:443',
  '162.159.198.8:443',
  '162.159.199.2:443'
];
const RECENT_MS = 6 * 60 * 60 * 1000;
const BURN_MS = 12 * 60 * 60 * 1000;
const IP_METHODS = ['auto', 'warp', 'psiphon', 'custom'];
// Orcamento da rotacao inteira no WARP: passou disso, para de tentar estrategias.
const ROTATE_BUDGET_MS = 42000;
const TRACE_ATTEMPTS = 4;
const TRACE_RETRY_MS = 400;
const DISCONNECT_WAIT_MS = 6000;
const CONNECT_WAIT_MS = 12000;
const STATUS_POLL_MS = 350;
const CUSTOM_WAIT_MS = 15000;
const CUSTOM_POLL_MS = 600;

function defaultProfile() {
  if (process.platform !== 'win32') {
    const share = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    return process.env.ARCHIVE_PROFILE_ROOT || path.join(share, 'ai.archive.desktop');
  }
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return process.env.ARCHIVE_PROFILE_ROOT || path.join(appData, 'ai.archive.desktop');
}

function exists(file) {
  try { return !!file && fs.existsSync(file); } catch { return false; }
}

// Descobre o warp-cli.exe em qualquer PC: override por variavel de ambiente, Program Files
// (64, 32 e WOW64), LocalAppData\Cloudflare e, por ultimo, o PATH (where warp-cli.exe).
function findWarpCli() {
  const env = process.env.ARCHIVE_WARP_CLI || process.env.WARP_CLI_BIN || '';
  if (exists(env)) return env;
  if (process.platform !== 'win32') {
    return ['/usr/bin/warp-cli', '/usr/local/bin/warp-cli', '/opt/cloudflare-warp/bin/warp-cli'].find(exists) || '';
  }
  const roots = [
    process.env.ProgramW6432,
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs') : '',
    process.env.LOCALAPPDATA
  ].filter(Boolean);
  const candidates = [...new Set(roots.map(root => path.join(root, 'Cloudflare', 'Cloudflare WARP', 'warp-cli.exe')))];
  const found = candidates.find(exists);
  if (found) return found;
  try {
    const r = spawnSync('where.exe', ['warp-cli.exe'], { windowsHide: true, encoding: 'utf8', timeout: 4000 });
    if (r.status === 0 && r.stdout) {
      const line = r.stdout.split(/\r?\n/).map(s => s.trim()).find(Boolean);
      if (exists(line)) return line;
    }
  } catch {}
  return '';
}

function executable() {
  const file = findWarpCli();
  if (!file) throw Error('Cloudflare WARP não está instalado. Instale o cliente oficial da Cloudflare ou escolha o método por comando próprio nas Configurações.');
  return file;
}

function runOnce(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: 15000, maxBuffer: 256000 }, (error, stdout, stderr) => {
      if (error) return reject(Error((stderr || stdout || error.message).trim()));
      resolve(stdout.trim());
    });
  });
}

// Versoes antigas do warp-cli recusam a flag global --no-ansi ("unexpected argument" /
// "unrecognized"). Nesse caso repete o comando sem a flag.
async function run(args) {
  const file = executable();
  try {
    return await runOnce(file, ['--no-ansi', ...args]);
  } catch (error) {
    const detail = String(error?.message || '');
    if (/unrecognized|unknown|invalid option|unexpected argument|unexpected value|usage:/i.test(detail)) {
      return runOnce(file, args);
    }
    throw error;
  }
}

// Subcomandos que so existem em versoes novas do WARP (rotate-keys, tunnel endpoint):
// "unrecognized subcommand" vira estrategia pulada, nao falha de rede.
function isUnsupportedCli(error) {
  return /unrecognized subcommand|unrecognized command|unknown subcommand|unknown command|invalid subcommand|no such subcommand/i.test(String(error?.message || error || ''));
}

function isMissingRegistration(error) {
  return /missing registration|not registered|registration.*(required|missing|needed|first)|no registration/i.test(String(error?.message || error || ''));
}

function runShell(commandLine, timeoutMs = 120000) {
  const line = String(commandLine || '').replace(/[\r\n]+/g, ' ').trim();
  if (!line) return Promise.reject(Error('Comando vazio.'));
  return new Promise((resolve, reject) => {
    exec(line, { windowsHide: true, timeout: timeoutMs, maxBuffer: 512 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const detail = String(stderr || stdout || error.message || '').trim().slice(-320);
        return reject(Error(detail || error.message));
      }
      resolve(String(stdout || '').trim());
    });
  });
}

function readCredential(profile) {
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch { return null; }
  const dir = path.join(profile, 'xdg', 'data', 'opencode');
  for (const name of ['opencode.db', 'opencode-local.db']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    let db;
    try {
      db = new DatabaseSync(file, { readOnly: true });
      const row = db.prepare("select value from credential where integration_id='opencode' and active=1 order by rowid desc limit 1").get();
      if (!row || !row.value) continue;
      const parsed = JSON.parse(row.value);
      if (!parsed || typeof parsed.access !== 'string' || !parsed.access) continue;
      return {
        access: parsed.access,
        org: String(parsed.metadata?.orgID || parsed.orgID || ''),
        email: String(parsed.email || parsed.metadata?.email || '')
      };
    } catch {
      // banco ausente, bloqueado ou sem a tabela: tenta o proximo
    } finally {
      try { db?.close(); } catch {}
    }
  }
  return null;
}

async function defaultProbe({ credential, request = fetch, model = PROBE_MODEL, timeoutMs = 45000 } = {}) {
  let cred = credential;
  if (typeof cred === 'function') cred = await cred();
  if (cred === undefined) return { ok: false, status: 0, reason: 'no-credential', message: 'Sem credencial OAuth do OpenCode no perfil.' };
  if (!cred || !cred.access) return { ok: false, status: 0, reason: 'no-credential', message: 'Sem credencial OAuth do OpenCode no perfil.' };
  try {
    const response = await request(GATEWAY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cred.access,
        'x-opencode-org-id': cred.org || '',
        'User-Agent': 'opencode/2.5.2'
      },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ok' }], max_tokens: 1, stream: false }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    let type = '';
    let message = '';
    try {
      const text = await response.text();
      try {
        const body = JSON.parse(text);
        type = String(body?.error?.type || body?.type || '');
        message = String(body?.error?.message || body?.message || '');
      } catch { message = String(text || '').slice(0, 200); }
    } catch {}
    const retryAfter = Math.max(0, Number(response.headers?.get?.('retry-after') || 0) || 0);
    if (response.ok) return { ok: true, status: response.status, reason: 'ok', type, retryAfter };
    if (response.status === 429) {
      // 429 (inclusive FreeUsageLimitError) e diagnosticado como rate-limit; nao bloqueia a troca.
      return { ok: false, status: 429, reason: 'rate-limit', type, message, retryAfter };
    }
    if (response.status === 401 || response.status === 403) return { ok: false, status: response.status, reason: 'auth', type, message, retryAfter };
    return { ok: false, status: response.status, reason: 'error', type, message, retryAfter };
  } catch (error) {
    return { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
  }
}

function cleanCommand(value) {
  return typeof value === 'string' ? value.replace(/[\r\n]+/g, ' ').trim().slice(0, 2000) : '';
}

// Prefixo de rede do IP: /64 para IPv6 (primeiros quatro grupos, com zeros a esquerda
// normalizados) e o proprio endereco para IPv4. O gateway gratuito trata o /64 inteiro
// como o mesmo IP; reconectar e mudar so o sufixo nao fura o limite.
function ipPrefix(address) {
  const value = String(address || '').trim().toLowerCase();
  if (!value) return '';
  if (!value.includes(':')) return value;
  const halves = value.split('::');
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
  const groups = halves.length > 1
    ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail]
    : head;
  return groups.slice(0, 4).map(group => (group || '0').replace(/^0+(?=.)/, '')).join(':');
}

function isFreshIp(candidate, previous) {
  if (!candidate) return false;
  if (!previous) return true;
  if (candidate === previous) return false;
  return ipPrefix(candidate) !== ipPrefix(previous);
}

const WARP_PROXY_PATTERN = /Mode:\s*WarpProxy on port (\d+)\s*$/mi;

function parseProxyPort(settingsText) {
  const match = WARP_PROXY_PATTERN.exec(String(settingsText || ''));
  if (!match) return 0;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65535 ? port : 0;
}

function parseTraceFields(text) {
  const fields = {};
  for (const line of String(text || '').trim().split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i > 0) fields[line.slice(0, i)] = line.slice(i + 1);
  }
  return fields;
}

// Modo proxy do Cloudflare WARP (o mesmo que o Free do Infinity usa): o warp-cli escuta
// HTTP CONNECT em 127.0.0.1:<porta> e o tunel so vale para quem passa por ele. A sonda
// entra por CONNECT + TLS; a porta vem do `warp-cli settings` (Mode: WarpProxy on port N).
function traceViaProxy(port, url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    let target;
    try { target = new URL(url); } catch (error) { reject(error); return; }
    const host = target.hostname;
    const secure = target.protocol === 'https:';
    const targetPort = Number(target.port) || (secure ? 443 : 80);
    const authority = host + ':' + targetPort;
    const sockets = [];
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const socket of sockets) { try { socket.destroy(); } catch {} }
      if (error) reject(error); else resolve(value);
    };
    const timer = setTimeout(() => finish(Error('Tempo esgotado ao verificar o IP pelo proxy do WARP.')), timeoutMs);
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'CONNECT',
      path: authority,
      headers: { Host: authority }
    });
    req.on('error', error => finish(error));
    req.on('connect', (res, socket) => {
      sockets.push(socket);
      if (res.statusCode !== 200) { finish(Error('O proxy do WARP recusou o CONNECT (HTTP ' + res.statusCode + ').')); return; }
      const stream = secure ? tls.connect({ socket, servername: host }) : socket;
      if (secure) sockets.push(stream);
      stream.on('error', error => finish(error));
      const begin = () => {
        const pathAndQuery = (target.pathname || '/') + (target.search || '');
        stream.write('GET ' + pathAndQuery + ' HTTP/1.0\r\nHost: ' + host + '\r\nUser-Agent: archive-warp\r\nAccept: */*\r\n\r\n');
      };
      if (secure) stream.once('secureConnect', begin); else begin();
      let raw = '';
      stream.on('data', chunk => { raw += chunk.toString('utf8'); });
      stream.on('end', () => {
        const split = raw.indexOf('\r\n\r\n');
        if (split < 0) { finish(Error('Resposta vazia do proxy do WARP.')); return; }
        const statusLine = raw.slice(0, raw.indexOf('\r\n'));
        const status = Number(statusLine.split(' ')[1]);
        if (status !== 200) { finish(Error('Falha ao verificar o tunel WARP pelo proxy local: HTTP ' + status)); return; }
        finish(null, raw.slice(split + 4));
      });
    });
    req.end();
  });
}

function createController({
  command = run,
  runCommand = runShell,
  sleep = delay,
  request = fetch,
  now = Date.now,
  profile = defaultProfile(),
  credential = () => readCredential(profile),
  probe,
  traceUrl = TRACE_URL,
  endpoints = ROTATION_ENDPOINTS,
  proxyTrace = traceViaProxy,
  ipOptions = null
} = {}) {
  let pending, operation;
  let lastCliError = null;
  let proxyPortCache = { at: 0, port: 0 };
  const stateFile = path.join(profile, 'warp-burned.json');

  async function warpProxyPort() {
    if (proxyPortCache.at && now() - proxyPortCache.at < 8000) return proxyPortCache.port;
    let port = 0;
    try { port = parseProxyPort(await command(['settings'])); } catch {}
    proxyPortCache = { at: now(), port };
    return port;
  }

  function currentIpOptions() {
    let value = null;
    try { value = typeof ipOptions === 'function' ? ipOptions() : ipOptions; } catch {}
    value = value && typeof value === 'object' ? value : {};
    return {
      ipMethod: IP_METHODS.includes(value.ipMethod) ? value.ipMethod : 'auto',
      ipCommand: cleanCommand(value.ipCommand),
      ipRestore: cleanCommand(value.ipRestore)
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (!raw || typeof raw !== 'object') throw Error('estado invalido');
      return {
        seen: Array.isArray(raw.seen) ? raw.seen : [],
        burned: Array.isArray(raw.burned) ? raw.burned : [],
        lastAddress: typeof raw.lastAddress === 'string' ? raw.lastAddress : '',
        systemMode: raw.systemMode === true,
        updatedAt: raw.updatedAt || ''
      };
    } catch {
      return { seen: [], burned: [], lastAddress: '', systemMode: false, updatedAt: '' };
    }
  }

  function saveState(state) {
    try {
      state.seen = state.seen.slice(-60);
      state.burned = state.burned.slice(-60);
      state.updatedAt = new Date(now()).toISOString();
      fs.mkdirSync(profile, { recursive: true });
      const body = JSON.stringify(state, null, 2);
      const tmp = stateFile + '.' + process.pid + '.tmp';
      fs.writeFileSync(tmp, body);
      try {
        fs.renameSync(tmp, stateFile);
      } catch {
        // Rename no Windows falha com EPERM quando antivirus/indexador segura o arquivo:
        // grava direto para nao perder o estado.
        try { fs.rmSync(tmp, { force: true }); } catch {}
        fs.writeFileSync(stateFile, body);
      }
    } catch {}
  }

  async function status() {
    const method = currentIpOptions().ipMethod;
    const cached = loadState();
    if (method === 'custom') {
      return {
        Mode: 'custom', Method: 'custom', Connected: true, Busy: !!pending,
        Address: cached.lastAddress || '', Reason: '', Message: 'Troca de IP por comando próprio.'
      };
    }
    // Internet normal escolhida: o relay local sai direto e o cliente WARP pode seguir
    // conectado em modo proxy (sem interceptar o trafego do sistema). O status precisa
    // refletir a escolha do operador, e nao apenas o estado do warp-cli.
    if (cached.systemMode) {
      return {
        Mode: 'system', Method: 'warp', Connected: false, Busy: !!pending,
        Address: cached.lastAddress || '', PreviousAddress: cached.lastAddress || '', Changed: false,
        Reason: '', Message: 'Internet normal ativada. O tráfego sai direto, fora do WARP.'
      };
    }
    try {
      const message = await command(['status']);
      const connected = /Status update:\s*Connected\b/i.test(message);
      return {
        Mode: connected ? 'warp' : /Status update:\s*Disconnected\b/i.test(message) ? 'system' : 'unavailable',
        Method: 'warp',
        Connected: connected,
        Busy: !!pending,
        Address: cached.lastAddress || '',
        Reason: '',
        Message: message
      };
    } catch (error) {
      return { Mode: 'unavailable', Method: 'warp', Connected: false, Busy: !!pending, Address: '', Reason: '', Message: error.message };
    }
  }

  async function traceFields() {
    let direct = null;
    let directError = null;
    try {
      const response = await request(traceUrl, { signal: AbortSignal.timeout(6000), cache: 'no-store' });
      if (!response.ok) throw Error('Falha ao verificar o túnel WARP: HTTP ' + response.status);
      direct = parseTraceFields(await response.text());
    } catch (error) {
      directError = error;
    }
    if (direct && ['on', 'plus'].includes(direct.warp)) return direct;
    const proxyPort = await warpProxyPort();
    if (proxyPort) {
      try { return parseTraceFields(await proxyTrace(proxyPort, traceUrl)); }
      catch (error) { if (direct) return direct; throw error; }
    }
    if (direct) return direct;
    throw directError || Error('Falha ao verificar o túnel WARP.');
  }

  async function trace() {
    const fields = await traceFields();
    if (!['on', 'plus'].includes(fields.warp) || !fields.ip) throw Error('A conexão ainda não está passando pelo WARP.');
    return fields.ip;
  }

  async function publicIp() {
    const fields = await traceFields();
    return typeof fields.ip === 'string' ? fields.ip : '';
  }

  async function traceRetry(attempts = TRACE_ATTEMPTS) {
    let lastError;
    for (let i = 0; i < attempts; i++) {
      try { return await trace(); } catch (error) {
        lastError = error;
        if (i + 1 < attempts) await sleep(TRACE_RETRY_MS);
      }
    }
    throw lastError || Error('Não foi possível verificar o IP do túnel WARP.');
  }

  async function isConnected() {
    try { return /Status update:\s*Connected\b/i.test(await command(['status'])); } catch { return false; }
  }

  // Uma unica reconexao por estrategia: desconecta (espera curta), conecta e aguarda o status.
  async function reconnectOnce() {
    try { await command(['disconnect']); } catch {}
    const offDeadline = now() + DISCONNECT_WAIT_MS;
    while (now() < offDeadline) {
      if (!(await isConnected())) break;
      await sleep(STATUS_POLL_MS);
    }
    try { await command(['connect']); } catch (error) { lastCliError = error; }
    const onDeadline = now() + CONNECT_WAIT_MS;
    while (now() < onDeadline) {
      if (await isConnected()) return true;
      await sleep(STATUS_POLL_MS);
    }
    return false;
  }

  async function ensureConnected() {
    try {
      if (await isConnected()) return;
      await command(['connect']);
      const deadline = now() + CONNECT_WAIT_MS;
      while (now() < deadline) {
        if (await isConnected()) return;
        await sleep(STATUS_POLL_MS);
      }
    } catch (error) { lastCliError = error; }
  }

  function rememberSeen(state, ip, reason) {
    state.seen.push({ ip, at: new Date(now()).toISOString(), reason: reason || 'seen' });
  }

  function describeProbe(probeResult) {
    return {
      Status: probeResult?.status || 0,
      Reason: probeResult?.reason || 'error',
      Type: probeResult?.type || '',
      RetryAfter: Number(probeResult?.retryAfter) || 0
    };
  }

  async function rotateWarp() {
    const state = loadState();
    const started = now();
    let previous = '';
    try { previous = await trace(); } catch { previous = state.lastAddress || ''; }
    const recentCutoff = now() - RECENT_MS;
    const burnCutoff = now() - BURN_MS;
    state.seen = state.seen.filter(entry => (Date.parse(entry.at) || 0) >= recentCutoff);
    state.burned = state.burned.filter(entry => (Date.parse(entry.at) || 0) >= burnCutoff);
    const burnedPrefixes = new Set(state.burned.map(entry => ipPrefix(entry.ip)).filter(Boolean));
    // Prefixos ja vistos nas ultimas 6h nao contam como IP novo: o pool do WARP e
    // compartilhado e reconectar pode devolver um /64 que ja gastou a cota. A rotacao
    // so entrega um prefixo que nunca apareceu na janela (ou que ja expirou).
    const seenPrefixes = new Set(state.seen.map(entry => ipPrefix(entry.ip)).filter(Boolean));
    let proxyPortBefore = 0;
    try { proxyPortBefore = await warpProxyPort(); } catch {}

    // Ordem: reconnect -> rotate-keys -> registration new -> endpoints MASQUE. Reconnect e
    // rotate-keys nao mexem no registro (nao deslogam o cliente); o registro novo fica em
    // seguida e nunca apaga o atual: `registration new` substitui o registro sem `delete`.
    // Endpoints ficam por ultimo porque `tunnel endpoint set` pode derrubar a conexao.
    const strategies = [
      { name: 'reconnect' },
      { name: 'rotate-keys' },
      { name: 'registration' },
      ...endpoints.map(endpoint => ({ name: 'endpoint', endpoint }))
    ];

    const probeFn = typeof probe === 'function'
      ? probe
      : options => defaultProbe({ credential, request, ...options });

    let endpointTouched = false;
    let attempts = 0;
    let lastIp = previous;
    let lastProbe = null;
    let lastStrategy = '';
    let networkFails = 0;
    let registrationError = null;
    let registrationRecovered = false;
    const unsupported = new Set();
    lastCliError = null;
    // Cria registro novo (sem `delete`), devolve o cliente ao modo proxy local quando ele
    // estava ativo e reconecta. Usado pela estrategia `registration` e pela recuperacao de
    // MissingRegistration: apagar o registro derruba a sessao e desloga o WARP.
    const createRegistration = async () => {
      await command(['registration', 'new']);
      if (proxyPortBefore) {
        try { await command(['mode', 'proxy']); await command(['proxy', 'port', String(proxyPortBefore)]); } catch {}
      }
      if (!(await reconnectOnce())) throw Error('O WARP não reconectou depois de criar registro novo.');
      return traceRetry();
    };
    const resetEndpoint = async () => {
      if (!endpointTouched) return;
      try { await command(['tunnel', 'endpoint', 'reset']); }
      catch (error) { if (isUnsupportedCli(error)) unsupported.add('endpoint'); }
      endpointTouched = false;
    };

    try {
      // Duas rodadas no maximo: IP igual ao anterior so avanca para a proxima estrategia; se
      // nenhuma mudar, a rodada repete enquanto houver orcamento. IP ja visto recentemente e
      // sucesso normal: o que importa e sair do IP atual.
      for (let round = 0; round < 2 && now() - started <= ROTATE_BUDGET_MS; round++) {
        for (const strategy of strategies) {
          if (now() - started > ROTATE_BUDGET_MS) break;
          if ((strategy.name === 'rotate-keys' && unsupported.has('rotate-keys')) || (strategy.name === 'registration' && unsupported.has('registration')) || (strategy.name === 'endpoint' && unsupported.has('endpoint'))) continue;
          attempts++;
          let probedIp = '';
          try {
            if (strategy.name === 'reconnect') {
              if (!(await reconnectOnce())) throw Error('O WARP não reconectou dentro do tempo limite.');
              probedIp = await traceRetry();
            } else if (strategy.name === 'rotate-keys') {
              await command(['tunnel', 'rotate-keys']);
              if (!(await reconnectOnce())) throw Error('O WARP não reconectou depois de rotate-keys.');
              probedIp = await traceRetry();
            } else if (strategy.name === 'registration') {
              probedIp = await createRegistration();
            } else {
              await command(['tunnel', 'endpoint', 'set', strategy.endpoint]);
              endpointTouched = true;
              if (!(await reconnectOnce())) throw Error('O WARP não conectou em ' + strategy.endpoint + '.');
              probedIp = await traceRetry();
              await resetEndpoint();
            }
          } catch (error) {
            if (isUnsupportedCli(error)) {
              // WARP antigo sem rotate-keys/tunnel endpoint: pula a estrategia sem contar falha.
              if (strategy.name === 'rotate-keys') unsupported.add('rotate-keys');
              if (strategy.name === 'registration') unsupported.add('registration');
              if (strategy.name === 'endpoint') unsupported.add('endpoint');
              await resetEndpoint();
              continue;
            }
            if (isMissingRegistration(error) || (lastCliError && isMissingRegistration(lastCliError))) {
              // Registro ausente (logout ou atualizacao do cliente): recupera uma vez com
              // `registration new` (nunca `delete`), restaura o proxy e segue com a rotacao.
              if (!registrationRecovered) {
                registrationRecovered = true;
                try {
                  lastCliError = null;
                  probedIp = await createRegistration();
                } catch (recoveryError) {
                  registrationError = recoveryError;
                  await resetEndpoint();
                  break;
                }
              } else {
                registrationError = isMissingRegistration(error) ? error : lastCliError;
                await resetEndpoint();
                break;
              }
            } else {
              lastProbe = { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
              await resetEndpoint();
              networkFails++;
              if (networkFails >= 2) break;
              continue;
            }
          }
          networkFails = 0;
          if (!probedIp) continue;
          lastIp = probedIp;
          lastStrategy = strategy.name + (strategy.endpoint ? ':' + strategy.endpoint : '');
          // So troca valida quando muda o prefixo /64 (ou o IPv4) e o prefixo nao esta marcado
          // como queimado: reconectar no mesmo /64 devolve outro sufixo e o gateway continua
          // no mesmo IP.
          if (!isFreshIp(probedIp, previous)) continue;
          if (burnedPrefixes.has(ipPrefix(probedIp))) continue;
          if (seenPrefixes.has(ipPrefix(probedIp))) continue;
          // A sonda roda so como diagnostico e nunca bloqueia a entrega.
          let probeResult = null;
          try {
            probeResult = await probeFn({ ip: probedIp, model: PROBE_MODEL });
          } catch (error) {
            probeResult = { ok: false, status: 0, reason: 'network', message: error?.message || String(error), retryAfter: 0 };
          }
          lastProbe = probeResult;
          rememberSeen(state, probedIp, probeResult?.reason || 'ok');
          seenPrefixes.add(ipPrefix(probedIp));
          if (probeResult?.reason === 'rate-limit') {
            state.burned.push({ ip: probedIp, at: new Date(now()).toISOString(), reason: probeResult.type || 'rate-limit' });
            burnedPrefixes.add(ipPrefix(probedIp));
          }
          state.systemMode = false;
          state.lastAddress = probedIp;
          saveState(state);
          return {
            Mode: 'warp',
            Method: 'warp',
            Connected: true,
            Busy: false,
            Address: probedIp,
            PreviousAddress: previous,
            Changed: !previous || probedIp !== previous,
            Reason: 'ok',
            Probed: !!probeResult,
            Attempts: attempts,
            Strategy: lastStrategy,
            Probe: probeResult ? describeProbe(probeResult) : null,
            Message: 'IP novo verificado'
          };
        }
        if (networkFails >= 2) break;
      }
    } finally {
      await resetEndpoint();
      await ensureConnected();
    }

    if (!registrationError && lastCliError && isMissingRegistration(lastCliError)) registrationError = lastCliError;
    if (registrationError) {
      return {
        Mode: 'warp', Method: 'warp', Connected: false, Busy: false,
        Address: lastIp || state.lastAddress || '', PreviousAddress: previous, Changed: false,
        Reason: 'not-registered', Attempts: attempts, Strategy: lastStrategy,
        Probe: lastProbe ? describeProbe(lastProbe) : null,
        Message: 'O Cloudflare WARP nao esta registrado neste PC. Rode "warp-cli registration new" em um terminal (como administrador) e tente de novo.'
      };
    }

    // Nenhuma estrategia mudou o prefixo. Nao devolve Reason 'ok': quem chamou (renderer ou
    // daemon AutoWARP) precisa ver 'unchanged' e insistir, em vez de mandar a continuacao
    // pelo mesmo IP queimado.
    const finalIp = (await trace().catch(() => '')) || lastIp || state.lastAddress || '';
    const fresh = !!finalIp && isFreshIp(finalIp, previous) && !burnedPrefixes.has(ipPrefix(finalIp)) && !seenPrefixes.has(ipPrefix(finalIp));
    if (finalIp) state.lastAddress = finalIp;
    if (finalIp) state.systemMode = false;
    saveState(state);
    let message = 'O WARP não confirmou a conexão.';
    if (finalIp && fresh) message = 'IP novo verificado';
    else if (finalIp && finalIp === previous) message = 'WARP reconectou; IP atual: ' + finalIp;
    else if (finalIp) message = 'O WARP reconectou mas o IP continuou no mesmo prefixo (' + ipPrefix(finalIp) + ').';
    return {
      Mode: 'warp',
      Method: 'warp',
      Connected: !!finalIp,
      Busy: false,
      Address: finalIp,
      PreviousAddress: previous,
      Changed: fresh,
      Reason: !finalIp ? 'network' : fresh ? 'ok' : 'unchanged',
      Attempts: attempts,
      Strategy: lastStrategy,
      Probe: lastProbe ? describeProbe(lastProbe) : null,
      Message: message
    };
  }

  async function rotateCustom(ipOpts) {
    const state = loadState();
    let previous = '';
    try { previous = await publicIp(); } catch {}
    if (!previous) previous = state.lastAddress || '';
    const commandLine = ipOpts.ipCommand;
    if (!commandLine) {
      return {
        Mode: 'custom', Method: 'custom', Connected: false, Busy: false,
        Address: previous, PreviousAddress: previous, Changed: false,
        Reason: 'no-command', Attempts: 0,
        Message: 'Nenhum comando de troca de IP configurado. Abra Configurações e preencha o comando.'
      };
    }
    try {
      await runCommand(commandLine, 120000);
    } catch (error) {
      return {
        Mode: 'custom', Method: 'custom', Connected: false, Busy: false,
        Address: previous, PreviousAddress: previous, Changed: false,
        Reason: 'command-failed', Attempts: 1,
        Message: 'O comando de troca de IP falhou: ' + (error?.message || String(error))
      };
    }
    let observed = '';
    const deadline = now() + CUSTOM_WAIT_MS;
    while (now() < deadline) {
      try { observed = await publicIp(); } catch {}
      if (observed && observed !== previous) break;
      await sleep(CUSTOM_POLL_MS);
    }
    if (!observed) {
      return {
        Mode: 'custom', Method: 'custom', Connected: false, Busy: false,
        Address: previous, PreviousAddress: previous, Changed: false,
        Reason: 'network', Attempts: 1,
        Message: 'O comando rodou, mas a sonda Cloudflare não confirmou o IP novo.'
      };
    }
    if (observed === previous) {
      return {
        Mode: 'custom', Method: 'custom', Connected: true, Busy: false,
        Address: observed, PreviousAddress: previous, Changed: false,
        Reason: 'unchanged', Attempts: 1,
        Message: 'O comando rodou mas o IP continuou o mesmo (' + observed + ').'
      };
    }
    let restoreError = '';
    if (ipOpts.ipRestore) {
      try { await runCommand(ipOpts.ipRestore, 60000); } catch (error) { restoreError = error?.message || String(error); }
    }
    rememberSeen(state, observed, 'ok');
    state.lastAddress = observed;
    saveState(state);
    return {
      Mode: 'custom', Method: 'custom', Connected: true, Busy: false,
      Address: observed, PreviousAddress: previous, Changed: !previous || observed !== previous,
      Reason: 'ok', Attempts: 1, Strategy: 'custom',
      Message: restoreError ? 'IP novo verificado; o comando de restauração falhou: ' + restoreError : 'IP novo verificado'
    };
  }

  async function useSystemCustom(ipOpts) {
    const state = loadState();
    const commandLine = ipOpts.ipRestore;
    if (!commandLine) {
      return {
        Mode: 'system', Method: 'custom', Connected: false, Busy: false,
        Address: state.lastAddress || '', PreviousAddress: state.lastAddress || '', Changed: false,
        Reason: 'no-command',
        Message: 'Configure o comando de restauração nas Configurações para voltar à internet normal pelo método próprio.'
      };
    }
    try {
      await runCommand(commandLine, 120000);
    } catch (error) {
      throw Error('O comando de restauração falhou: ' + (error?.message || String(error)));
    }
    let ip = '';
    try { ip = await publicIp(); } catch {}
    if (ip) state.lastAddress = ip;
    saveState(state);
    return {
      Mode: 'system', Method: 'custom', Connected: false, Busy: false,
      Address: ip || state.lastAddress || '', PreviousAddress: '', Changed: false, Reason: 'ok',
      Message: 'Internet normal restaurada pelo comando configurado.'
    };
  }

  function rotate(overrides) {
    if (pending) return pending;
    const options = { ...currentIpOptions(), ...(overrides && typeof overrides === 'object' ? overrides : {}) };
    const method = IP_METHODS.includes(options.ipMethod) ? options.ipMethod : 'auto';
    // Sem cooldown: cada chamada roda a rotacao de novo ate trocar o IP.
    operation = 'rotate';
    pending = (async () => (
      method === 'custom' ? rotateCustom(options) : rotateWarp()
    ))().finally(() => { pending = undefined; operation = undefined; });
    return pending;
  }

  function useSystem() {
    if (pending) return Promise.reject(Error('Aguarde a troca de conexão terminar.'));
    const options = currentIpOptions();
    operation = 'system';
    pending = (async () => {
      if (options.ipMethod === 'custom') return useSystemCustom(options);
      const saved = loadState();
      // Internet normal desliga o WARP de verdade, inclusive em modo proxy (WarpProxy on
      // port N): com o cliente conectado, Kaspersky e outras VPNs disputam a rota e nao
      // conseguem conectar. O relay local ja sai direto (network.useSystem sincroniza
      // 'direct' antes), entao derrubar o tunel nao corta o trafego do app.
      await command(['disconnect']);
      const deadline = now() + 8000;
      let disconnected = false;
      while (now() < deadline) {
        if (!(await isConnected())) { disconnected = true; break; }
        await sleep(400);
      }
      if (!disconnected) throw Error('O WARP não confirmou a desconexão.');
      saved.systemMode = true;
      let address = saved.lastAddress || '';
      try { address = (await publicIp()) || address; } catch {}
      if (address) saved.lastAddress = address;
      saveState(saved);
      return {
        Mode: 'system', Method: 'warp', Connected: false, Busy: false,
        Address: address, PreviousAddress: address, Changed: false, Reason: '',
        Message: 'Internet normal ativada. O tráfego sai direto, fora do WARP.'
      };
    })().finally(() => { pending = undefined; operation = undefined; });
    return pending;
  }

  function systemMode() {
    return loadState().systemMode === true;
  }

  // Escolher o metodo WARP no painel Rede tira o "Internet normal": o proximo boot/prepare
  // volta a conectar o tunel/proxy do WARP em vez de respeitar um systemMode antigo.
  function clearSystemMode() {
    const state = loadState();
    if (state.systemMode !== true) return false;
    state.systemMode = false;
    saveState(state);
    return true;
  }

  // O Psiphon usa a mesma flag de "Internet normal" (warp-burned.json) para o relay local
  // sair direto sem reiniciar o app; grava o systemMode sem tocar no cliente WARP.
  function setSystemMode(value) {
    const state = loadState();
    const next = value === true;
    if (state.systemMode === next) return false;
    state.systemMode = next;
    saveState(state);
    return true;
  }

  return { status, rotate, useSystem, trace, publicIp, systemMode, setSystemMode, clearSystemMode };
}

module.exports = {
  ...createController(),
  createController,
  run,
  readCredential,
  defaultProbe,
  runShell,
  findWarpCli,
  parseProxyPort,
  parseTraceFields,
  ipPrefix,
  isFreshIp,
  traceViaProxy,
  ROTATION_ENDPOINTS,
  GATEWAY_URL,
  PROBE_MODEL,
  IP_METHODS
};
