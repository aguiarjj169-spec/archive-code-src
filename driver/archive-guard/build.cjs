#!/usr/bin/env node
// Compila out\archive_guard.sys (x64) com MSVC + headers/libs do WDK.
// Uso: node build.cjs [--wdk <pasta>]
//   --wdk  pasta que contem Include\10.0.x\km (ex.: <WDK NuGet extraido>\c ou
//          C:\Program Files (x86)\Windows Kits\10). Default: env WDK_DIR,
//          .wdk\c ao lado deste script, depois %ProgramFiles(x86)%\Windows Kits\10.
// Saida: out\archive_guard.sys
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const here = __dirname;
const outDir = path.join(here, 'out');
const args = process.argv.slice(2);
const flag = name => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};

function fail(message) {
  console.error('[driver] ERRO:', message);
  process.exit(1);
}

function findWdk() {
  const candidates = [];
  const fromFlag = flag('--wdk');
  if (fromFlag) candidates.push(path.resolve(fromFlag));
  if (process.env.WDK_DIR) candidates.push(path.resolve(process.env.WDK_DIR));
  candidates.push(path.join(here, '.wdk', 'c'));
  if (process.env['ProgramFiles(x86)']) candidates.push(path.join(process.env['ProgramFiles(x86)'], 'Windows Kits', '10'));
  for (const root of candidates) {
    const includeRoot = path.join(root, 'Include');
    if (!fs.existsSync(includeRoot)) continue;
    const versions = fs.readdirSync(includeRoot).filter(v => /^10\.0\.\d+\.\d+$/.test(v)).sort().reverse();
    for (const version of versions) {
      const km = path.join(includeRoot, version, 'km');
      const kmLib = path.join(root, 'Lib', version, 'km', 'x64');
      if (fs.existsSync(path.join(km, 'fltKernel.h')) && fs.existsSync(path.join(kmLib, 'fltMgr.lib'))) {
        return { root, version, km, kmLib };
      }
    }
  }
  return null;
}

function findVcvars() {
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const vswhere = path.join(programFilesX86, 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  if (!fs.existsSync(vswhere)) return null;
  const result = spawnSync(vswhere, [
    '-latest', '-products', '*',
    '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
    '-property', 'installationPath'
  ], { encoding: 'utf8' });
  const root = (result.stdout || '').trim().split(/\r?\n/)[0];
  if (!root) return null;
  const vcvars = path.join(root, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat');
  return fs.existsSync(vcvars) ? vcvars : null;
}

const wdk = findWdk();
if (!wdk) fail('WDK km nao encontrado. Passe --wdk <pasta> (com Include\\10.0.x\\km) ou extraia o pacote NuGet Microsoft.Windows.WDK.x64 em .wdk\\c.');
const vcvars = findVcvars();
if (!vcvars) fail('vcvars64.bat nao encontrado. Instale o Visual Studio Build Tools com C++.');

const source = path.join(here, 'archive_guard.c');
if (!fs.existsSync(source)) fail('fonte ausente: ' + source);
fs.mkdirSync(outDir, { recursive: true });
const obj = path.join(outDir, 'archive_guard.obj');
const sys = path.join(outDir, 'archive_guard.sys');
const cmdPath = path.join(outDir, 'build.cmd');

const cmd = [
  '@echo off',
  'call "' + vcvars + '" >nul',
  'if errorlevel 1 exit /b 1',
  'cl /nologo /c /W4 /WX /wd4324 /GS- /kernel /D_AMD64_ /DAMD64 /I"' + wdk.km + '" /I"' + path.join(wdk.km, 'crt') + '" "' + source + '" /Fo"' + obj + '"',
  'if errorlevel 1 exit /b 1',
  'link /nologo /DRIVER /SUBSYSTEM:NATIVE /ENTRY:DriverEntry /NODEFAULTLIB /OUT:"' + sys + '" "' + obj + '" /LIBPATH:"' + wdk.kmLib + '" ntoskrnl.lib BufferOverflowK.lib hal.lib wdmsec.lib fltMgr.lib',
  'if errorlevel 1 exit /b 1',
  'echo DRIVER_BUILD_OK'
].join('\r\n') + '\r\n';

fs.writeFileSync(cmdPath, cmd, 'ascii');
console.log('[driver] WDK', wdk.root, wdk.version);
console.log('[driver] vcvars', vcvars);
const build = spawnSync('cmd.exe', ['/c', cmdPath], { encoding: 'utf8', cwd: here, maxBuffer: 16 * 1024 * 1024 });
const output = ((build.stdout || '') + (build.stderr || '')).trim();
if (output) console.log(output);
if (build.status !== 0 || !fs.existsSync(sys)) fail('compilacao falhou (exit ' + build.status + ')');
const bytes = fs.readFileSync(sys);
const hash = crypto.createHash('sha256').update(bytes).digest('hex');
console.log('[driver] ok', sys, bytes.length, 'bytes');
console.log('[driver] sha256', hash);
