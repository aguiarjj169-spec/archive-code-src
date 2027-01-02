#!/usr/bin/env node
// AutoWARP — vigia serviços locais da família OpenCode (OpenCode, SpikerCode, Archive Code, forks),
// detecta o fim do limite gratuito na sessão, troca o IP do Cloudflare WARP até sair um IP bom
// (prefixo /64 novo e fora da lista de queimados/vistos) e reenvia a continuação na mesma sessão.
// Sem pausas: limite recorrente rotaciona de novo na hora. Quando o WARP não resolve (ou falha
// varias vezes), cai para proxy HTTP configurado (v3: strategy warp-then-proxy). Só biblioteca
// padrão do Node.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import tls from 'node:tls';
import { execFile, exec, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const freeLimitReset = require('./free-limit-reset.cjs');
const SCRIPT = fileURLToPath(import.meta.url);
const VERSION = '3.2.0';
const HOME = os.homedir();
const APPDATA = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
const LOCALAPPDATA = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');

const STATE_DIR = process.env.AUTOWARP_STATE_DIR || (process.platform === 'win32'
  ? path.join(LOCALAPPDATA, 'autowarp')
  : path.join(process.env.XDG_STATE_HOME || path.join(HOME, '.local', 'state'), 'autowarp'));
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const LOG_FILE = path.join(STATE_DIR, 'autowarp.log');
const PID_FILE = path.join(STATE_DIR, 'daemon.pid');
const STOP_FILE = path.join(STATE_DIR, 'stop.flag');
const CONFIG_FILE = process.env.AUTOWARP_CONFIG || path.join(STATE_DIR, 'config.json');

// Relay HTTP local do Archive (runtime/network.cjs): porta fixa compartilhada entre main,
// serviço e este daemon. Depois de rotacionar, o daemon avisa o relay para apontar de novo
// para o proxy do WARP (ou direto quando o WARP está em modo túnel).
const RELAY_PORT = 17891;
const RELAY_MODE_PATH = '/__archive_relay/mode';
// Proxy HTTP local do core do Psiphon (runtime/psiphon.cjs): o relay local sai por ele
// quando o metodo de rede e psiphon.
const PSIPHON_HTTP_PORT = 18121;

// Lista compartilhada com o app (runtime/warp.cjs): %APPDATA%\ai.archive.desktop\warp-burned.json.
// 'seen' guarda todo IP entregue nas últimas 6h; 'burned' guarda os que tomaram limite em 12h.
const BURN_RECENT_MS = 6 * 60 * 60 * 1000;
const BURN_LIFETIME_MS = 12 * 60 * 60 * 1000;

const DEFAULTS = {
  // 'auto' varre os locais conhecidos; 'listed' usa só serviceFiles (testes / uso restrito)
  discovery: 'auto',
  pollMs: 500,
  discoveryTtlMs: 15000,
  recentMinutes: 60,
  messageCacheTtlMs: 4000,
  startGraceMinutes: 15,
  continuation: 'Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.',
  ipProbeUrl: 'https://www.cloudflare.com/cdn-cgi/trace',
  warpCli: '',
  warpArgs: [],
  maxRotateAttempts: 12,
  rotateFailWaitMs: 2000,
  rotateCooldownMs: 12000,
  // Se o WARP estiver em modo DoH (conectado mas sem túnel), põe em modo túnel na troca.
  // No modo proxy HTTP do WARP (WarpProxy on port N) o modo é preservado: a sonda entra
  // pelo proxy e o relay do Archive depende dele para sair pelo WARP.
  ensureTunnelMode: true,
  serviceFiles: [],
  limitsFiles: [],
  patterns: [],
  // v3: saída de emergência quando o WARP não resolve o limite (cota por IP é dividida
  // com outros usuários do WARP). 'warp' = só WARP; 'proxy' = só proxy; 'warp-then-proxy'
  // = WARP primeiro e proxy depois de N tentativas sem progresso.
  strategy: 'warp-then-proxy',
  proxies: [],                // ex.: ['http://usuario:senha@host:porta'] (http/https; socks5 não é verificado)
  warpAttemptsBeforeProxy: 5, // tentativas sem progresso (troca falha ou limite recorrente) antes do proxy
  proxyReturnMinutes: 60,     // sem limites por tanto tempo → volta ao WARP
};

// Textos reais de limite (opencode zen free) + travões de espera do SpikerCode.
const LIMIT_PATTERNS = [
  /provider\.free-limit/i,
  /FreeUsageLimitError/i,
  /free usage limit/i,
  /free limit reached/i,
  /free usage (?:limit )?exceeded/i,
  /used today['’]?s free (?:messages|usage)/i,
  /free (?:messages|quota|usage|limit)\b[^\n]{0,60}\b(?:limit|reached|exhausted|exceeded)/i,
  /usage limit reached/i,
  /rate limit reached/i,
  /limite (?:de uso )?gratuit/i,
  /mensagens gratuitas[^\n]{0,40}(?:hoje|limite|esgotad)/i,
  /provedor (?:em espera at[eé]|atingiu um limite)/i,
];

function loadConfig() {
  let user = {};
  try {
    user = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (!user || typeof user !== 'object' || Array.isArray(user)) throw new Error('o arquivo precisa ser um objeto JSON');
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[autowarp] config inválida em ' + CONFIG_FILE + ': ' + e.message);
    user = {};
  }
  const userPatterns = Array.isArray(user.patterns) ? user.patterns : [];
  const cfg = { ...DEFAULTS, ...user };
  if (!['warp', 'proxy', 'warp-then-proxy'].includes(cfg.strategy)) {
    console.error('[autowarp] strategy inválida (' + cfg.strategy + '); usando warp-then-proxy');
    cfg.strategy = 'warp-then-proxy';
  }
  if (!Array.isArray(cfg.proxies)) cfg.proxies = cfg.proxies ? [String(cfg.proxies)] : [];
  cfg.proxies = cfg.proxies.map(parseProxyUrl).filter(Boolean);
  if (typeof cfg.warpAttemptsBeforeProxy !== 'number' || !(cfg.warpAttemptsBeforeProxy >= 1)) cfg.warpAttemptsBeforeProxy = DEFAULTS.warpAttemptsBeforeProxy;
  if (typeof cfg.proxyReturnMinutes !== 'number' || !(cfg.proxyReturnMinutes > 0)) cfg.proxyReturnMinutes = DEFAULTS.proxyReturnMinutes;
  cfg.patterns = [...LIMIT_PATTERNS, ...userPatterns.map(p => p instanceof RegExp ? p : new RegExp(String(p), 'i'))];
  return cfg;
}

function isLimitError(cfg, error) {
  if (!error || typeof error !== 'object') return false;
  if (error.type === 'provider.free-limit') return true;
  const text = [error.type, error.message, error.response?.body].filter(Boolean).join('\n');
  return cfg.patterns.some(re => re.test(text));
}

// ---------- utilidades ----------
const ensureStateDir = () => fs.mkdirSync(STATE_DIR, { recursive: true });
let mirrorConsole = false;

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  if (mirrorConsole) console.log(line);
  try {
    ensureStateDir();
    try {
      if (fs.statSync(LOG_FILE).size > 2 * 1024 * 1024) {
        fs.rmSync(LOG_FILE + '.1', { force: true });
        fs.renameSync(LOG_FILE, LOG_FILE + '.1');
      }
    } catch {}
    fs.appendFileSync(LOG_FILE, line + '\r\n');
  } catch {}
}

let stopping = false;
function stopRequested() {
  if (stopping) return true;
  try { if (fs.existsSync(STOP_FILE)) { stopping = true; return true; } } catch {}
  return false;
}

function interruptibleSleep(ms) {
  return new Promise(resolve => {
    const deadline = Date.now() + ms;
    const timer = setInterval(() => {
      if (Date.now() >= deadline || stopRequested()) { clearInterval(timer); resolve(); }
    }, 50);
  });
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const fmtDateTime = ms => ms ? new Date(ms).toLocaleString('pt-BR') : '-';
const fmtAgo = ms => { if (!ms) return 'nunca'; const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 90 ? `há ${s}s` : `há ${Math.round(s / 60)}min`; };
const shortTitle = s => (s.title || s.id || '?').slice(0, 48);

function basic(password) {
  return 'Basic ' + Buffer.from('opencode:' + password).toString('base64');
}

function readPid() {
  try { const n = Number(fs.readFileSync(PID_FILE, 'utf8').trim()); return Number.isInteger(n) && n > 0 ? n : null; } catch { return null; }
}
function isAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (s && s.version === 1) {
      s.handled ||= {}; s.streaks ||= {};
      s.lastEvents ||= []; s.stats ||= {}; s.services ||= [];
      // Estado de versões antigas com pausa por limite: descartado de vez.
      for (const key of ['cooldowns', 'last' + 'Continuation']) delete s[key];
      return s;
    }
  } catch {}
  return { version: 1, handled: {}, streaks: {}, lastEvents: [], stats: { detected: 0, rotations: 0, continuations: 0, failures: 0 }, heartbeat: 0, services: [] };
}
function writeState(s) {
  ensureStateDir();
  const body = JSON.stringify(s, null, 2);
  const tmp = STATE_FILE + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(tmp, body);
    try { fs.renameSync(tmp, STATE_FILE); return; }
    catch {
      // Rename no Windows falha com EPERM quando antivirus/indexador segura o arquivo:
      // apaga o temporario e grava direto para nao perder o estado.
      try { fs.rmSync(tmp, { force: true }); } catch {}
    }
  } catch {}
  fs.writeFileSync(STATE_FILE, body);
}

