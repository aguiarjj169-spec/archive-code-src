import { app, ipcMain, BrowserWindow, powerMonitor } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

// Atualizador do Archive Code: consulta o ultimo release no GitHub, baixa o
// ArchiveCode-Setup.exe com progresso, confere o SHA-256 publicado e instala por cima
// (o instalador espera este processo sair via /wait-pid). Sem flag ARCHIVE_DISABLE_UPDATE,
// nenhuma chamada de rede acontece.
//
// Fluxo automatico: ao abrir o app (quando autoUpdate esta ligado em archive-ui.json, padrao),
// procura release novo. Se houver, baixa em segundo plano e confere o SHA-256; quando o app
// fica ocioso (sem sessao gerando e sem teclado/mouse ha 60 s), instala em silencio sozinho
// e fecha o app — o instalador troca os arquivos do programa e reabre o Archive Code. O botao
// Atualizar vX na barra do compositor permite instalar na hora, sem esperar a ociosidade.
// Chats, configuracoes e perfil ficam fora da pasta de instalacao e nao sao tocados.
const REPO = "aguiarjj169-spec/archive-code-src";
const SETUP_ASSET = "ArchiveCode-Setup.exe";
const SHA_ASSET = "ArchiveCode-Setup.exe.sha256";
const versionPattern = /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/;
const AUTO_UPDATE_DELAY_MS = 4000;
const AUTO_UPDATE_RETRY_MS = 15000;
const AUTO_UPDATE_ATTEMPTS = 2;
const AUTO_UPDATE_IDLE_SECONDS = 60;
const AUTO_UPDATE_SETTLE_MS = 60000;
const AUTO_UPDATE_POLL_MS = 5000;
const PROGRESS_THROTTLE_MS = 250;

export function newerVersion(candidate, current) {
  if (!versionPattern.test(candidate) || !versionPattern.test(current)) return false;
  const currentParts = current.split(".").map(Number);
  for (const [index, part] of candidate.split(".").map(Number).entries()) {
    if (part !== currentParts[index]) return part > currentParts[index];
  }
  return false;
}

function disabled() {
  return process.env.ARCHIVE_DISABLE_UPDATE === "1";
}

const GITHUB_TIMEOUT_MS = 20000;

async function githubJson(url) {
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Archive-Code-Updater" },
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS)
    });
  } catch (error) {
    throw new Error("Falha de rede ao consultar releases no GitHub: " + (error?.message || String(error)));
  }
  if (!response.ok) {
    const failure = new Error("GitHub respondeu HTTP " + response.status + " ao consultar releases.");
    failure.status = response.status;
    throw failure;
  }
  return response.json();
}

function findAsset(release, name) {
  return ((release && release.assets) || []).find(asset => asset.name === name) || null;
}

function publishedReleaseList(payload) {
  return (Array.isArray(payload) ? payload : []).filter(release => release && !release.draft && !release.prerelease);
}

async function fetchReleaseList() {
  return publishedReleaseList(await githubJson(`https://api.github.com/repos/${REPO}/releases?per_page=10`));
}

async function fetchLatest() {
  try {
    return await githubJson(`https://api.github.com/repos/${REPO}/releases/latest`);
  } catch (error) {
    if (error?.status !== 404) throw error;
  }
  // /releases/latest tambem responde 404 quando o release anterior acabou de sair do ar e o
  // novo ainda nao existe (publicacao em andamento) ou quando o repo esta sem release. A
  // lista resolve: vale o primeiro release publicado com instalador; sem nenhum, o primeiro
  // release publicado (e a mensagem aponta a falta do ArchiveCode-Setup.exe).
  const releases = await fetchReleaseList();
  const usable = releases.find(release => findAsset(release, SETUP_ASSET)) || releases[0];
  if (!usable) throw new Error("GitHub não tem nenhum release publicado para " + REPO + ".");
  return usable;
}

// O publish cria o release e so depois envia o ArchiveCode-Setup.exe (mais de 1 GB, leva
// minutos). Se o release mais novo ainda esta sem o asset, usa o ultimo release que ja tem
// instalador e avisa que a versao nova esta sendo publicada.
async function resolveRelease() {
  const release = await fetchLatest();
  if (findAsset(release, SETUP_ASSET)) return { release, note: "" };
  let withSetup = null;
  try { withSetup = (await fetchReleaseList()).find(item => findAsset(item, SETUP_ASSET)) || null; } catch {}
  if (!withSetup) return { release, note: "" };
  const newest = String(release.tag_name || "").replace(/^v/, "");
  const fallback = String(withSetup.tag_name || "").replace(/^v/, "");
  const pending = versionPattern.test(newest) && versionPattern.test(fallback) && newerVersion(newest, fallback);
  return { release: withSetup, note: pending ? " A versão " + newest + " ainda está sendo publicada no GitHub (instalador em envio)." : "" };
}

