'use strict';
// Arsenal do Archive Code: baixa, confere SHA-256 e instala ferramentas de engenharia
// reversa/crack em runtime/arsenal a partir do manifesto runtime/defaults/arsenal.json.
// Falha fecha: item so entra no estado depois de extraido e conferido; download parcial
// fica em .part e retoma por Range; hash divergente apaga o arquivo e baixa de novo.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const https = require('node:https');
const { spawn } = require('node:child_process');

const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);
const SHIM_KINDS = new Set(['exe', 'bat', 'jar']);

let active = null;
let lastProgress = null;

function runtimeDir(paths) { return path.join(paths.install, 'runtime'); }
function manifestPath(paths) { return path.join(runtimeDir(paths), 'defaults', 'arsenal.json'); }
function rootDir(paths) { return paths.arsenal || path.join(runtimeDir(paths), 'arsenal'); }
function binDir(paths) { return path.join(rootDir(paths), 'bin'); }
function cacheDir(paths, override) {
  if (override) return override;
  return paths.cache ? path.join(paths.cache, 'arsenal') : path.join(rootDir(paths), '.cache');
}
function statePath(paths) { return path.join(rootDir(paths), 'state.json'); }
function itemTarget(paths, item) { return path.join(rootDir(paths), item.installTo || item.id); }
function envInfo(paths) {
  const root = rootDir(paths);
  const javaHome = path.join(root, 'temurin25');
  return { root, bin: path.join(root, 'bin'), javaHome, javaBin: path.join(javaHome, 'bin') };
}

function normalizeRel(value) { return String(value).replace(/\\/g, '/'); }

function loadManifest(paths) {
  const file = manifestPath(paths);
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); }
  catch { throw new Error('Manifesto do Arsenal ausente em ' + file); }
  let data;
  try { data = JSON.parse(raw); }
  catch (error) { throw new Error('Manifesto do Arsenal invalido: ' + error.message); }
  if (!data || data.schema !== 1 || !Array.isArray(data.items) || !data.items.length) {
    throw new Error('Manifesto do Arsenal sem itens (schema 1).');
  }
  const seen = new Set();
  for (const item of data.items) {
    const label = item && item.id ? item.id : '(sem id)';
    if (!item || !ID_RE.test(item.id || '')) throw new Error('Arsenal: id invalido em ' + label);
    if (seen.has(item.id)) throw new Error('Arsenal: id duplicado ' + item.id);
    seen.add(item.id);
    if (typeof item.name !== 'string' || !item.name || typeof item.version !== 'string' || !item.version || typeof item.why !== 'string' || !item.why) {
      throw new Error('Arsenal: ' + label + ' sem name/version/why');
    }
    if (typeof item.url !== 'string' || !item.url.startsWith('https://')) throw new Error('Arsenal: URL invalida em ' + label);
    if (!SHA256_RE.test(String(item.sha256 || '').toLowerCase())) throw new Error('Arsenal: sha256 invalido em ' + label);
    if (!Number.isInteger(item.size) || item.size <= 0) throw new Error('Arsenal: size invalido em ' + label);
    if (item.mode !== undefined && !['file', 'merge'].includes(item.mode)) throw new Error('Arsenal: mode invalido em ' + label);
    if (item.installTo !== undefined && !/^[a-z0-9][a-z0-9._-]*$/i.test(String(item.installTo))) throw new Error('Arsenal: installTo invalido em ' + label);
    if (item.strip !== undefined && !/^[A-Za-z0-9._+ -]+$/.test(String(item.strip))) throw new Error('Arsenal: strip invalido em ' + label);
    if (item.file !== undefined && !/^[A-Za-z0-9._ +-]+$/.test(String(item.file))) throw new Error('Arsenal: file invalido em ' + label);
    if (item.only !== undefined && (!Array.isArray(item.only) || !item.only.every(p => typeof p === 'string' && p))) throw new Error('Arsenal: only invalido em ' + label);
    if (item.remap !== undefined) {
      if (!Array.isArray(item.remap) || !item.remap.every(pair => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && typeof pair[1] === 'string')) {
        throw new Error('Arsenal: remap invalido em ' + label);
      }
    }
    if (item.check !== undefined && (!Array.isArray(item.check) || !item.check.every(p => typeof p === 'string' && p))) throw new Error('Arsenal: check invalido em ' + label);
    if (item.shims !== undefined) {
      if (!Array.isArray(item.shims)) throw new Error('Arsenal: shims invalido em ' + label);
      for (const shim of item.shims) {
        if (!shim || !ID_RE.test(shim.name || '') || typeof shim.path !== 'string' || !shim.path) throw new Error('Arsenal: shim invalido em ' + label);
        if (shim.kind !== undefined && !SHIM_KINDS.has(shim.kind)) throw new Error('Arsenal: shim.kind invalido em ' + label + '/' + shim.name);
      }
    }
  }
  return data;
}