// ---------- HTTP contra o serviço OpenCode ----------
async function api(svc, method, route, body, timeoutMs = 10000) {
  const headers = { Authorization: basic(svc.password) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(svc.origin + route, {
    method, headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { ok: res.ok, status: res.status, json, text };
}

function normalizeOrigin(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (u.hostname === '0.0.0.0') u.hostname = '127.0.0.1';
    return u.origin;
  } catch { return ''; }
}

// ---------- descoberta de serviços ----------
function listServiceCandidates(cfg) {
  const files = new Set();
  const addDir = dir => {
    try { for (const name of fs.readdirSync(dir)) if (/^service.*\.json$/i.test(name)) files.add(path.join(dir, name)); } catch {}
  };
  if (cfg.discovery !== 'listed') {
    addDir(path.join(HOME, '.local', 'state', 'opencode'));
    addDir(path.join(HOME, '.config', 'opencode'));
    if (process.env.XDG_STATE_HOME) addDir(path.join(process.env.XDG_STATE_HOME, 'opencode'));
    if (process.env.XDG_CONFIG_HOME) addDir(path.join(process.env.XDG_CONFIG_HOME, 'opencode'));
    try {
      for (const app of fs.readdirSync(APPDATA)) {
        addDir(path.join(APPDATA, app, 'xdg', 'state', 'opencode'));
        addDir(path.join(APPDATA, app, 'xdg', 'config', 'opencode'));
      }
    } catch {}
  }
  for (const f of cfg.serviceFiles || []) if (f) files.add(path.resolve(f));
  if (process.env.AUTOWARP_SERVICE_FILES) for (const f of process.env.AUTOWARP_SERVICE_FILES.split(';')) if (f.trim()) files.add(path.resolve(f.trim()));
  return [...files];
}

function candidateFromFile(file) {
  let j;
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
  if (!j || typeof j.password !== 'string' || !j.password) return null;
  let origin = '';
  if (typeof j.url === 'string' && j.url) origin = normalizeOrigin(j.url);
  else if (Number.isInteger(j.port) && j.port > 0 && j.port < 65536) origin = 'http://127.0.0.1:' + j.port;
  if (!origin) return null;
  return { origin, password: j.password, file };
}

function serviceLabel(file, origin) {
  const rel = path.relative(HOME, file).replace(/\\/g, '/');
  const app = rel.match(/^AppData\/Roaming\/([^/]+)\//);
  if (app) return app[1].replace(/^ai\./, '').replace(/\.desktop$/, '');
  if (rel.startsWith('.config/opencode')) return 'opencode (config)';
  if (rel.startsWith('.local/state/opencode')) return 'opencode (state)';
  return rel || origin;
}

async function probeInfo(origin, password) {
  try {
    const res = await fetch(origin + '/api/info', { headers: { Authorization: basic(password) }, signal: AbortSignal.timeout(1800) });
    if (!res.ok) return null;
    const j = await res.json();
    // O /api/info da família OpenCode traz paths + capabilities; outros apps na mesma porta não.
    if (!j || typeof j !== 'object' || typeof j.version !== 'string' || !j.paths || typeof j.paths !== 'object') return null;
    return j;
  } catch { return null; }
}

async function discover(cfg) {
  const byOrigin = new Map();
  const cands = [];
  const seen = new Set();
  for (const file of listServiceCandidates(cfg)) {
    const c = candidateFromFile(file);
    if (!c) continue;
    // Vários arquivos podem apontar para a mesma porta (um antigo com senha velha, outro
    // vivo): sonda todos e fica com o que de fato autentica no /api/info.
    const dedupe = c.origin + '\u0000' + c.password;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    cands.push(c);
  }
  const probes = await Promise.all(cands.map(async c => ({ c, info: await probeInfo(c.origin, c.password) })));
  for (const { c, info } of probes) {
    if (!info || byOrigin.has(c.origin)) continue;
    byOrigin.set(c.origin, { origin: c.origin, password: c.password, file: c.file, label: serviceLabel(c.file, c.origin), version: info.version, pid: info.pid });
  }
  return byOrigin;
}

// ---------- WARP ----------
function warpPaths(cfg) {
  if (cfg.warpCli) return { cli: cfg.warpCli, prefix: cfg.warpArgs || [] };
  if (process.platform !== 'win32') return { cli: 'warp-cli', prefix: [] };
  const roots = [process.env.ProgramW6432, process.env.ProgramFiles, 'C:\\Program Files', 'C:\\Program Files (x86)'].filter(Boolean);
  for (const root of roots) {
    const file = path.join(root, 'Cloudflare', 'Cloudflare WARP', 'warp-cli.exe');
    if (fs.existsSync(file)) return { cli: file, prefix: [] };
  }
  return { cli: '', prefix: [] };
}

function warpRun(cfg, args, timeout = 15000) {
  const w = warpPaths(cfg);
  if (!w.cli) return Promise.reject(new Error('warp-cli.exe não encontrado (Cloudflare WARP instalado?)'));
  return new Promise((resolve, reject) => {
    execFile(w.cli, [...w.prefix, '--no-ansi', ...args], { windowsHide: true, timeout, maxBuffer: 256 * 1024 }, (error, stdout, stderr) => {
      if (error) return reject(new Error(String(stderr || stdout || error.message).trim().slice(0, 300)));
      resolve(String(stdout || '').trim());
    });
  });
}

async function warpConnected(cfg) {
  try { return /Status update:\s*Connected\b/i.test(await warpRun(cfg, ['status'])); } catch { return false; }
}

// Modo proxy local do Cloudflare WARP (o mesmo que o Infinity usa): o warp-cli anuncia a
// porta no `settings` ("Mode: WarpProxy on port N") e escuta HTTP CONNECT em 127.0.0.1:N.
// Nesse modo o tráfego direto não passa pelo túnel: a sonda de IP precisa entrar pelo proxy.
const WARP_PROXY_PATTERN = /Mode:\s*WarpProxy on port (\d+)\s*$/mi;
let proxyPortCache = { cli: '', at: 0, port: 0 };

async function warpProxyPort(cfg) {
  const cli = warpPaths(cfg).cli;
  if (proxyPortCache.cli === cli && proxyPortCache.at && Date.now() - proxyPortCache.at < 5000) return proxyPortCache.port;
  let port = 0;
  try {
    const match = WARP_PROXY_PATTERN.exec(await warpRun(cfg, ['settings']));
    const n = match ? Number(match[1]) : 0;
    if (n >= 1024 && n <= 65535) port = n;
  } catch {}
  proxyPortCache = { cli, at: Date.now(), port };
  return port;
}

function traceViaProxy(port, url, timeoutMs) {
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
    const timer = setTimeout(() => finish(new Error('tempo esgotado ao consultar o IP pelo proxy do WARP')), timeoutMs);
    const req = http.request({ host: '127.0.0.1', port, method: 'CONNECT', path: authority, headers: { Host: authority } });
    req.on('error', error => finish(error));
    req.on('connect', (res, socket) => {
      sockets.push(socket);
      if (res.statusCode !== 200) { finish(new Error('proxy do WARP recusou CONNECT (HTTP ' + res.statusCode + ')')); return; }
      const stream = secure ? tls.connect({ socket, servername: host }) : socket;
      if (secure) sockets.push(stream);
      stream.on('error', error => finish(error));
      const begin = () => stream.write('GET ' + ((target.pathname || '/') + (target.search || '')) + ' HTTP/1.0\r\nHost: ' + host + '\r\nUser-Agent: autowarp\r\nAccept: */*\r\n\r\n');
      if (secure) stream.once('secureConnect', begin); else begin();
      let raw = '';
      stream.on('data', chunk => { raw += chunk.toString('utf8'); });
      stream.on('end', () => {
        const split = raw.indexOf('\r\n\r\n');
        if (split < 0) { finish(new Error('resposta vazia do proxy do WARP')); return; }
        const status = Number(raw.slice(0, raw.indexOf('\r\n')).split(' ')[1]);
        if (status !== 200) { finish(new Error('verificação de IP pelo proxy retornou HTTP ' + status)); return; }
        finish(null, raw.slice(split + 4));
      });
    });
    req.end();
  });
}

function parseTraceFields(text) {
  const fields = {};
  for (const line of String(text || '').trim().split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i > 0) fields[line.slice(0, i)] = line.slice(i + 1);
  }
  return fields;
}

// Prefixo de rede do IP: /64 para IPv6 (primeiros quatro grupos) e o proprio endereco
// para IPv4. O gateway gratuito trata o /64 inteiro como o mesmo IP; so mudar o sufixo
// nao fura o limite.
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

async function waitWarp(cfg, want, ms) {
  const deadline = Date.now() + ms;
  for (;;) {
    if ((await warpConnected(cfg)) === want) return;
    if (Date.now() > deadline || stopRequested()) throw new Error(want ? 'o WARP não conectou a tempo' : 'o WARP não desconectou a tempo');
    await interruptibleSleep(500);
  }
}