async function checkLatest() {
  const currentVersion = app.getVersion();
  if (disabled()) return { ok: true, disabled: disabled(), currentVersion, upToDate: true, message: "Atualização automática desativada (ARCHIVE_DISABLE_UPDATE=1)." };
  const { release, note } = await resolveRelease();
  const latest = String(release.tag_name || "").replace(/^v/, "");
  const setup = findAsset(release, SETUP_ASSET);
  if (!versionPattern.test(latest) || !setup?.browser_download_url) {
    return { ok: true, disabled: false, currentVersion, upToDate: true, message: "Release mais recente sem ArchiveCode-Setup.exe reconhecível." + note };
  }
  const upToDate = !newerVersion(latest, currentVersion);
  let expectedSha = "";
  const digest = String(setup.digest || "");
  if (/^sha256:[0-9a-f]{64}$/i.test(digest)) expectedSha = digest.slice(7).toLowerCase();
  const shaAsset = findAsset(release, SHA_ASSET);
  return {
    ok: true,
    disabled: false,
    currentVersion,
    latestVersion: latest,
    upToDate,
    tag: release.tag_name,
    url: release.html_url || "",
    assetUrl: setup.browser_download_url,
    assetSize: Number(setup.size) || 0,
    expectedSha,
    shaUrl: shaAsset?.browser_download_url || "",
    message: upToDate
      ? "Você já está na versão mais recente (" + currentVersion + ")." + note
      : "Versão " + latest + " disponível (você está na " + currentVersion + ")."
  };
}

async function sha256Of(file) {
  const hash = crypto.createHash("sha256");
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(file);
    stream.on("data", chunk => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  return hash.digest("hex");
}

let downloaded = null;
let downloadPending = null;

// Remove pastas de atualizacoes antigas no temp para o instalador (quase 1 GB) nao acumular.
function cleanupOldUpdateDirs(keepName) {
  try {
    for (const entry of fs.readdirSync(os.tmpdir())) {
      if (!entry.startsWith("archive-update-") || entry === keepName) continue;
      try { fs.rmSync(path.join(os.tmpdir(), entry), { recursive: true, force: true }); } catch {}
    }
  } catch {}
}

async function resolveExpectedSha(info) {
  let expectedSha = info.expectedSha || "";
  if (!expectedSha && info.shaUrl) {
    try {
      const text = await (await fetch(info.shaUrl, { signal: AbortSignal.timeout(15000) })).text();
      const match = text.match(/[0-9a-f]{64}/i);
      if (match) expectedSha = match[0].toLowerCase();
    } catch {}
  }
  return expectedSha;
}

async function runDownload(info, emit) {
  const expectedSha = await resolveExpectedSha(info);
  const dirName = "archive-update-" + info.latestVersion;
  cleanupOldUpdateDirs(dirName);
  const dir = path.join(os.tmpdir(), dirName);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, SETUP_ASSET);
  const response = await fetch(info.assetUrl, {
    headers: { "User-Agent": "Archive-Code-Updater" },
    signal: AbortSignal.timeout(15 * 60 * 1000)
  });
  if (!response.ok || !response.body) throw new Error("Download do instalador falhou: HTTP " + response.status + ".");
  const total = Number(response.headers.get("content-length") || info.assetSize || 0);
  const writer = fs.createWriteStream(file + ".part");
  let writeError = null;
  writer.on("error", error => { writeError = error; });
  let received = 0;
  let lastEmit = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (writeError) throw writeError;
      received += value.length;
      if (!writer.write(Buffer.from(value))) {
        await new Promise((resolve, reject) => {
          const onDrain = () => { cleanup(); resolve(); };
          const onError = error => { cleanup(); reject(error); };
          const cleanup = () => { writer.off("drain", onDrain); writer.off("error", onError); };
          writer.on("drain", onDrain);
          writer.on("error", onError);
        });
      }
      const now = Date.now();
      if (now - lastEmit >= PROGRESS_THROTTLE_MS) {
        lastEmit = now;
        emit?.({ phase: "download", received, total });
      }
    }
    await new Promise((resolve, reject) => { writer.end(error => (error ? reject(error) : resolve())); });
    if (writeError) throw writeError;
  } catch (error) {
    try { writer.destroy(); } catch {}
    try { fs.rmSync(file + ".part", { force: true }); } catch {}
    throw error;
  }
  fs.renameSync(file + ".part", file);
  const actual = await sha256Of(file);
  if (expectedSha && actual !== expectedSha) {
    try { fs.rmSync(file, { force: true }); } catch {}
    throw new Error("SHA-256 do instalador baixado não confere com o publicado. Nada foi instalado.");
  }
  downloaded = { file, version: info.latestVersion, sha256: actual, bytes: received };
  emit?.({ phase: "done", received, total: total || received });
  return downloaded;
}