function checkPaths(item) {
  if (Array.isArray(item.check) && item.check.length) return item.check.map(normalizeRel);
  if (Array.isArray(item.shims) && item.shims.length) return item.shims.map(shim => normalizeRel(shim.path));
  return item.file ? [normalizeRel(item.file)] : [];
}

function readState(paths) {
  try {
    const data = JSON.parse(fs.readFileSync(statePath(paths), 'utf8'));
    if (data && typeof data === 'object' && data.items && typeof data.items === 'object' && !Array.isArray(data.items)) return data;
  } catch {}
  return { items: {} };
}

function writeState(paths, state) {
  fs.mkdirSync(rootDir(paths), { recursive: true });
  const file = statePath(paths);
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function isInstalled(paths, item, state) {
  const entry = state && state.items ? state.items[item.id] : null;
  if (!entry || entry.version !== item.version || entry.sha256 !== item.sha256) return false;
  const base = itemTarget(paths, item);
  return checkPaths(item).every(rel => {
    try {
      const file = path.join(base, ...rel.split('/'));
      return fs.statSync(file).size > 0;
    } catch { return false; }
  });
}

function status(paths, options = {}) {
  const root = rootDir(paths);
  let manifest;
  try { manifest = loadManifest(paths); }
  catch (error) {
    return { root, error: error.message, total: 0, installed: 0, bytesTotal: 0, bytesInstalled: 0, items: [], busy: !!active, progress: lastProgress, cacheDir: cacheDir(paths, options.cacheDir) };
  }
  const state = readState(paths);
  const items = manifest.items.map(item => {
    const installed = isInstalled(paths, item, state);
    const entry = state.items[item.id] || {};
    return {
      id: item.id,
      name: item.name,
      version: item.version,
      group: item.group || 're',
      why: item.why,
      bytes: item.size,
      installed,
      installedVersion: installed ? (entry.version || '') : '',
      installedAt: installed ? (entry.at || '') : '',
      shims: (item.shims || []).map(shim => shim.name)
    };
  });
  const bytesTotal = items.reduce((sum, it) => sum + it.bytes, 0);
  const bytesInstalled = items.reduce((sum, it) => sum + (it.installed ? it.bytes : 0), 0);
  return {
    root,
    bin: binDir(paths),
    cacheDir: cacheDir(paths, options.cacheDir),
    manifestVersion: manifest.version || 1,
    total: items.length,
    installed: items.filter(it => it.installed).length,
    bytesTotal,
    bytesInstalled,
    items,
    busy: !!active,
    progress: lastProgress
  };
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function requestOnce(url, partFile, expectedSize, onChunk, signal, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    let have = 0;
    try { have = fs.existsSync(partFile) ? fs.statSync(partFile).size : 0; } catch { have = 0; }
    if (have > expectedSize) { try { fs.rmSync(partFile, { force: true }); } catch {} have = 0; }
    if (have === expectedSize) return resolve({ skipped: true });

    const headers = { 'User-Agent': 'ArchiveCode-Arsenal', 'Accept': '*/*' };
    if (have > 0) headers.Range = 'bytes=' + have + '-';

    let req;
    try {
      req = https.get(url, { headers }, res => {
        const code = res.statusCode || 0;
        if (REDIRECT_CODES.has(code) && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          return requestOnce(next, partFile, expectedSize, onChunk, signal, redirectsLeft - 1).then(resolve, reject);
        }
        if (code === 416 && have > 0) {
          res.resume();
          return resolve({ skipped: false, bytes: have });
        }
        if (!(code === 200 || (code === 206 && have > 0))) {
          res.resume();
          return reject(new Error('HTTP ' + code + ' em ' + url));
        }
        const append = code === 206 && have > 0;
        if (!append) have = 0;
        let out;
        try { out = fs.createWriteStream(partFile, { flags: append ? 'a' : 'w' }); }
        catch (error) { res.resume(); return reject(error); }
        let received = have;
        let settled = false;
        const fail = error => {
          if (settled) return;
          settled = true;
          try { res.destroy(); } catch {}
          try { out.destroy(); } catch {}
          reject(error);
        };
        res.on('data', chunk => {
          if (settled) return;
          received += chunk.length;
          if (received > expectedSize) return fail(new Error('Resposta maior que o tamanho esperado (' + expectedSize + ' bytes).'));
          if (onChunk) onChunk(received, expectedSize);
        });
        res.on('aborted', () => fail(new Error('Conexao interrompida durante o download.')));
        res.on('error', error => fail(error));
        out.on('error', error => fail(error));
        out.on('finish', () => {
          if (settled) return;
          settled = true;
          resolve({ skipped: false, bytes: received });
        });
        res.pipe(out);
      });
    } catch (error) {
      return reject(error);
    }
    req.setTimeout(60000, () => req.destroy(new Error('Tempo esgotado sem dados (60s).')));
    req.on('error', error => { if (!/aborted|socket hang up/i.test(error.message || '')) reject(error); else reject(error); });
    if (signal) {
      if (signal.aborted) { try { req.destroy(new Error('Cancelado.')); } catch {} return; }
      signal.addEventListener('abort', () => { try { req.destroy(new Error('Cancelado.')); } catch {} }, { once: true });
    }
  });
}

