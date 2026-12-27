// Tor do Archive Code: sobe o tor.exe do Tor Browser (ou um tor.exe indicado pelo operador),
// rotaciona o circuito com NEWNYM no ControlPort e confirma o IP de saida novo pelo SOCKS.
// Nenhum driver proprio: o tor.exe e binario oficial do Tor Project, lancado como processo
// comum do usuario. O estado fica em <profile>/tor-data e o IP confirmado em tor-state.json.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const TOR_CHECK_URL = 'https://check.torproject.org/api/ip';
const BOOTSTRAP_WAIT_MS = 90000;
const ROTATE_POLL_MS = 2000;
const ROTATE_WAIT_MS = 45000;

function defaultProfile() {
  if (process.platform !== 'win32') {
    const share = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    return process.env.ARCHIVE_PROFILE_ROOT || path.join(share, 'ai.archive.desktop');
  }
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return process.env.ARCHIVE_PROFILE_ROOT || path.join(appData, 'ai.archive.desktop');
}

function torCandidates(settings = {}) {
  const home = os.homedir();
  const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const candidates = [
    typeof settings.torPath === 'string' ? settings.torPath.trim() : '',
    process.env.ARCHIVE_TOR_EXE || '',
    path.join(path.resolve(__dirname, '..'), 'runtime', 'tools', 'tor', process.platform === 'win32' ? 'tor.exe' : 'tor'),
    path.join(local, 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
    path.join(home, 'Desktop', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
    path.join(home, 'Downloads', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
    '/usr/bin/tor', '/usr/local/bin/tor'
  ];
  return [...new Set(candidates.filter(Boolean))];
}

function findTorExe(settings = {}) {
  return torCandidates(settings).find(candidate => {
    try { return fs.existsSync(candidate) && fs.statSync(candidate).isFile(); } catch { return false; }
  }) || '';
}

function runFile(file, args, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: timeoutMs, maxBuffer: 256000 }, (error, stdout, stderr) => {
      if (error) return reject(Error(String(stderr || stdout || error.message).trim()));
      resolve(String(stdout || '').trim());
    });
  });
}

async function defaultVerifyIp({ socksPort = 9050, request = null } = {}) {
  // curl.exe vem com o Windows 10+ e fala SOCKS5; o fetch do Node nao tem SOCKS nativo.
  const out = await runFile('curl.exe', [
    '-sS', '--max-time', '20', '--socks5-hostname', '127.0.0.1:' + socksPort, TOR_CHECK_URL
  ], 30000);
  let parsed = null;
  try { parsed = JSON.parse(out); } catch {}
  if (!parsed || typeof parsed.IP !== 'string' || !parsed.IP) throw Error('O Tor nao confirmou o IP de saida.');
  if (parsed.IsTor !== true) throw Error('A sonda saiu, mas a conexao nao esta passando pelo Tor (IsTor=false).');
  return parsed.IP;
}

function controlExchange(port, password, lines, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1');
    let buffer = '';
    let settled = false;
    const done = value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.end(); } catch {}
      resolve(value);
    };
    const fail = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      reject(error);
    };
    const timer = setTimeout(() => fail(Error('Tempo limite no ControlPort do Tor.')), timeoutMs);
    // Cada comando termina numa linha "250 OK" (GETINFO e multilinha "250-...\r\n250 OK");
    // o QUIT responde "250 closing connection". Resolve por contagem, nao por um padrao so.
    const needed = 1 + lines.length;
    const okCount = () => (buffer.match(/^250 OK\r?$/gm) || []).length;
    socket.once('error', error => { if (okCount() >= needed) done(buffer); else fail(error); });
    socket.once('connect', () => {
      socket.write('AUTHENTICATE "' + String(password || '').replace(/["\\]/g, '') + '"\r\n');
      let authed = false;
      socket.on('data', chunk => {
        buffer += chunk.toString('utf8');
        if (!authed && /^250 OK\r?$/m.test(buffer)) {
          authed = true;
          for (const line of lines) socket.write(line + '\r\n');
          socket.write('QUIT\r\n');
        }
        if (/^515 /m.test(buffer)) return fail(Error('AUTENTICATE recusado pelo ControlPort (515).'));
        if (okCount() >= needed || /closing connection/i.test(buffer)) done(buffer);
      });
      socket.once('close', () => { if (authed && okCount() >= 1) done(buffer); });
    });
  });
}