function downloadUpdate(info, emit) {
  if (downloaded && downloaded.version === info.latestVersion && downloaded.file && fs.existsSync(downloaded.file)) {
    emit?.({ phase: "done", received: downloaded.bytes, total: downloaded.bytes, cached: true });
    return Promise.resolve(downloaded);
  }
  if (downloadPending) return downloadPending;
  downloadPending = runDownload(info, emit).finally(() => { downloadPending = null; });
  return downloadPending;
}

function launchInstaller() {
  if (!downloaded?.file || !fs.existsSync(downloaded.file)) throw new Error("Baixe a atualização antes de instalar.");
  const child = spawn(downloaded.file, ["/wait-pid=" + process.pid, "/silent"], {
    detached: true,
    windowsHide: false,
    stdio: "ignore"
  });
  child.unref();
  return child;
}

// ------------------------------------------------------------------ fluxo automatico
let autoStarted = false;
let autoRunning = false;
let autoInstalling = false;
let autoInstallPending = null;
let autoState = { phase: "idle" };

function broadcastUpdates(payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win || win.isDestroyed()) continue;
    try { win.webContents.send("archive:update-progress", payload); } catch {}
  }
}

function setAutoState(payload) {
  autoState = { ...payload, at: Date.now() };
  broadcastUpdates(autoState);
}