function hashFile(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(file);
    stream.on('error', reject);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function verifyArchive(partFile, item) {
  const stat = fs.statSync(partFile);
  if (stat.size !== item.size) throw new Error('tamanho divergente: ' + stat.size + ' de ' + item.size + ' bytes');
  const digest = await hashFile(partFile);
  const expected = String(item.sha256).toLowerCase();
  if (digest !== expected) throw new Error('SHA-256 divergente: obtido ' + digest + ', esperado ' + expected);
  return digest;
}

async function fetchItem(item, paths, cachePath, report, signal) {
  fs.mkdirSync(cachePath, { recursive: true });
  const base = path.basename(new URL(item.url).pathname) || item.id + '.bin';
  const partFile = path.join(cachePath, item.id + '-' + base + '.part');
  let lastPct = -1;
  let lastEmit = 0;
  const onChunk = (received, total) => {
    const now = Date.now();
    const pct = total > 0 ? Math.min(100, Math.floor(received * 100 / total)) : 0;
    if (pct !== lastPct && (now - lastEmit > 200 || pct === 100)) {
      lastPct = pct;
      lastEmit = now;
      report({ phase: 'download', id: item.id, percent: pct, received, total });
    }
  };
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await requestOnce(item.url, partFile, item.size, onChunk, signal);
      await verifyArchive(partFile, item);
      return partFile;
    } catch (error) {
      lastError = error;
      if (signal && signal.aborted) throw new Error('Instalacao do Arsenal cancelada.');
      if (/SHA-256 divergente/.test(error.message || '') || /maior que o tamanho/.test(error.message || '')) {
        try { fs.rmSync(partFile, { force: true }); } catch {}
      }
      if (attempt < 3) await sleep(1200 * attempt);
    }
  }
  throw new Error('download de ' + item.id + ' falhou: ' + (lastError && lastError.message ? lastError.message : String(lastError)));
}

function tarExe() {
  if (process.platform === 'win32') {
    const system = process.env.SystemRoot || 'C:\\Windows';
    return path.join(system, 'System32', 'tar.exe');
  }
  return 'tar';
}

function extractArchive(archive, destination, signal) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(tarExe(), ['-xf', archive, '-C', destination], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    } catch (error) {
      return reject(new Error('tar indisponivel: ' + error.message));
    }
    if (active) active.child = child;
    let stderr = '';
    child.stderr.on('data', chunk => { if (stderr.length < 4000) stderr += String(chunk); });
    const onAbort = () => { try { child.kill(); } catch {} };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    child.on('error', error => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (active && active.child === child) active.child = null;
      reject(new Error('falha ao chamar tar: ' + error.message));
    });
    child.on('close', code => {
      if (signal) signal.removeEventListener('abort', onAbort);
      if (active && active.child === child) active.child = null;
      if (signal && signal.aborted) return reject(new Error('Instalacao do Arsenal cancelada.'));
      if (code === 0) return resolve();
      reject(new Error('tar saiu com codigo ' + code + (stderr.trim() ? ': ' + stderr.trim().slice(0, 300) : '')));
    });
  });
}

function walkFiles(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, base, out);
    else if (entry.isFile()) out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