function createTorController({
  profile = defaultProfile(),
  settings = null,
  spawnFn = spawn,
  verifyIp = null,
  controlFn = null,
  hashPasswordFn = null,
  findExe = null,
  sleep = delay,
  now = Date.now,
  socksPort = 9050,
  controlPort = 9051,
  password = crypto.randomBytes(12).toString('hex')
} = {}) {
  const stateFile = path.join(profile, 'tor-state.json');
  const dataDir = path.join(profile, 'tor-data');
  let child = null;
  let childExe = '';
  let hashedPassword = '';
  let pending = null;
  let lastIp = '';

  function currentSettings() {
    try {
      const value = typeof settings === 'function' ? settings() : settings;
      return value && typeof value === 'object' ? value : {};
    } catch { return {}; }
  }

  function loadState() {
    try {
      const raw = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      return { lastAddress: typeof raw?.lastAddress === 'string' ? raw.lastAddress : '' };
    } catch { return { lastAddress: '' }; }
  }

  function saveState() {
    try {
      fs.mkdirSync(profile, { recursive: true });
      const tmp = stateFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ lastAddress: lastIp, updatedAt: new Date(now()).toISOString() }, null, 2));
      fs.renameSync(tmp, stateFile);
    } catch {}
  }

  lastIp = loadState().lastAddress;

  function exe() {
    return (typeof findExe === 'function' ? findExe(currentSettings()) : null) || findTorExe(currentSettings());
  }

  function running() {
    return !!(child && child.exitCode === null && !child.killed);
  }

  function verify() {
    return verifyIp ? verifyIp({ socksPort }) : defaultVerifyIp({ socksPort });
  }

  async function control(lines) {
    if (controlFn) return controlFn(lines);
    return controlExchange(controlPort, password, lines);
  }

  async function ensurePassword(torExe) {
    if (hashedPassword) return hashedPassword;
    const out = hashPasswordFn ? await hashPasswordFn(password) : await runFile(torExe, ['--hash-password', password], 15000);
    const line = out.split(/\r?\n/).map(s => s.trim()).find(s => s.startsWith('16:'));
    if (!line) throw Error('O tor.exe nao gerou o hash da senha de controle.');
    hashedPassword = line;
    return hashedPassword;
  }

  async function start() {
    if (running()) return childExe;
    const torExe = exe();
    if (!torExe) {
      throw Error('Tor nao encontrado neste PC. Baixe o Tor Browser (botao nesta janela) ou indique o tor.exe nas Configuracoes de rede.');
    }
    const hash = await ensurePassword(torExe);
    fs.mkdirSync(dataDir, { recursive: true });
    childExe = torExe;
    child = spawnFn(torExe, [
      '--DataDirectory', dataDir,
      '--SocksPort', '127.0.0.1:' + socksPort,
      '--ControlPort', '127.0.0.1:' + controlPort,
      '--HashedControlPassword', hash,
      '--CookieAuthentication', '0',
      '--Log', 'notice file ' + path.join(profile, 'tor.log')
    ], { windowsHide: true, stdio: 'ignore' });
    child.once('exit', () => { if (childExe === torExe) { /* mantem referencia; running() decide */ } });
    const deadline = now() + BOOTSTRAP_WAIT_MS;
    let lastError = null;
    while (now() < deadline) {
      if (!running()) throw Error('O tor.exe encerrou antes de bootstrapar. Veja tor.log no perfil do Archive Code.');
      try {
        const out = await control(['GETINFO status/bootstrap-phase']);
        const phase = String(out || '');
        if (/PROGRESS=100/.test(phase) || /status\/bootstrap-phase=.*100%/.test(phase)) return torExe;
      } catch (error) { lastError = error; }
      await sleep(1500);
    }
    throw Error('O Tor nao concluiu o bootstrap em 90 s' + (lastError ? ': ' + lastError.message : '') + '.');
  }

  async function status() {
    const torExe = exe();
    return {
      Mode: 'tor',
      Method: 'tor',
      Connected: running(),
      Busy: !!pending,
      Address: lastIp || '',
      Reason: '',
      TorFound: !!torExe,
      TorPath: torExe,
      Message: !torExe
        ? 'Tor nao encontrado neste PC. Baixe o Tor Browser para rotacionar o IP pela rede Tor.'
        : running()
          ? 'Tor em execucao (SOCKS 127.0.0.1:' + socksPort + ').'
          : 'Tor encontrado, mas ainda nao iniciado. Use Rotacionar IP.'
    };
  }

  async function rotate() {
    if (pending) return pending;
    pending = (async () => {
      const started = now();
      let previous = lastIp || '';
      try {
        await start();
      } catch (error) {
        return {
          Mode: 'tor', Method: 'tor', Connected: false, Busy: false,
          Address: previous, PreviousAddress: previous, Changed: false,
          Reason: 'start-failed', Attempts: 0, Strategy: 'tor-newnym',
          Message: error?.message || String(error)
        };
      }
      if (!previous) {
        try { previous = await verify(); } catch {}
      }
      try {
        await control(['SIGNAL NEWNYM']);
      } catch (error) {
        return {
          Mode: 'tor', Method: 'tor', Connected: running(), Busy: false,
          Address: previous, PreviousAddress: previous, Changed: false,
          Reason: 'control-failed', Attempts: 0, Strategy: 'tor-newnym',
          Message: 'NEWNYM recusado pelo ControlPort: ' + (error?.message || String(error))
        };
      }
      // O Tor limita NEWNYM a um por ~10 s; a sonda tenta ate o IP de saida mudar.
      await sleep(6000);
      const deadline = now() + ROTATE_WAIT_MS;
      let observed = '';
      let attempts = 0;
      while (now() < deadline) {
        attempts++;
        try { observed = await verify(); } catch {}
        if (observed && observed !== previous) break;
        await sleep(ROTATE_POLL_MS);
      }
      if (!observed || observed === previous) {
        lastIp = observed || previous;
        saveState();
        return {
          Mode: 'tor', Method: 'tor', Connected: running(), Busy: false,
          Address: lastIp, PreviousAddress: previous, Changed: false,
          Reason: observed ? 'unchanged' : 'network', Attempts: attempts, Strategy: 'tor-newnym',
          Message: observed
            ? 'O circuito nao mudou o IP de saida (' + observed + '). Tente rotacionar de novo em alguns segundos.'
            : 'O Tor subiu, mas a sonda nao confirmou o IP de saida. Veja tor.log no perfil do Archive Code.'
        };
      }
      lastIp = observed;
      saveState();
      return {
        Mode: 'tor', Method: 'tor', Connected: true, Busy: false,
        Address: observed, PreviousAddress: previous, Changed: true,
        Reason: 'ok', Attempts: attempts, Strategy: 'tor-newnym',
        Message: 'IP novo verificado pela rede Tor (' + observed + ') em ' + Math.round((now() - started) / 1000) + ' s'
      };
    })().finally(() => { pending = null; });
    return pending;
  }

  async function useSystem() {
    const previous = lastIp;
    if (running() && child) {
      try { child.kill(); } catch {}
      const deadline = now() + 5000;
      while (now() < deadline && running()) await sleep(250);
      child = null;
    }
    return {
      Mode: 'system', Method: 'tor', Connected: false, Busy: false,
      Address: '', PreviousAddress: previous, Changed: false,
      Reason: 'ok', Attempts: 0,
      Message: 'Tor encerrado. Internet normal do computador (sem proxy Tor).'
    };
  }

  return { status, rotate, useSystem, start, running, findExe: exe };
}

module.exports = {
  createTorController,
  findTorExe,
  torCandidates,
  defaultVerifyIp,
  controlExchange,
  TOR_CHECK_URL
};