async function traceEgress(cfg, timeoutMs = 8000) {
  const warpOn = fields => ['on', 'plus'].includes(String(fields?.warp || '').toLowerCase());
  let direct = null;
  let directError = null;
  try {
    const res = await fetch(cfg.ipProbeUrl, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
    if (!res.ok) throw new Error('verificação de IP retornou HTTP ' + res.status);
    direct = parseTraceFields(await res.text());
    if (!direct.ip) throw new Error('resposta da verificação de IP sem campo ip');
  } catch (error) { directError = error; direct = null; }
  if (direct && warpOn(direct)) return { ip: direct.ip, warp: true };
  // Sem WARP no tráfego direto: se o cliente estiver em modo proxy HTTP, sonda pelo proxy.
  const port = await warpProxyPort(cfg);
  if (port) {
    try {
      const fields = parseTraceFields(await traceViaProxy(port, cfg.ipProbeUrl, timeoutMs));
      if (!fields.ip) throw new Error('resposta da verificação de IP sem campo ip');
      return { ip: fields.ip, warp: warpOn(fields) };
    } catch (error) {
      if (direct) return { ip: direct.ip, warp: false };
      throw error;
    }
  }
  if (direct) return { ip: direct.ip, warp: false };
  throw directError || new Error('verificação de IP sem resposta');
}

// ---------- lista de IPs vistos/queimados compartilhada com o app ----------
function profileDir() {
  if (process.platform !== 'win32') {
    const share = process.env.XDG_DATA_HOME || path.join(HOME, '.local', 'share');
    return process.env.ARCHIVE_PROFILE_ROOT || path.join(share, 'ai.archive.desktop');
  }
  const appData = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
  return process.env.ARCHIVE_PROFILE_ROOT || path.join(appData, 'ai.archive.desktop');
}

function burnStateFile() {
  return path.join(profileDir(), 'warp-burned.json');
}

// ---------- metodo de rede escolhido no painel Rede do Archive ----------
// O daemon roda separado do app e le a escolha viva em archive-ui.json (mesmo arquivo que
// agents-settings.cjs le em paths.config): 'auto' (padrao, VPN universal) delega a rotacao
// a VPN detectada (runtime/vpn.cjs — WARP, Windscribe, Proton, Mullvad, IVPN); 'warp' forca
// o WARP; 'psiphon' rotaciona o core local do Psiphon; 'custom' roda o ipCommand; com
// Internet normal (systemMode no warp-burned.json) nao reconecta por conta propria.
const IP_METHODS = ['auto', 'warp', 'psiphon', 'custom'];

function archiveConfigDir() {
  if (process.env.ARCHIVE_CONFIG_ROOT) return process.env.ARCHIVE_CONFIG_ROOT;
  const configHome = process.platform === 'win32'
    ? path.join(HOME, '.config')
    : (process.env.XDG_CONFIG_HOME || path.join(HOME, '.config'));
  return path.join(configHome, 'archive');
}

function cleanCommandLine(value) {
  return typeof value === 'string' ? value.replace(/[\r\n]+/g, ' ').trim().slice(0, 2000) : '';
}

function readArchiveNet() {
  let saved = {};
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(archiveConfigDir(), 'archive-ui.json'), 'utf8'));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) saved = raw;
  } catch {}
  return {
    ipMethod: IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'auto',
    ipCommand: cleanCommandLine(saved.ipCommand),
    ipRestore: cleanCommandLine(saved.ipRestore),
  };
}

function runShellCommand(line, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    exec(line, { windowsHide: true, timeout: timeoutMs, maxBuffer: 512 * 1024 }, (error, stdout, stderr) => {
      if (error) { reject(new Error(String(stderr || stdout || error.message || '').trim().slice(-320))); return; }
      resolve(String(stdout || ''));
    });
  });
}

// Metodo Comando proprio: roda o ipCommand do painel Rede e confirma o IP novo pela sonda.
// Nao toca no WARP nem no warp-burned.json: o estado WARP pertence ao metodo WARP.
async function rotateCustomIp(cfg, net, tag) {
  if (!net.ipCommand) {
    log(`${tag}: metodo Comando proprio sem comando configurado; continuacao segue sem trocar IP`);
    return { ip: '', attempts: 0 };
  }
  let previous = '';
  try { previous = (await traceEgress(cfg)).ip; } catch {}
  for (let attempt = 1; attempt <= 60; attempt++) {
    if (stopRequested()) return { ip: '', attempts: attempt - 1 };
    try {
      await runShellCommand(net.ipCommand, 120000);
    } catch (e) {
      log(`${tag}: comando proprio falhou na tentativa ${attempt}: ${e.message}`);
      await interruptibleSleep(cfg.rotateFailWaitMs);
      continue;
    }
    let current = '';
    try { current = (await traceEgress(cfg)).ip; } catch {}
    if (current && current !== previous) {
      log(`${tag}: comando proprio trocou o IP ${previous || '?'} -> ${current} (tentativa ${attempt})`);
      return { ip: current, attempts: attempt };
    }
    log(`${tag}: comando proprio nao mudou o IP (${current || 'sem verificacao'}); tentando de novo`);
    await interruptibleSleep(cfg.rotateFailWaitMs);
  }
  return { ip: '', attempts: 60 };
}

// Metodo VPN detectada: delega a rotacao ao runtime/vpn.cjs (Mullvad, IVPN, Proton, WARP
// quando for a VPN detectada). VPN sem CLI (Kaspersky/desconhecida) apenas reporta e a
// continuacao segue sem troca; nao insiste e nao toca no WARP por fora.
async function rotateAutoVpn(tag) {
  let vpnLib;
  try {
    vpnLib = require('./vpn.cjs');
  } catch (e) {
    log(`${tag}: runtime/vpn.cjs indisponivel (${e.message})`);
    return { ip: '', attempts: 0 };
  }
  try {
    const vpn = vpnLib.createVpnController({});
    const r = await vpn.rotate();
    log(`${tag}: rotacao pela VPN detectada (${r?.Method || 'auto'}): ${r?.Message || 'sem resposta'}`);
    // So conta troca quando a VPN confirmou IP diferente; Address do resultado sem
    // Reason 'ok' e o IP antigo (VPN sem CLI, falha de comando, rede instavel).
    if (r && r.Reason === 'ok' && r.Changed && r.Address) return { ip: r.Address, attempts: r.Attempts || 1 };
  } catch (e) {
    log(`${tag}: rotacao pela VPN detectada falhou: ${e.message}`);
  }
  return { ip: '', attempts: 0 };
}

function loadBurnState() {
  try {
    const raw = JSON.parse(fs.readFileSync(burnStateFile(), 'utf8'));
    if (!raw || typeof raw !== 'object') throw new Error('estado inválido');
    return {
      seen: Array.isArray(raw.seen) ? raw.seen.filter(entry => entry && typeof entry.ip === 'string' && entry.ip) : [],
      burned: Array.isArray(raw.burned) ? raw.burned.filter(entry => entry && typeof entry.ip === 'string' && entry.ip) : [],
      lastAddress: typeof raw.lastAddress === 'string' ? raw.lastAddress : '',
      systemMode: raw.systemMode === true,
      updatedAt: raw.updatedAt || '',
    };
  } catch {
    return { seen: [], burned: [], lastAddress: '', systemMode: false, updatedAt: '' };
  }
}

function saveBurnState(state) {
  state.seen = state.seen.slice(-60);
  state.burned = state.burned.slice(-60);
  state.updatedAt = new Date().toISOString();
  const file = burnStateFile();
  const body = JSON.stringify(state, null, 2);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, body);
    try { fs.renameSync(tmp, file); return; }
    catch {
      try { fs.rmSync(tmp, { force: true }); } catch {}
    }
  } catch {}
  try { fs.writeFileSync(file, body); } catch {}
}

function pruneBurnState(state, now = Date.now()) {
  const recentCutoff = now - BURN_RECENT_MS;
  const burnCutoff = now - BURN_LIFETIME_MS;
  state.seen = state.seen.filter(entry => (Date.parse(entry.at) || 0) >= recentCutoff);
  state.burned = state.burned.filter(entry => (Date.parse(entry.at) || 0) >= burnCutoff);
  return state;
}

function blockedPrefixes(state) {
  const blocked = new Set();
  for (const entry of state.seen) { const prefix = ipPrefix(entry.ip); if (prefix) blocked.add(prefix); }
  for (const entry of state.burned) { const prefix = ipPrefix(entry.ip); if (prefix) blocked.add(prefix); }
  return blocked;
}

function rememberBurn(state, ip, reason, kind = 'seen') {
  const prefix = ipPrefix(ip);
  if (!prefix) return;
  const key = kind === 'burned' ? 'burned' : 'seen';
  state[key] = state[key].filter(entry => ipPrefix(entry.ip) !== prefix);
  state[key].push({ ip, at: new Date().toISOString(), reason: reason || kind });
}

// Marca como queimado o IP de saída que acabou de tomar limite: o próximo rotateWarp nunca
// entrega esse prefixo enquanto a marca estiver viva.
async function markEgressBurned(cfg, tag) {
  let egress = null;
  try { egress = await traceEgress(cfg); } catch (e) { log(`${tag}: não li o IP atual antes de queimar (${e.message})`); return ''; }
  if (!egress?.ip || !egress.warp) return '';
  const state = pruneBurnState(loadBurnState());
  rememberBurn(state, egress.ip, 'limit', 'burned');
  state.lastAddress = egress.ip;
  saveBurnState(state);
  log(`${tag}: IP ${egress.ip} (prefixo ${ipPrefix(egress.ip)}) marcado como queimado`);
  return egress.ip;
}

// Metodo Psiphon: derruba o core local, sobe de novo em outra regiao e so aceita quando
// a sonda pelo proxy do proprio Psiphon devolve um IP diferente do anterior. O estado
// (ultima regiao/IP) fica no mesmo psiphon-state.json do runtime/psiphon.cjs.
async function rotatePsiphonDaemon(cfg, tag) {
  let psiphonLib;
  try {
    psiphonLib = require('./psiphon.cjs');
  } catch (e) {
    log(`${tag}: runtime/psiphon.cjs indisponivel (${e.message})`);
    return { ip: '', attempts: 0 };
  }
  const userData = archiveConfigDir();
  const saved = psiphonLib.readPsiphonState(userData) || {};
  let previous = typeof saved.ip === 'string' ? saved.ip : '';
  if (!previous) {
    try {
      previous = await psiphonLib.traceThroughProxy('http://127.0.0.1:' + psiphonLib.PSIPHON_HTTP, { secs: 6, timeoutMs: 9000 });
    } catch {}
  }
  let lastRegion = String(saved.lastRegion || '').trim().toUpperCase();
  let lastMessage = '';
  for (let attempt = 1; attempt <= 4; attempt++) {
    if (stopRequested()) return { ip: '', attempts: attempt - 1 };
    const target = psiphonLib.nextRegion({ previous: lastRegion });
    try { await psiphonLib.stopPsiphon(); } catch {}
    let res = await psiphonLib.startPsiphon({ region: target, userData, waitMs: attempt === 1 ? 60000 : 45000 });
    if (!res.ok && res.retryable && target) {
      res = await psiphonLib.startPsiphon({ region: '', userData, waitMs: 45000 });
    }
    if (!res.ok) {
      lastMessage = res.message || 'o Psiphon nao conectou';
      log(`${tag}: Psiphon tentativa ${attempt}: ${lastMessage}`);
      if (!res.retryable) break;
      await interruptibleSleep(1200);
      continue;
    }
    const ip = res.ip || '';
    const region = res.region || target || lastRegion;
    lastRegion = String(region || '').toUpperCase();
    try { psiphonLib.writePsiphonState(userData, { lastRegion: res.region || '', ip, source: res.source || '' }); } catch {}
    if (ip && ip !== previous) return { ip, attempts: attempt };
    previous = previous || ip;
    log(`${tag}: Psiphon reconectou (${region || 'melhor servidor'}) mas o IP nao mudou (${ip || '?'})`);
  }
  return { ip: '', attempts: 4, message: lastMessage };
}