function mapEntry(rel, item) {
  let value = rel;
  if (Array.isArray(item.only) && item.only.length) {
    const matches = item.only.some(prefix => {
      const clean = prefix.replace(/\/+$/, '');
      return value === clean || value.startsWith(clean + '/');
    });
    if (!matches) return null;
  }
  if (item.strip) {
    const strip = String(item.strip).replace(/\/+$/, '');
    if (value === strip) return null;
    if (value.startsWith(strip + '/')) value = value.slice(strip.length + 1);
  }
  for (const pair of item.remap || []) {
    const from = String(pair[0]).replace(/\/+$/, '') + '/';
    if (value.startsWith(from)) {
      const to = String(pair[1]).replace(/^\/+|\/+$/g, '');
      value = (to ? to + '/' : '') + value.slice(from.length);
      break;
    }
  }
  if (!value || value.startsWith('/') || value.startsWith('../') || value.includes('/../') || value.includes('\\')) {
    throw new Error('caminho invalido no pacote: ' + rel);
  }
  return value;
}

function rmrf(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch {}
}

function copyTreeOverwrite(from, to) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) copyTreeOverwrite(path.join(from, name), path.join(to, name));
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function freeBytes(dir) {
  try {
    const stat = fs.statfsSync(dir);
    return Number(stat.bavail) * Number(stat.bsize);
  } catch { return null; }
}

async function installItem(paths, item, options, report, signal) {
  const root = rootDir(paths);
  const target = itemTarget(paths, item);
  const free = freeBytes(root);
  const need = Math.max(item.size * 4, 128 * 1024 * 1024);
  if (free !== null && free < need) {
    throw new Error('espaco insuficiente em ' + root + ': livre ' + (free / 1048576).toFixed(0) + ' MB, necessario ~' + (need / 1048576).toFixed(0) + ' MB');
  }
  const stage = fs.mkdtempSync(path.join(root, '.staging-' + item.id + '-'));
  let archive = null;
  try {
    archive = await fetchItem(item, paths, cacheDir(paths, options.cacheDir), report, signal);
    if (item.mode === 'file') {
      const name = item.file || path.basename(new URL(item.url).pathname);
      fs.mkdirSync(target, { recursive: true });
      const dest = path.join(target, name);
      const tmp = dest + '.tmp-' + process.pid;
      fs.copyFileSync(archive, tmp);
      fs.renameSync(tmp, dest);
    } else {
      report({ phase: 'extract', id: item.id, name: item.name });
      await extractArchive(archive, stage, signal);
      if (item.mode === 'merge') {
        const destRoot = target;
        if (!fs.existsSync(destRoot)) {
          throw new Error(item.id + ' depende de ' + (item.installTo || item.id) + ' instalado; rode a instalacao completa.');
        }
        let copied = 0;
        for (const rel of walkFiles(stage)) {
          const mapped = mapEntry(rel, item);
          if (!mapped) continue;
          const dest = path.join(destRoot, ...mapped.split('/'));
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(path.join(stage, ...rel.split('/')), dest);
          copied++;
        }
        if (!copied) throw new Error(item.id + ': nenhum arquivo do pacote casou com as regras de instalacao.');
      } else {
        const strip = item.strip ? String(item.strip).replace(/\/+$/, '') : '';
        const source = strip ? path.join(stage, ...strip.split('/')) : stage;
        if (!fs.existsSync(source)) throw new Error(item.id + ': pasta esperada ausente no pacote (' + strip + ')');
        const backup = target + '.old-' + process.pid;
        rmrf(backup);
        if (fs.existsSync(target)) fs.renameSync(target, backup);
        try {
          fs.renameSync(source, target);
        } catch {
          copyTreeOverwrite(source, target);
          rmrf(source);
        }
        rmrf(backup);
      }
    }
    const state = readState(paths);
    state.items[item.id] = { version: item.version, sha256: item.sha256, at: new Date().toISOString() };
    writeState(paths, state);
    try { fs.rmSync(archive, { force: true }); } catch {}
    archive = null;
  } finally {
    rmrf(stage);
  }
}

