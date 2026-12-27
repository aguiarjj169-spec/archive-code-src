import { app, ipcMain } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

// Atualizador do Archive Code: consulta o ultimo release no GitHub, baixa o
// ArchiveCode-Setup.exe com progresso, confere o SHA-256 publicado e instala por cima
// (o instalador espera este processo sair via /wait-pid). Sem flag ARCHIVE_DISABLE_UPDATE,
// nenhuma chamada de rede acontece.
const REPO = "aguiarjj169-spec/archive-code";
const SETUP_ASSET = "ArchiveCode-Setup.exe";
const SHA_ASSET = "ArchiveCode-Setup.exe.sha256";
const versionPattern = /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/;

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

async function fetchLatest() {
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "Archive-Code-Updater" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("GitHub respondeu HTTP " + response.status + " ao consultar releases.");
  return response.json();
}

function findAsset(release, name) {
  return (release.assets || []).find(asset => asset.name === name) || null;
}

async function checkLatest() {
  const currentVersion = app.getVersion();
  if (disabled()) return { ok: true, disabled: disabled(), currentVersion, upToDate: true, message: "Atualização automática desativada (ARCHIVE_DISABLE_UPDATE=1)." };
  const release = await fetchLatest();
  const latest = String(release.tag_name || "").replace(/^v/, "");
  const setup = findAsset(release, SETUP_ASSET);
  if (!versionPattern.test(latest) || !setup?.browser_download_url) {
    return { ok: true, disabled: false, currentVersion, upToDate: true, message: "Release mais recente sem ArchiveCode-Setup.exe reconhecível." };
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
      ? "Você já está na versão mais recente (" + currentVersion + ")."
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

export function registerArchiveUpdates() {
  ipcMain.handle("archive:app-version", () => app.getVersion());
  ipcMain.handle("archive:update-status", () => ({ ready: true, disabled: disabled(), currentVersion: app.getVersion() }));
  ipcMain.handle("archive:update-check", async () => checkLatest());
  ipcMain.handle("archive:update-check-install", async () => {
    const result = await checkLatest();
    return { ...result, ready: !result.disabled };
  });
  ipcMain.handle("archive:update-download", async event => {
    if (downloaded?.file && fs.existsSync(downloaded.file)) return downloaded;
    const info = await checkLatest();
    if (info.disabled || info.upToDate || !info.assetUrl) throw new Error(info.message || "Nenhuma atualização para baixar.");
    let expectedSha = info.expectedSha || "";
    if (!expectedSha && info.shaUrl) {
      try {
        const text = await (await fetch(info.shaUrl, { signal: AbortSignal.timeout(15000) })).text();
        const match = text.match(/[0-9a-f]{64}/i);
        if (match) expectedSha = match[0].toLowerCase();
      } catch {}
    }
    const dir = path.join(os.tmpdir(), "archive-update-" + info.latestVersion);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, SETUP_ASSET);
    const response = await fetch(info.assetUrl, {
      headers: { "User-Agent": "Archive-Code-Updater" },
      signal: AbortSignal.timeout(15 * 60 * 1000)
    });
    if (!response.ok || !response.body) throw new Error("Download do instalador falhou: HTTP " + response.status + ".");
    const total = Number(response.headers.get("content-length") || info.assetSize || 0);
    const writer = fs.createWriteStream(file + ".part");
    let received = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      writer.write(Buffer.from(value));
      event.sender.send("archive:update-progress", { phase: "download", received, total });
    }
    await new Promise((resolve, reject) => { writer.end(error => error ? reject(error) : resolve()); });
    fs.renameSync(file + ".part", file);
    const actual = await sha256Of(file);
    if (expectedSha && actual !== expectedSha) {
      try { fs.rmSync(file, { force: true }); } catch {}
      throw new Error("SHA-256 do instalador baixado não confere com o publicado. Nada foi instalado.");
    }
    downloaded = { file, version: info.latestVersion, sha256: actual, bytes: received };
    event.sender.send("archive:update-progress", { phase: "done", received, total });
    return downloaded;
  });
  ipcMain.handle("archive:update-install", async () => {
    if (!downloaded?.file || !fs.existsSync(downloaded.file)) throw new Error("Baixe a atualização antes de instalar.");
    const child = spawn(downloaded.file, ["/wait-pid=" + process.pid, "/silent"], {
      detached: true,
      windowsHide: false,
      stdio: "ignore"
    });
    child.unref();
    setTimeout(() => app.quit(), 1200);
    return { ok: true, installing: downloaded.version };
  });
}