// ---------- relay local do Archive ----------
function postRelayMode(mode, upstream = 0) {
  return new Promise(resolve => {
    const body = JSON.stringify({ mode: mode === 'warp' ? 'warp' : 'direct', upstream: Number(upstream) || 0 });
    const req = http.request({
      host: '127.0.0.1', port: RELAY_PORT, path: RELAY_MODE_PATH, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }, timeout: 1500,
    }, res => { res.resume(); res.on('end', () => resolve(res.statusCode === 200)); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve(false); });
    req.end(body);
  });
}

// Depois da rotação o relay do Archive precisa voltar ao WARP: em modo proxy aponta para a
// porta local do warp-cli; em modo túnel o tráfego direto já entra no WARP.
async function syncRelayAfterRotation(cfg) {
  // Internet normal escolhida no painel Rede: uma rotacao que terminou depois do clique
  // nao devolve o relay ao WARP (o WARP ja foi desconectado; o motor ficaria em 502).
  if (loadBurnState().systemMode === true) {
    const ok = await postRelayMode('direct', 0);
    return { ok, mode: 'direct', upstream: 0 };
  }
  if (readArchiveNet().ipMethod === 'psiphon') {
    const ok = await postRelayMode('warp', PSIPHON_HTTP_PORT);
    return { ok, mode: 'warp', upstream: PSIPHON_HTTP_PORT };
  }
  const port = await warpProxyPort(cfg);
  const mode = port > 0 ? 'warp' : 'direct';
  const upstream = port > 0 ? port : 0;
  const ok = await postRelayMode(mode, upstream);
  return { ok, mode, upstream };
}

// Reconecta o túnel até o IP de saída mudar de verdade e ser bom: prefixo /64 (ou IPv4)
// diferente do atual e fora da lista de vistos/queimados compartilhada com o app. Nunca
// desconecta para valer sem reconectar. Estratégias em ciclos: reconnect -> rotate-keys ->
// registration new. O registro é criado com `registration new` e NUNCA apagado: `registration
// delete` derruba a sessão e desloga o cliente (MissingRegistration). Se o registro sumir,
// a recuperação cria outro com `registration new`, restaura o proxy local e reconecta.
async function rotateWarp(cfg) {
  let base = '';
  let before = null;
  try { before = await traceEgress(cfg); base = before.ip; } catch (e) { log('aviso: não li o IP atual antes da troca (' + e.message + ')'); }

  const burn = pruneBurnState(loadBurnState());
  const blocked = blockedPrefixes(burn);
  const accept = (ip, strategy, attempts) => {
    rememberBurn(burn, ip, 'auto-rotate: ' + (strategy || 'none'), 'seen');
    burn.lastAddress = ip;
    burn.systemMode = false;
    saveBurnState(burn);
    return { ip, attempts, strategy: strategy || 'none', prefix: ipPrefix(ip) };
  };

  const readEgress = async () => {
    for (let i = 0; i < 5; i++) {
      if (stopRequested()) throw new Error('parado');
      try { const e = await traceEgress(cfg); if (e.warp) return e; } catch {}
      await interruptibleSleep(700);
    }
    return null;
  };
  const reconnect = async () => {
    await warpRun(cfg, ['disconnect']);
    await waitWarp(cfg, false, 15000);
    await warpRun(cfg, ['connect']);
    await waitWarp(cfg, true, 45000);
  };

  let connected = await warpConnected(cfg);
  const proxyPort = await warpProxyPort(cfg);
  // Cliente conectado mas tráfego saindo direto = modo DoH (sem túnel): o IP do WARP não afeta o CLI.
  // No modo proxy HTTP (WarpProxy on port N) o modo fica como está: o proxy é o caminho do WARP.
  if (connected && before && !before.warp && cfg.ensureTunnelMode && !proxyPort) {
    try {
      await warpRun(cfg, ['mode', 'warp']);
      log('WARP estava conectado sem túnel (modo proxy/DoH); mudei para o modo túnel');
      try { await warpRun(cfg, ['disconnect']); await waitWarp(cfg, false, 15000); } catch {}
      await warpRun(cfg, ['connect']); await waitWarp(cfg, true, 45000);
      connected = true;
    } catch (e) {
      log('aviso: não consegui pôr o WARP em modo túnel: ' + e.message);
    }
  }
  if (!connected) { await warpRun(cfg, ['connect']); await waitWarp(cfg, true, 45000); }

  const cur = await readEgress();
  if (!cur) throw new Error('o tráfego não está saindo pelo WARP depois de conectar');
  const basePrefix = base ? ipPrefix(base) : '';
  if (cur.ip && ipPrefix(cur.ip) !== basePrefix && !blocked.has(ipPrefix(cur.ip))) {
    return accept(cur.ip, 'none', 0);
  }
  if (!base) base = cur.ip;

  let last = cur.ip;
  const skipped = new Set();
  const isMissingRegistration = e => /missing registration|not registered|registration.*(required|missing|needed|first)|no registration/i.test(String(e?.message || e || ''));
  const registerNew = async () => {
    await warpRun(cfg, ['registration', 'new'], 60000);
    // O registro novo pode voltar o cliente para o modo tunel; preserva o proxy local se
    // ele estava ativo para o relay do Archive continuar saindo pelo WARP.
    if (proxyPort) {
      try { await warpRun(cfg, ['mode', 'proxy']); await warpRun(cfg, ['proxy', 'port', String(proxyPort)]); } catch {}
    }
    await reconnect();
  };
  // Reconnect e rotate-keys nao mexem no registro (nao deslogam o cliente) e costumam
  // devolver outro sufixo/prefixo; o registro novo (sem delete) troca o /64 inteiro.
  const strategies = ['reconnect', 'rotate-keys', 'registration-new'];
  let recoveredRegistration = false;
  let attempt = 0;
  for (let round = 0; round < 2; round++) {
    for (const strategy of strategies) {
      if (stopRequested()) throw new Error('parado');
      if (skipped.has(strategy)) continue;
      if (attempt >= cfg.maxRotateAttempts) {
        throw new Error(`o WARP reconectou ${attempt} vezes e não devolveu nenhum IP novo/bom (último ${last})`);
      }
      attempt++;
      let recovered = false;
      try {
        if (strategy === 'reconnect') {
          await reconnect();
        } else if (strategy === 'rotate-keys') {
          await warpRun(cfg, ['tunnel', 'rotate-keys']);
          await reconnect();
        } else {
          await registerNew();
        }
      } catch (e) {
        if (/unrecognized|unknown|invalid subcommand|no such subcommand/i.test(e.message)) { skipped.add(strategy); continue; }
        if (isMissingRegistration(e) && !recoveredRegistration) {
          recoveredRegistration = true;
          log('WARP: registro ausente (' + e.message + '); criando registro novo sem delete e reconectando');
          try { await registerNew(); recovered = true; }
          catch (recoveryError) { log('WARP: recuperacao do registro falhou: ' + recoveryError.message); }
        }
        if (!recovered) {
          log(`WARP: estratégia ${strategy} falhou na tentativa ${attempt}: ${e.message}`);
          await interruptibleSleep(1500);
          continue;
        }
      }
      const egress = await readEgress();
      if (!egress) { log(`WARP: verificação sem resposta na tentativa ${attempt} (${strategy})`); await interruptibleSleep(1500); continue; }
      const candidatePrefix = ipPrefix(egress.ip);
      if (!candidatePrefix) continue;
      if (candidatePrefix !== ipPrefix(base) && !blocked.has(candidatePrefix)) {
        return accept(egress.ip, strategy, attempt);
      }
      last = egress.ip;
      if (candidatePrefix === ipPrefix(base)) log(`WARP: tentativa ${attempt} (${strategy}) voltou o mesmo prefixo ${candidatePrefix}; seguindo`);
      else log(`WARP: tentativa ${attempt} (${strategy}) devolveu prefixo já visto/queimado ${candidatePrefix}; seguindo`);
      await interruptibleSleep(800 + attempt * 150);
    }
  }
  throw new Error(`o WARP reconectou ${attempt} vezes e não devolveu nenhum IP novo/bom (último ${last})`);
}

// ---------- proxy de saída (v3) ----------
// A cota gratuita de provedores é cobrada por IP de saída; os IPs do WARP são compartilhados
// com outros usuários, então rodar a rotação não garante IP "virgem". Um proxy próprio muda
// o IP de saída do CLI da família OpenCode via as variáveis HTTP(S)_PROXY no service*.json
// (o mesmo mecanismo que o próprio SpikerCode usa) + restart do serviço.
const PROXY_ENV_KEYS = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'NO_PROXY', 'no_proxy'];

function parseProxyUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let u;
  try { u = new URL(s); } catch { log('proxy ignorado (URL inválida): ' + s); return null; }
  if (u.protocol === 'socks5:' || u.protocol === 'socks4:' || u.protocol.startsWith('socks')) {
    log('proxy ignorado (socks não é verificado nesta versão; use http/https): ' + s);
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') { log('proxy ignorado (protocolo não suportado): ' + s); return null; }
  if (!u.hostname) { log('proxy ignorado (sem host): ' + s); return null; }
  return s.replace(/\/$/, '');
}

// Túnel CONNECT com biblioteca padrão; devolve o socket já tunelado.
function connectViaProxy(proxyUrl, targetHost, targetPort, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const pu = new URL(proxyUrl);
    const port = Number(pu.port) || (pu.protocol === 'https:' ? 443 : 80);
    const sock = net.connect({ host: pu.hostname, port }, () => {
      let head = 'CONNECT ' + targetHost + ':' + targetPort + ' HTTP/1.1\r\nHost: ' + targetHost + ':' + targetPort + '\r\n';
      if (pu.username || pu.password) {
        head += 'Proxy-Authorization: Basic ' + Buffer.from(decodeURIComponent(pu.username) + ':' + decodeURIComponent(pu.password)).toString('base64') + '\r\n';
      }
      head += '\r\n';
      sock.write(head);
    });
    let buf = '';
    const fail = e => { try { sock.destroy(); } catch {} reject(e); };
    const timer = setTimeout(() => fail(new Error('tempo esgotado no CONNECT do proxy')), timeoutMs);
    sock.on('error', e => { clearTimeout(timer); fail(e); });
    sock.on('data', function onData(chunk) {
      buf += chunk.toString('latin1');
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      clearTimeout(timer);
      sock.removeListener('data', onData);
      const status = Number((buf.match(/^HTTP\/\d\.\d (\d{3})/) || [])[1]);
      if (status !== 200) { fail(new Error('proxy recusou o CONNECT (HTTP ' + status + ')')); return; }
      const rest = buf.slice(end + 4);
      sock.unshift(Buffer.from(rest, 'latin1'));
      resolve(sock);
    });
  });
}

// Confere o IP de saída *através do proxy* (túnel CONNECT até o ipProbeUrl).
async function probeProxyEgress(proxyUrl, ipProbeUrl, timeoutMs = 10000) {
  const { default: httpLib } = await import('node:http');
  const { default: httpsLib } = await import('node:https');
  const target = new URL(ipProbeUrl);
  const port = Number(target.port) || (target.protocol === 'https:' ? 443 : 80);
  const raw = await connectViaProxy(proxyUrl, target.hostname, port, timeoutMs);
  const sock = target.protocol === 'https:'
    ? tls.connect({ socket: raw, servername: target.hostname })
    : raw;
  try {
    const lib = target.protocol === 'https:' ? httpsLib : httpLib;
    const res = await new Promise((resolve, reject) => {
      const req = lib.request(target, { createConnection: () => sock, timeout: timeoutMs, headers: { 'cache-control': 'no-cache' } }, resolve);
      req.on('timeout', () => req.destroy(new Error('tempo esgotado na verificação de IP via proxy')));
      req.on('error', reject);
      req.end();
    });
    const text = await new Promise((resolve, reject) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => body += c);
      res.on('end', () => resolve(body));
      res.on('error', reject);
    });
    if (res.statusCode !== 200) throw new Error('verificação de IP via proxy retornou HTTP ' + res.statusCode);
    const fields = parseTraceFields(text);
    if (!fields.ip) throw new Error('resposta da verificação de IP via proxy sem campo ip');
    return { ip: fields.ip, warp: ['on', 'plus'].includes(String(fields.warp || '').toLowerCase()) };
  } finally {
    try { sock.destroy(); } catch {}
  }
}

function proxyEnvPatch(proxyUrl) {
  const v = proxyUrl;
  const local = '127.0.0.1,localhost,::1';
  return { HTTP_PROXY: v, HTTPS_PROXY: v, http_proxy: v, https_proxy: v, NO_PROXY: local, no_proxy: local };
}

// Aplica/remove as variáveis no campo env do service*.json (escrita atômica; o arquivo
// de config é o que vale — o de state é reescrito pelo próprio servidor a cada boot).
function applyProxyEnvToFile(file, proxyUrl) {
  return writeServiceEnv(file, proxyUrl ? proxyEnvPatch(proxyUrl) : null);
}

function writeServiceEnv(file, patch) {
  let j;
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; }
  if (!j || typeof j !== 'object') return false;
  const env = (j.env && typeof j.env === 'object' && !Array.isArray(j.env)) ? { ...j.env } : {};
  const before = JSON.stringify(env);
  if (patch) Object.assign(env, patch);
  else for (const k of PROXY_ENV_KEYS) delete env[k];
  if (JSON.stringify(env) === before) return false;
  if (Object.keys(env).length === 0) delete j.env; else j.env = env;
  const body = JSON.stringify(j, null, 2);
  try {
    const tmp = file + '.' + process.pid + '.autowarp.tmp';
    fs.writeFileSync(tmp, body);
    try { fs.renameSync(tmp, file); return true; }
    catch {
      try { fs.rmSync(tmp, { force: true }); } catch {}
      fs.writeFileSync(file, body);
      return true;
    }
  } catch (e) {
    log('aviso: não consegui gravar env em ' + file + ': ' + e.message);
    return false;
  }
}

// opencode-cli.exe de cada app instalado (%LOCALAPPDATA%\Programs\<app>\electron\resources\).
function findServiceClis() {
  const out = [];
  const roots = [path.join(LOCALAPPDATA, 'Programs')];
  for (const root of roots) {
    let dirs = [];
    try { dirs = fs.readdirSync(root); } catch { continue; }
    for (const dir of dirs) {
      const cli = path.join(root, dir, 'electron', 'resources', 'opencode-cli.exe');
      if (fs.existsSync(cli)) out.push({ name: dir, cli });
    }
  }
  return out;
}

function pickCliForServiceFile(file, clis) {
  if (!clis.length) return null;
  const m = path.basename(file).match(/^service[-_]?(.*)\.json$/i);
  const suffix = (m && m[1] ? m[1] : '').toLowerCase();
  if (suffix) {
    const hit = clis.find(c => c.name.toLowerCase().includes(suffix));
    if (hit) return hit.cli;
  }
  return clis.length === 1 ? clis[0].cli : null;
}

function cliRun(cli, args, timeoutMs = 40000) {
  return new Promise(resolve => {
    execFile(cli, args, { windowsHide: true, timeout: timeoutMs }, error => resolve(!error));
  });
}

// Escreve o env em todos os service*.json conhecidos e reinicia cada app uma vez.
async function applyProxyEnv(cfg, proxyUrl, logPrefix) {
  const clis = findServiceClis();
  const seen = new Set();
  const restarted = new Set();
  let files = 0;
  for (const file of listServiceCandidates(cfg)) {
    const c = candidateFromFile(file);
    if (!c || seen.has(c.origin)) continue;
    seen.add(c.origin);
    if (applyProxyEnvToFile(file, proxyUrl)) {
      files++;
      log(logPrefix + ': env de proxy gravado em ' + file);
    }
    const cli = pickCliForServiceFile(file, clis);
    if (cli && !restarted.has(cli)) {
      restarted.add(cli);
      const ok = await cliRun(cli, ['service', 'restart']);
      log(logPrefix + ': serviço reiniciado via ' + path.basename(path.dirname(path.dirname(path.dirname(cli)))) + (ok ? '' : ' (com erro no comando)'));
    }
  }
  if (!files) log(logPrefix + ': nenhum service*.json encontrado para gravar o env');
  return files;
}

// ---------- travas de limite de provedor (SpikerCode/forks) ----------
function limitFiles(cfg) {
  const files = new Set();
  const add = f => { if (f) files.add(path.resolve(f)); };
  for (const f of cfg.limitsFiles || []) add(f);
  add(process.env.SPIKERCODE_LIMITS_FILE);
  if (process.env.AUTOWARP_LIMITS_FILES) process.env.AUTOWARP_LIMITS_FILES.split(';').forEach(add);
  if (cfg.discovery !== 'listed') {
    try {
      for (const app of fs.readdirSync(APPDATA)) {
        add(path.join(APPDATA, app, 'state', 'provider-limits.json'));
        add(path.join(APPDATA, app, 'xdg', 'state', 'provider-limits.json'));
      }
    } catch {}
    add(path.join(HOME, '.local', 'state', 'opencode', 'provider-limits.json'));
    add(path.join(HOME, '.config', 'opencode', 'provider-limits.json'));
  }
  return [...files].filter(f => { try { return fs.statSync(f).isFile(); } catch { return false; } });
}

function clearProviderLimits(cfg, providerID) {
  if (!providerID) return 0;
  let cleared = 0;
  const now = Date.now();
  for (const file of limitFiles(cfg)) {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!raw || raw.version !== 1 || !Array.isArray(raw.providers)) continue;
      const keep = raw.providers.filter(p => p && (p.providerID !== providerID || !(p.until > now)));
      if (keep.length === raw.providers.length) continue;
      fs.copyFileSync(file, file + '.autowarp-bak');
      const tmp = file + '.' + process.pid + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ ...raw, providers: keep }, null, 2));
      fs.renameSync(tmp, file);
      const removed = raw.providers.length - keep.length;
      cleared += removed;
      log(`trava de espera removida em ${file} (provedor ${providerID}, ${removed} registro(s))`);
    } catch (e) { log('aviso: não consegui limpar ' + file + ': ' + e.message); }
  }
  return cleared;
}

function clearFreeLimitState(tag) {
  try {
    const result = freeLimitReset.clearFreeLimit();
    if (result.cleared > 0) log(`${tag}: estado free-limit limpo no drafts.sqlite (${result.cleared} registro(s))`);
    else if (result.error) log(`${tag}: aviso ao limpar free-limit: ${result.error}`);
    return result;
  } catch (e) {
    log(`${tag}: aviso ao limpar free-limit: ${e.message}`);
    return { cleared: 0, error: e.message };
  }
}