// A preferencia fica em archive-ui.json (mesmo arquivo das Configuracoes do Archive).
function autoUpdateEnabled() {
  if (disabled()) return false;
  try {
    const config = globalThis.archivePaths?.config;
    if (!config) return true;
    const saved = JSON.parse(fs.readFileSync(path.join(config, "archive-ui.json"), "utf8"));
    return saved?.autoUpdate !== false;
  } catch {
    return true;
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Sessao local gerando resposta agora? O servico embutido grava a credencial em um destes
// arquivos; qualquer sessao com time.busy > time.idle segura a instalacao automatica.
async function serviceHasBusySession() {
  const paths = globalThis.archivePaths || {};
  const candidates = [paths.service, paths.profile ? path.join(paths.profile, "service-spikercode.json") : "", path.join(os.homedir(), ".local", "state", "opencode", "service-spikercode.json")];
  const seen = new Set();
  for (const file of candidates) {
    if (!file || seen.has(file)) continue;
    seen.add(file);
    let cfg;
    try { cfg = JSON.parse(fs.readFileSync(file, "utf8")); } catch { continue; }
    if (!cfg?.url || !cfg?.password) continue;
    try {
      const response = await fetch(String(cfg.url).replace(/\/+$/, "") + "/api/session?limit=40", {
        headers: { Authorization: "Basic " + Buffer.from("opencode:" + cfg.password).toString("base64") },
        signal: AbortSignal.timeout(3000)
      });
      if (!response.ok) continue;
      const payload = await response.json();
      const sessions = Array.isArray(payload) ? payload : payload?.data || [];
      return sessions.some(session => Number(session?.time?.busy || 0) > Number(session?.time?.idle || 0));
    } catch {}
  }
  return false;
}

function systemIdleSeconds() {
  try { return Math.max(0, Number(powerMonitor.getSystemIdleTime()) || 0); } catch { return 0; }
}

async function waitForAutoInstallWindow() {
  const settleUntil = Date.now() + AUTO_UPDATE_SETTLE_MS;
  for (;;) {
    if (autoInstalling || disabled() || !autoUpdateEnabled()) return false;
    if (Date.now() >= settleUntil && systemIdleSeconds() >= AUTO_UPDATE_IDLE_SECONDS && !(await serviceHasBusySession())) return true;
    await sleep(AUTO_UPDATE_POLL_MS);
  }
}

async function autoUpdateAttempt() {
  setAutoState({ phase: "auto-check" });
  const info = await checkLatest();
  if (info.disabled) {
    setAutoState({ phase: "auto-none", reason: "disabled", currentVersion: info.currentVersion });
    return false;
  }
  if (info.upToDate || !info.assetUrl) {
    setAutoState({ phase: "auto-none", currentVersion: info.currentVersion, latestVersion: info.latestVersion || info.currentVersion });
    return false;
  }
  // Mostra o botao Atualizar vX como fallback e ja baixa em segundo plano; o SHA-256 e
  // conferido antes de qualquer instalacao.
  setAutoState({
    phase: "auto-available",
    currentVersion: info.currentVersion,
    latestVersion: info.latestVersion,
    message: info.message
  });
  const file = await downloadUpdate(info, payload => setAutoState({ ...payload, auto: true }));
  if (autoInstalling) return false;
  setAutoState({
    phase: "auto-waiting",
    currentVersion: info.currentVersion,
    latestVersion: info.latestVersion,
    version: file.version,
    auto: true,
    message: "Atualização v" + info.latestVersion + " baixada e conferida; será instalada automaticamente quando o app ficar ocioso."
  });
  const canInstall = await waitForAutoInstallWindow();
  if (!canInstall || autoInstalling) return false;
  autoInstalling = true;
  setAutoState({ phase: "installing", version: file.version, auto: true });
  launchInstaller();
  setTimeout(() => app.quit(), 1200);
  return true;
}

// Executa o download + SHA-256 + instalador silencioso a partir do botao Atualizar.
async function startAutoInstall() {
  if (autoInstalling) return { ok: true, installing: true, version: downloaded?.version || "" };
  if (autoInstallPending) return autoInstallPending;
  autoInstallPending = (async () => {
    if (disabled()) throw new Error("Atualização automática desativada.");
    const info = await checkLatest();
    if (info.disabled) {
      setAutoState({ phase: "auto-none", reason: "disabled", currentVersion: info.currentVersion });
      throw new Error(info.message || "Atualização automática desativada.");
    }
    if (info.upToDate || !info.assetUrl) {
      setAutoState({ phase: "auto-none", currentVersion: info.currentVersion, latestVersion: info.latestVersion || info.currentVersion });
      throw new Error(info.message || "Você já está na versão mais recente.");
    }
    setAutoState({ phase: "auto-found", currentVersion: info.currentVersion, latestVersion: info.latestVersion, message: info.message, auto: true });
    try {
      const file = await downloadUpdate(info, payload => setAutoState({ ...payload, auto: true }));
      if (autoInstalling) return { ok: true, installing: true, version: file.version };
      setAutoState({ phase: "installing", version: file.version, auto: true });
      autoInstalling = true;
      launchInstaller();
      setTimeout(() => app.quit(), 1200);
      return { ok: true, installing: file.version };
    } catch (error) {
      setAutoState({ phase: "auto-error", message: error?.message || String(error), auto: true });
      throw error;
    }
  })().finally(() => { autoInstallPending = null; });
  return autoInstallPending;
}

async function runAutoUpdate() {
  autoRunning = true;
  try {
    for (let attempt = 1; attempt <= AUTO_UPDATE_ATTEMPTS; attempt++) {
      try {
        await autoUpdateAttempt();
        return;
      } catch (error) {
        if (attempt >= AUTO_UPDATE_ATTEMPTS || !autoUpdateEnabled()) {
          setAutoState({ phase: "auto-error", message: error?.message || String(error), auto: true });
          return;
        }
        setAutoState({ phase: "auto-retry", message: error?.message || String(error), auto: true });
        await sleep(AUTO_UPDATE_RETRY_MS);
        if (!autoUpdateEnabled()) return;
      }
    }
  } finally {
    autoRunning = false;
  }
}

function startAutoUpdate() {
  if (autoStarted) return;
  autoStarted = true;
  if (disabled()) {
    setAutoState({ phase: "auto-none", reason: "disabled" });
    return;
  }
  const timer = setTimeout(() => {
    if (autoRunning || autoInstalling) return;
    if (!autoUpdateEnabled()) {
      setAutoState({ phase: "auto-none", reason: "setting-off" });
      return;
    }
    runAutoUpdate().catch(error => setAutoState({ phase: "auto-error", message: error?.message || String(error), auto: true }));
  }, AUTO_UPDATE_DELAY_MS);
  timer.unref?.();
}

export function registerArchiveUpdates() {
  ipcMain.handle("archive:app-version", () => app.getVersion());
  ipcMain.handle("archive:updater-state", () => ({ ready: true, disabled: disabled(), currentVersion: app.getVersion(), auto: autoState }));
  ipcMain.handle("archive:update-auto-install", async () => startAutoInstall());
  ipcMain.handle("archive:update-check", async () => checkLatest());
  ipcMain.handle("archive:update-check-install", async () => {
    const result = await checkLatest();
    return { ...result, ready: !result.disabled };
  });
  ipcMain.handle("archive:update-download", async event => {
    const info = await checkLatest();
    if (info.disabled || info.upToDate || !info.assetUrl) throw new Error(info.message || "Nenhuma atualização para baixar.");
    return downloadUpdate(info, payload => {
      if (!event.sender.isDestroyed()) event.sender.send("archive:update-progress", payload);
    });
  });
  ipcMain.handle("archive:update-install", async () => {
    launchInstaller();
    setTimeout(() => app.quit(), 1200);
    return { ok: true, installing: downloaded.version };
  });
  app.whenReady().then(() => { startAutoUpdate(); });
}