function shimContent(paths, item, shim) {
  const rel = (item.installTo || item.id) + '\\' + normalizeRel(shim.path).replace(/\//g, '\\');
  const kind = shim.kind || (/\.bat$/i.test(shim.path) ? 'bat' : /\.jar$/i.test(shim.path) ? 'jar' : 'exe');
  const lines = [
    '@echo off',
    'setlocal',
    'for %%I in ("%~dp0..") do set "ARSENAL=%%~fI"',
    'if exist "%ARSENAL%\\temurin25\\bin\\java.exe" set "JAVA_HOME=%ARSENAL%\\temurin25"',
    'set "PATH=%ARSENAL%\\bin;%ARSENAL%\\temurin25\\bin;%PATH%"'
  ];
  if (kind === 'jar') {
    lines.push('set "JAVA=%ARSENAL%\\temurin25\\bin\\java.exe"');
    lines.push('if not exist "%JAVA%" set "JAVA=java"');
    lines.push('"%JAVA%" -jar "%ARSENAL%\\' + rel + '" %*');
  } else if (kind === 'bat') {
    lines.push('call "%ARSENAL%\\' + rel + '" %*');
  } else {
    lines.push('"%ARSENAL%\\' + rel + '" %*');
  }
  lines.push('exit /b %ERRORLEVEL%');
  return lines.join('\r\n') + '\r\n';
}

function writeShims(paths, manifest) {
  const bin = binDir(paths);
  fs.mkdirSync(bin, { recursive: true });
  const wanted = new Map();
  for (const item of manifest.items) {
    const base = itemTarget(paths, item);
    for (const shim of item.shims || []) {
      const rel = normalizeRel(shim.path);
      const exists = fs.existsSync(path.join(base, ...rel.split('/')));
      if (exists) wanted.set(shim.name + '.cmd', shimContent(paths, item, shim));
    }
  }
  for (const [name, content] of wanted) {
    const file = path.join(bin, name);
    let current = '';
    try { current = fs.readFileSync(file, 'utf8'); } catch {}
    if (current !== content) fs.writeFileSync(file, content);
  }
  for (const name of fs.readdirSync(bin)) {
    if (!name.toLowerCase().endsWith('.cmd')) continue;
    if (wanted.has(name)) continue;
    try { fs.rmSync(path.join(bin, name), { force: true }); } catch {}
  }
  return [...wanted.keys()].map(name => name.replace(/\.cmd$/i, ''));
}

async function install(paths, options = {}) {
  if (active) throw new Error('Ja existe uma instalacao do Arsenal em andamento.');
  const manifest = loadManifest(paths);
  const only = Array.isArray(options.ids) && options.ids.length ? new Set(options.ids) : null;
  if (only) {
    for (const id of only) {
      if (!manifest.items.some(item => item.id === id)) throw new Error('Ferramenta desconhecida no Arsenal: ' + id);
    }
  }
  const root = rootDir(paths);
  fs.mkdirSync(root, { recursive: true });
  const report = payload => {
    lastProgress = { ...payload, at: Date.now() };
    try { if (typeof options.onProgress === 'function') options.onProgress(lastProgress); } catch {}
  };
  const controller = new AbortController();
  active = { controller, child: null };
  const errors = [];
  const queue = manifest.items.filter(item => !only || only.has(item.id));
  let cancelled = false;
  try {
    for (const item of queue) {
      if (controller.signal.aborted) { cancelled = true; break; }
      if (!options.force && isInstalled(paths, item, readState(paths))) {
        report({ phase: 'skip', id: item.id, name: item.name });
        continue;
      }
      report({ phase: 'start', id: item.id, name: item.name, version: item.version });
      try {
        await installItem(paths, item, options, report, controller.signal);
        report({ phase: 'installed', id: item.id, name: item.name });
      } catch (error) {
        if (controller.signal.aborted) { cancelled = true; break; }
        const message = error && error.message ? error.message : String(error);
        errors.push({ id: item.id, error: message });
        report({ phase: 'error', id: item.id, name: item.name, error: message });
      }
    }
    try { writeShims(paths, manifest); }
    catch (error) { errors.push({ id: 'shims', error: error && error.message ? error.message : String(error) }); }
  } finally {
    active = null;
  }
  const final = status(paths);
  const result = { ...final, errors, cancelled };
  report({ phase: 'done', status: final, errors, cancelled });
  return result;
}

function cancel() {
  if (!active) return false;
  try { active.controller.abort(); } catch {}
  try { if (active.child) active.child.kill(); } catch {}
  return true;
}

function itemDirById(paths, id) {
  try {
    const manifest = loadManifest(paths);
    const item = manifest.items.find(entry => entry.id === id);
    if (item) return itemTarget(paths, item);
  } catch {}
  return rootDir(paths);
}

module.exports = {
  manifestPath,
  rootDir,
  binDir,
  cacheDir,
  envInfo,
  loadManifest,
  readState,
  status,
  install,
  cancel,
  writeShims,
  itemDirById,
  active: () => !!active,
  lastProgress: () => lastProgress
};