// ---------- estratégia de saída (v3) ----------
// state.proxy = { mode: 'warp'|'proxy', url, idx, failStreak, since, lastLimitAt }
function proxyState(state) {
  if (!state.proxy || typeof state.proxy !== 'object') state.proxy = { mode: 'warp', url: '', idx: 0, failStreak: 0, since: 0, lastLimitAt: 0 };
  for (const k of ['mode', 'url', 'idx', 'failStreak', 'since', 'lastLimitAt']) if (!(k in state.proxy)) state.proxy[k] = { mode: 'warp', url: '', idx: 0, failStreak: 0, since: 0, lastLimitAt: 0 }[k];
  return state.proxy;
}

function shouldSwitchToProxy(cfg, state) {
  if (cfg.strategy === 'warp') return false;
  if (!cfg.proxies.length) return false;
  const p = proxyState(state);
  return p.mode !== 'proxy' && p.failStreak >= cfg.warpAttemptsBeforeProxy;
}

async function switchToProxy(cfg, state, tag) {
  const p = proxyState(state);
  p.failStreak = 0;
  if (cfg.proxies.length === 0) { log('sem proxies configurados; continuando no WARP'); return false; }
  const url = cfg.proxies[p.idx % cfg.proxies.length];
  p.idx = (p.idx + 1) % Math.max(1, cfg.proxies.length);
  let egress;
  try { egress = await probeProxyEgress(url, cfg.ipProbeUrl); }
  catch (e) { log(`${tag}: proxy ${url} sem resposta na verificação (${e.message}); continuando no WARP`); return false; }
  await applyProxyEnv(cfg, url, 'proxy');
  p.mode = 'proxy'; p.url = url; p.since = Date.now(); p.lastLimitAt = Date.now();
  lastRotation = null;
  log(`${tag}: SAÍDA AGORA VIA PROXY ${url} (IP de saída ${egress.ip})`);
  return true;
}

async function switchToWarp(cfg, state, tag) {
  const p = proxyState(state);
  if (p.mode !== 'proxy' && !p.url) { p.mode = 'warp'; return; }
  await applyProxyEnv(cfg, null, 'warp');
  log(`${tag}: env de proxy removido; de volta ao WARP`);
  p.mode = 'warp'; p.url = ''; p.since = 0; p.failStreak = 0;
  lastRotation = null;
}

// Chamada a cada volta do laço: volta ao WARP após proxyReturnMinutes sem nenhum limite.
async function proxyHousekeeping(cfg, state) {
  const p = state.proxy;
  if (!p || p.mode !== 'proxy') return;
  if (cfg.strategy === 'proxy') return; // modo só-proxy: fica lá
  const idleMs = Date.now() - (p.lastLimitAt || p.since || Date.now());
  if (idleMs > cfg.proxyReturnMinutes * 60000) {
    log(`nenhum limite há ${Math.round(idleMs / 60000)}min; voltando ao WARP`);
    await switchToWarp(cfg, state, 'proxy');
  }
}

// ---------- daemon ----------
const queuedKeys = new Set();
const messageCache = new Map();
let lastRotation = null;

async function latestMessages(svc, sessionId, limit) {
  const res = await api(svc, 'GET', `/api/session/${sessionId}/message?order=desc&limit=${limit}`, undefined, 7000);
  const arr = res.json?.data || res.json || [];
  return Array.isArray(arr) ? arr : [];
}

async function waitIdle(svc, sessionId, ms) {
  const deadline = Date.now() + ms;
  for (;;) {
    try {
      const res = await api(svc, 'GET', `/api/session/${sessionId}`, undefined, 5000);
      const s = res.json?.data || res.json;
      const t = s?.time || {};
      if (!((t.busy || 0) > (t.idle || 0))) return;
    } catch {}
    if (Date.now() > deadline || stopRequested()) return;
    await interruptibleSleep(150);
  }
}

function recordEvent(state, ev, ip, outcome) {
  state.lastEvents.push({ at: Date.now(), service: ev.svc.label, session: ev.sessionId, title: shortTitle(ev), error: ev.error?.type || 'limite', ip: ip || '', outcome });
  if (state.lastEvents.length > 20) state.lastEvents = state.lastEvents.slice(-20);
}

async function scanServices(cfg, services, state, startedAt, queue) {
  const now = Date.now();
  const recentMs = cfg.recentMinutes * 60_000;
  for (const svc of services.values()) {
    let list;
    try { list = await api(svc, 'GET', '/api/session?limit=40', undefined, 7000); }
    catch (e) {
      if (!svc.warnedAt || now - svc.warnedAt > 60000) { log(`serviço ${svc.label} [${svc.origin}] sem resposta: ${e.message}`); svc.warnedAt = now; }
      continue;
    }
    if (!list.ok || !list.json) continue;
    const sessions = Array.isArray(list.json) ? list.json : list.json.data || [];
    for (const s of sessions) {
      if (!s || typeof s.id !== 'string') continue;
      const updated = s.time?.updated || s.time?.created || 0;
      if (now - updated > recentMs) continue;

      const key = svc.origin + '|' + s.id;
      const cached = messageCache.get(key);
      let msgs;
      if (cached && cached.updated === updated && now - cached.at < cfg.messageCacheTtlMs) {
        msgs = cached.msgs;
      } else {
        try { msgs = await latestMessages(svc, s.id, 8); } catch { continue; }
        messageCache.set(key, { updated, msgs, at: now });
      }
      if (!msgs.length) continue;

      const lastEv = state.handled[key] || 0;

      // sessão voltou a andar depois de uma continuação → zera a contagem de tentativas
      if (state.streaks[key] && msgs.some(m => m.type === 'idle' && m.outcome === 'succeeded' && (m.time?.created || 0) > lastEv)) {
        delete state.streaks[key];
      }

      const errMsgs = msgs.filter(m => m.error && (m.time?.created || 0) > 0);
      if (!errMsgs.length) continue;
      const latest = errMsgs.reduce((a, b) => (b.time.created || 0) > (a.time.created || 0) ? b : a);
      const evTime = latest.time.created || 0;
      if (evTime <= lastEv) continue;

      if (!isLimitError(cfg, latest.error)) { state.handled[key] = evTime; continue; }

      if (evTime < startedAt - cfg.startGraceMinutes * 60_000) {
        state.handled[key] = evTime;
        log(`limite antigo ignorado (${fmtDateTime(evTime)}) em ${svc.label} · ${shortTitle(s)}`);
        continue;
      }

      const qk = key + '@' + evTime;
      if (queuedKeys.has(qk)) continue;
      queuedKeys.add(qk);
      state.stats.detected = (state.stats.detected || 0) + 1;
      log(`limite detectado: ${svc.label} · ${shortTitle(s)} · ${latest.error.type || 'erro'} · ${String(latest.error.message || '').slice(0, 90)}`);
      queue.push({ key, qk, svc, sessionId: s.id, title: s.title || '', error: latest.error, time: evTime, model: latest.model || s.model || {} });
    }
  }
}

async function handleEvent(cfg, state, ev) {
  const tag = `${ev.svc.label} · ${shortTitle(ev)}`;
  const streakKey = ev.key;
  const providerID = ev.model?.providerID || null;
  let done = false;
  try {
    // 1) o usuário já mandou algo depois do erro? então não há o que continuar
    const pre = await latestMessages(ev.svc, ev.sessionId, 8);
    if (pre.some(m => (m.time?.created || 0) > ev.time && m.type === 'user')) {
      log(`${tag}: já existe mensagem nova depois do erro; nada a fazer`);
      recordEvent(state, ev, '', 'ignorado (usuário continuou)');
      done = true;
      return;
    }

    // 2) solta a trava de espera do provedor e limpa o estado persistido do painel de
    // limite grátis, para a UI destravar depois da rotação.
    clearProviderLimits(cfg, providerID);
    clearFreeLimitState(tag);

    // 3) limite recorrente conta para a saída de emergência por proxy, mas NÃO pausa:
    // rotaciona e reenvia na hora, quantas vezes forem necessárias.
    const streak = state.streaks[streakKey] || 0;
    const pxy = proxyState(state);
    if (streak > 0) {
      pxy.failStreak = (pxy.failStreak || 0) + 1;
      log(`${tag}: limite voltou (${streak} continuação(ões) anteriores); rotacionando de novo sem pausa`);
    }
    pxy.lastLimitAt = Date.now();

    // 4) egresso: proxy ativo (v3) ou troca pelo metodo de rede escolhido no painel Rede
    const net = readArchiveNet();
    const systemChosen = loadBurnState().systemMode === true;
    let ip = '';
    if (pxy.mode === 'proxy' && pxy.url) {
      try {
        const e = await probeProxyEgress(pxy.url, cfg.ipProbeUrl);
        ip = e.ip;
        log(`${tag}: usando egresso do proxy ${pxy.url} (IP ${ip})`);
      } catch (e) {
        log(`${tag}: proxy ativo ficou sem resposta (${e.message}); removendo o proxy dos serviços`);
        await switchToWarp(cfg, state, tag);
      }
    }
    if (!ip && net.ipMethod === 'warp' && cfg.strategy === 'proxy' && cfg.proxies.length && pxy.mode !== 'proxy') {
      await switchToProxy(cfg, state, tag);
      if (pxy.mode === 'proxy' && pxy.url) {
        try { ip = (await probeProxyEgress(pxy.url, cfg.ipProbeUrl)).ip; } catch { ip = ''; }
        if (ip) log(`${tag}: usando egresso do proxy ${pxy.url} (IP ${ip})`);
      }
    }
    if (!ip) {
      // IP novo recente: reaproveita a troca só quando ela aconteceu depois deste erro
      // (outra sessão já rotacionou para ele); erro surgido depois da troca exige IP novo.
      if (lastRotation && lastRotation.at > ev.time && Date.now() - lastRotation.at < cfg.rotateCooldownMs) {
        ip = lastRotation.ip;
        log(`${tag}: usando o IP novo recém-trocado (${ip})`);
      } else if (net.ipMethod === 'custom') {
        log(`${tag}: metodo de rede Comando proprio; WARP nao e tocado`);
        const r = await rotateCustomIp(cfg, net, tag);
        ip = r.ip;
        if (ip) {
          lastRotation = { at: Date.now(), ip };
          state.stats.rotations = (state.stats.rotations || 0) + 1;
        }
      } else if (net.ipMethod === 'auto') {
        log(`${tag}: metodo de rede VPN detectada; delegando a rotacao a VPN do sistema`);
        const r = await rotateAutoVpn(tag);
        ip = r.ip;
        if (ip) {
          lastRotation = { at: Date.now(), ip };
          state.stats.rotations = (state.stats.rotations || 0) + 1;
        }
      } else if (net.ipMethod === 'psiphon') {
        if (systemChosen) {
          try { ip = (await traceEgress(cfg)).ip || ''; } catch {}
          log(`${tag}: Internet normal ativa no painel Rede; Psiphon nao reconectado`);
        } else {
          log(`${tag}: metodo de rede Psiphon; rotacionando o core local`);
          for (;;) {
            if (stopRequested()) return;
            const r = await rotatePsiphonDaemon(cfg, tag);
            if (r.ip) {
              ip = r.ip;
              lastRotation = { at: Date.now(), ip };
              state.stats.rotations = (state.stats.rotations || 0) + 1;
              pxy.failStreak = 0;
              log(`${tag}: Psiphon conectado com IP novo ${ip} (${r.attempts} tentativa(s))`);
              break;
            }
            state.stats.failures = (state.stats.failures || 0) + 1;
            pxy.failStreak = (pxy.failStreak || 0) + 1;
            log(`${tag}: rotacao do Psiphon falhou${r.message ? ' (' + r.message + ')' : ''}; tento de novo em ${Math.round(cfg.rotateFailWaitMs / 1000)}s`);
            await interruptibleSleep(cfg.rotateFailWaitMs);
          }
          const relay = await syncRelayAfterRotation(cfg);
          if (relay.ok) log(`${tag}: relay local em modo ${relay.mode}${relay.upstream ? ' (upstream 127.0.0.1:' + relay.upstream + ')' : ''}`);
        }
      } else if (systemChosen) {
        // Internet normal escolhida no painel Rede: o daemon nao reconecta o WARP por conta
        // propria; a continuacao sai pela rede direta.
        try { ip = (await traceEgress(cfg)).ip || ''; } catch {}
        log(`${tag}: Internet normal ativa no painel Rede; WARP nao reconectado`);
      } else {
        // o IP atual tomou limite: queima o prefixo para a rotação nunca mais entregá-lo
        await markEgressBurned(cfg, tag);
        for (;;) {
          if (stopRequested()) return;
          try {
            const r = await rotateWarp(cfg);
            ip = r.ip;
            lastRotation = { at: Date.now(), ip };
            state.stats.rotations = (state.stats.rotations || 0) + 1;
            pxy.failStreak = 0;
            log(`${tag}: WARP reconectado com IP novo ${ip} (${r.attempts} tentativa(s), estratégia ${r.strategy || '?'})`);
            break;
          } catch (e) {
            state.stats.failures = (state.stats.failures || 0) + 1;
            pxy.failStreak = (pxy.failStreak || 0) + 1;
            log(`${tag}: troca de IP falhou (${pxy.failStreak} sem progresso): ${e.message}; tento de novo em ${Math.round(cfg.rotateFailWaitMs / 1000)}s`);
            if (shouldSwitchToProxy(cfg, state)) {
              await switchToProxy(cfg, state, tag);
              if (pxy.mode === 'proxy' && pxy.url) {
                try { ip = (await probeProxyEgress(pxy.url, cfg.ipProbeUrl)).ip; } catch { ip = ''; }
                if (ip) { log(`${tag}: usando egresso do proxy ${pxy.url} (IP ${ip})`); break; }
              }
            }
            await interruptibleSleep(cfg.rotateFailWaitMs);
          }
        }
        // devolve o relay local do Archive ao modo WARP com a porta atual do proxy
        const relay = await syncRelayAfterRotation(cfg);
        if (relay.ok) log(`${tag}: relay local em modo ${relay.mode}${relay.upstream ? ' (upstream 127.0.0.1:' + relay.upstream + ')' : ''}`);
      }
    }
    if (stopRequested()) return;

    // 5) a sessão continua no erro? (o usuário pode ter mandado algo durante a troca)
    const after = await latestMessages(ev.svc, ev.sessionId, 8).catch(() => []);
    if (after.some(m => (m.time?.created || 0) > ev.time && m.type === 'user')) {
      log(`${tag}: usuário continuou durante a troca; continuação não enviada`);
      recordEvent(state, ev, ip, 'ignorado (usuário continuou)');
      done = true;
      return;
    }

    // 6) envia a continuação, insistindo em erro passageiro
    let loggedFail = 0;
    for (;;) {
      if (stopRequested()) return;
      await waitIdle(ev.svc, ev.sessionId, 20000);
      clearProviderLimits(cfg, providerID);
      try {
        const res = await api(ev.svc, 'POST', `/api/session/${ev.sessionId}/prompt`, { text: cfg.continuation }, 20000);
        if (res.ok) {
          clearFreeLimitState(tag);
          state.stats.continuations = (state.stats.continuations || 0) + 1;
          state.streaks[streakKey] = streak + 1;
          log(`${tag}: continuação enviada com o IP ${ip}`);
          recordEvent(state, ev, ip, 'continuação enviada');
          done = true;
          break;
        }
        if (Date.now() - loggedFail > 30000) { log(`${tag}: envio recusado (HTTP ${res.status} ${String(res.text || '').slice(0, 140)}); tento de novo`); loggedFail = Date.now(); }
      } catch (e) {
        if (Date.now() - loggedFail > 30000) { log(`${tag}: envio falhou (${e.message}); tento de novo`); loggedFail = Date.now(); }
      }
      await interruptibleSleep(750);
    }
  } catch (e) {
    log(`${tag}: erro inesperado ao tratar o limite: ${e.message}`);
  } finally {
    if (done) state.handled[ev.key] = ev.time;
    queuedKeys.delete(ev.qk);
  }
}

async function daemonMain(foreground) {
  ensureStateDir();
  mirrorConsole = foreground;
  try { fs.rmSync(STOP_FILE, { force: true }); } catch {}
  const prior = readPid();
  if (prior && prior !== process.pid && isAlive(prior)) { log(`AutoWARP já está rodando (pid ${prior}); saindo`); return; }
  // Trava atomica: dois daemons subindo juntos nao podem assumir o mesmo pid file.
  try {
    fs.writeFileSync(PID_FILE, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') {
      const holder = readPid();
      if (holder && holder !== process.pid && isAlive(holder)) { log(`AutoWARP já está rodando (pid ${holder}); saindo`); return; }
      try { fs.rmSync(PID_FILE, { force: true }); } catch {}
      fs.writeFileSync(PID_FILE, String(process.pid));
    } else {
      // Arquivo preso por antivirus/indexador: sobrescreve para o daemon nao ficar sem pid.
      fs.writeFileSync(PID_FILE, String(process.pid));
    }
  }
  process.on('unhandledRejection', e => log('rejeição não tratada: ' + (e?.stack || e?.message || e)));
  process.on('SIGINT', () => { stopping = true; });
  process.on('SIGTERM', () => { stopping = true; });

  let cfg = loadConfig();
  let cfgMtime = 0;
  try { cfgMtime = fs.statSync(CONFIG_FILE).mtimeMs; } catch {}
  const state = readState();
  const startedAt = Date.now();
  let lastDiscover = 0;
  let services = new Map();
  const queue = [];
  log(`AutoWARP ${VERSION} iniciado (pid ${process.pid})`);
  proxyState(state);
  if (state.proxy.mode === 'proxy' && state.proxy.url) log(`proxy ativo do ciclo anterior: ${state.proxy.url}`);

  try {
    while (!stopRequested()) {
      // recarga quente da config (o painel do tray grava o config.json)
      let mt = 0;
      try { mt = fs.statSync(CONFIG_FILE).mtimeMs; } catch {}
      if (mt && cfgMtime && mt !== cfgMtime) {
        cfgMtime = mt;
        const prevStrategy = cfg.strategy;
        Object.assign(cfg, loadConfig());
        log(`config recarregada (strategy=${cfg.strategy}, proxies=${cfg.proxies.length}, tentativas=${cfg.warpAttemptsBeforeProxy}, retorno=${cfg.proxyReturnMinutes}min)`);
        const p = proxyState(state);
        if (p.mode === 'proxy' && (cfg.strategy === 'warp' || (cfg.strategy === 'warp-then-proxy' && !cfg.proxies.length))) {
          log('strategy nova não usa mais proxy; voltando ao WARP');
          await switchToWarp(cfg, state, 'proxy');
        } else if (prevStrategy !== 'proxy' && cfg.strategy === 'proxy' && cfg.proxies.length && p.mode !== 'proxy') {
          await switchToProxy(cfg, state, 'proxy');
        }
      }

      try { await proxyHousekeeping(cfg, state); } catch (e) { log('aviso: housekeeping do proxy falhou: ' + e.message); }

      const now = Date.now();
      if (now - lastDiscover > cfg.discoveryTtlMs) {
        try {
          const next = await discover(cfg);
          for (const s of next.values()) {
            if (!services.has(s.origin)) log(`serviço vigiado: ${s.label} v${s.version} em ${s.origin} (${path.relative(HOME, s.file)})`);
          }
          for (const o of services.keys()) if (!next.has(o)) log(`serviço saiu: ${o}`);
          services = next;
          state.services = [...services.values()].map(s => ({ label: s.label, origin: s.origin, version: s.version }));
          lastDiscover = now;
        } catch (e) { log('erro na descoberta de serviços: ' + e.message); }
      }

      try { await scanServices(cfg, services, state, startedAt, queue); } catch (e) { log('erro na varredura: ' + e.message); }

      while (queue.length && !stopRequested()) await handleEvent(cfg, state, queue.shift());

      state.heartbeat = Date.now();
      // poda: eventos de sessões que sumiram há mais de 30 dias
      const cutoff = Date.now() - 30 * 86400_000;
      for (const [k, v] of Object.entries(state.handled)) if (!(v > cutoff)) delete state.handled[k];
      for (const [k, v] of messageCache) if (Date.now() - (v.at || 0) > 3600000) messageCache.delete(k);
      try { writeState(state); } catch (e) { log('aviso: não gravei state.json: ' + e.message); }
      await interruptibleSleep(cfg.pollMs);
    }
  } finally {
    log('AutoWARP encerrado');
    try { if (readPid() === process.pid) fs.rmSync(PID_FILE, { force: true }); } catch {}
    try { fs.rmSync(STOP_FILE, { force: true }); } catch {}
  }
}

// ---------- comandos ----------
function printLogTail(n) {
  try {
    const lines = fs.readFileSync(LOG_FILE, 'utf8').split(/\r?\n/).filter(Boolean);
    for (const line of lines.slice(-n)) console.log(line);
    if (!lines.length) console.log('(log vazio)');
  } catch { console.log('(sem log)'); }
}

async function statusReport() {
  const cfg = loadConfig();
  const pid = readPid();
  const alive = !!(pid && isAlive(pid));
  const st = readState();
  console.log(`AutoWARP: ${alive ? 'ATIVO' : 'parado'}${alive ? ` — pid ${pid} — heartbeat ${fmtAgo(st.heartbeat)}` : ''}`);
  if (alive && st.services?.length) console.log('Vigiando: ' + st.services.map(s => `${s.label} v${s.version} [${s.origin}]`).join('; '));
  else if (alive) console.log('Vigiando: (nenhum serviço encontrado ainda)');
  const w = warpPaths(cfg);
  if (!w.cli) console.log('WARP: warp-cli.exe não encontrado' + (cfg.warpCli ? ` (${cfg.warpCli})` : ''));
  else { try { const first = (await warpRun(cfg, ['status'])).split(/\r?\n/)[0] || ''; console.log('WARP: ' + first); } catch (e) { console.log('WARP: indisponível — ' + e.message); } }
  const s = st.stats || {};
  console.log(`Eventos: ${s.detected || 0} detectado(s), ${s.rotations || 0} troca(s) de IP, ${s.continuations || 0} continuação(ões), ${s.failures || 0} falha(s)`);
  if (st.proxy && st.proxy.mode === 'proxy' && st.proxy.url) {
    console.log(`Saída: PROXY ativo ${st.proxy.url} (desde ${fmtDateTime(st.proxy.since)})`);
  } else {
    const method = readArchiveNet().ipMethod;
    console.log('Saída: ' + (method === 'warp' ? 'WARP (opcional)' : method === 'psiphon' ? 'Psiphon (egress grátis)' : method === 'custom' ? 'Comando próprio (ipCommand)' : 'VPN universal (auto, padrão)'));
  }
  const evs = (st.lastEvents || []).slice(-6);
  if (evs.length) {
    console.log('Últimos eventos:');
    for (const e of evs) console.log(`  ${new Date(e.at).toLocaleString('pt-BR')} · ${e.outcome} · ${e.service} · ${e.title}${e.ip ? ' · IP ' + e.ip : ''} · ${e.error}`);
  }
  if (!alive) console.log('Ative com: autowarp start');
}

async function cmdStart() {
  ensureStateDir();
  const pid = readPid();
  if (pid && isAlive(pid)) { console.log(`AutoWARP já está ativo (pid ${pid}).`); await statusReport(); return 0; }
  try { fs.rmSync(STOP_FILE, { force: true }); } catch {}
  const child = spawn(process.execPath, [SCRIPT, '__daemon'], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
  child.unref();
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    await sleep(200);
    const p = readPid();
    if (p && p === child.pid && isAlive(p)) { console.log(`AutoWARP ativado (pid ${p}).`); await statusReport(); console.log('Para desligar: autowarp stop'); return 0; }
  }
  console.error('AutoWARP não iniciou. Últimas linhas do log:');
  printLogTail(15);
  return 1;
}

async function cmdStop() {
  const pid = readPid();
  if (!pid || !isAlive(pid)) { console.log('AutoWARP não está rodando.'); try { fs.rmSync(PID_FILE, { force: true }); } catch {} return 0; }
  try { ensureStateDir(); fs.writeFileSync(STOP_FILE, String(Date.now())); } catch {}
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline && isAlive(pid)) await sleep(200);
  if (isAlive(pid)) { try { process.kill(pid); } catch {} await sleep(400); }
  try { fs.rmSync(PID_FILE, { force: true }); fs.rmSync(STOP_FILE, { force: true }); } catch {}
  console.log(isAlive(pid) ? `Não consegui encerrar o processo ${pid}.` : 'AutoWARP desligado.');
  return isAlive(pid) ? 1 : 0;
}

async function cmdScan() {
  const cfg = loadConfig();
  const services = await discover(cfg);
  if (!services.size) { console.log('Nenhum serviço ativo da família OpenCode encontrado.'); return 1; }
  for (const svc of services.values()) {
    console.log(`\n${svc.label} v${svc.version} — ${svc.origin} (pid ${svc.pid}; credencial em ${path.relative(HOME, svc.file)})`);
    let list;
    try { list = await api(svc, 'GET', '/api/session?limit=20', undefined, 7000); } catch (e) { console.log('  sem resposta: ' + e.message); continue; }
    const sessions = Array.isArray(list.json) ? list.json : list.json?.data || [];
    let found = 0;
    for (const s of sessions.slice(0, 10)) {
      let msgs = [];
      try { msgs = await latestMessages(svc, s.id, 6); } catch {}
      for (const m of msgs) {
        if (m.error && isLimitError(cfg, m.error)) {
          found++;
          console.log(`  limite: ${shortTitle(s)} — ${m.error.type}: ${String(m.error.message || '').slice(0, 90)} (${fmtDateTime(m.time?.created)})`);
          break;
        }
      }
    }
    if (!found) console.log('  nenhum limite nas últimas sessões');
  }
  console.log('\nWARP: ' + (warpPaths(cfg).cli || 'warp-cli.exe não encontrado'));
  console.log(`Config: ${CONFIG_FILE}${fs.existsSync(CONFIG_FILE) ? '' : ' (padrões)'} · Estado/log: ${STATE_DIR}`);
  return 0;
}

function usage() {
  return [
    'AutoWARP ' + VERSION + ' — troca de IP do WARP + continuação automática quando o limite gratuito bate',
    '',
    'Uso: autowarp <comando>',
    '  start      liga o vigia em segundo plano (padrão)',
    '  stop       desliga',
    '  restart    desliga e liga',
    '  status     estado do vigia, serviços vigiados, WARP e últimos eventos',
    '  scan       só examina: serviços ativos e limites recentes, sem agir',
    '  log [n]    mostra as últimas n linhas do log (padrão 40)',
    '  run        roda o vigia em primeiro plano (debug; Ctrl+C encerra)',
    '',
    'Config opcional: ' + CONFIG_FILE,
    '  strategy: "warp" | "proxy" | "warp-then-proxy" (padrão)',
    '  proxies: ["http://usuario:senha@host:porta", ...]  — usados quando o WARP não resolve',
    '  warpAttemptsBeforeProxy: 5 · proxyReturnMinutes: 60',
    'Estado e log:    ' + STATE_DIR,
  ].join('\n');
}

async function main() {
  const [cmd = 'start', ...args] = process.argv.slice(2);
  switch (cmd) {
    case 'start': return cmdStart();
    case 'stop': return cmdStop();
    case 'restart': await cmdStop(); return cmdStart();
    case 'status': await statusReport(); return 0;
    case 'scan': return cmdScan();
    case 'log': printLogTail(Number(args[0]) > 0 ? Number(args[0]) : 40); return 0;
    case 'run': await daemonMain(true); return 0;
    case '__daemon': await daemonMain(false); return 0;
    case 'version': case '--version': case '-v': console.log(VERSION); return 0;
    case 'help': case '--help': case '-h': console.log(usage()); return 0;
    default: console.error('Comando desconhecido: ' + cmd + '\n'); console.log(usage()); return 2;
  }
}

const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
const selfFile = path.resolve(SCRIPT);
const isEntry = process.platform === 'win32' ? entryFile.toLowerCase() === selfFile.toLowerCase() : entryFile === selfFile;
if (isEntry) main().then(code => { process.exitCode = code ?? 0; }).catch(e => { console.error('autowarp: ' + (e?.stack || e)); process.exitCode = 1; });

export {
  VERSION,
  traceEgress,
  traceViaProxy,
  warpProxyPort,
  rotateWarp,
  parseTraceFields,
  ipPrefix,
  probeProxyEgress,
  parseProxyUrl,
  connectViaProxy,
  proxyEnvPatch,
  applyProxyEnvToFile,
  writeServiceEnv,
  findServiceClis,
  pickCliForServiceFile,
  cliRun,
  applyProxyEnv,
  proxyState,
  shouldSwitchToProxy,
  switchToProxy,
  switchToWarp,
  proxyHousekeeping,
  loadBurnState,
  saveBurnState,
  markEgressBurned,
  readArchiveNet,
  rotateCustomIp,
  rotateAutoVpn,
  postRelayMode,
  syncRelayAfterRotation,
  RELAY_PORT,
};
