#!/usr/bin/env node
'use strict';
// CLI do Arsenal: baixa e instala as ferramentas do manifesto (runtime/defaults/arsenal.json)
// em runtime/arsenal. Usado pelo instalador (pos-extracao) e pelo app (botao do painel
// Arsenal em Preferencias; nao ha instalacao silenciosa em segundo plano).
//   node arsenal-setup.cjs --status [--json]
//   node arsenal-setup.cjs --install [--only id,id] [--root <install>] [--cache <dir>] [--force] [--json]
// Exit codes: 0 completo; 1 uma ou mais ferramentas falharam; 2 uso/erro de manifesto; 3 cancelado.
const path = require('node:path');

function argValue(argv, name) {
  const index = argv.indexOf(name);
  if (index === -1) return null;
  const value = argv[index + 1];
  return value && !value.startsWith('--') ? value : '';
}

function usage() {
  process.stderr.write('uso: arsenal-setup.cjs --status | --install [--only id,id] [--root <dir>] [--cache <dir>] [--force] [--json]\n');
}

async function main(argv) {
  const args = argv.slice(2);
  const root = argValue(args, '--root');
  const cache = argValue(args, '--cache');
  const only = argValue(args, '--only');
  const wantStatus = args.includes('--status');
  const wantInstall = args.includes('--install');
  const asJson = args.includes('--json');
  const force = args.includes('--force');
  if (!wantStatus && !wantInstall) { usage(); return 2; }
  if (root === '' || cache === '') { usage(); return 2; }

  const pathsLib = require(path.join(__dirname, 'paths.cjs'));
  const paths = pathsLib.resolvePaths(root ? { install: path.resolve(root) } : {});
  const arsenal = require(path.join(__dirname, 'arsenal.cjs'));
  const ids = only ? only.split(',').map(id => id.trim()).filter(Boolean) : [];

  let manifest;
  try { manifest = arsenal.loadManifest(paths); }
  catch (error) {
    if (asJson) process.stdout.write(JSON.stringify({ ok: false, error: error.message }) + '\n');
    else process.stderr.write(error.message + '\n');
    return 2;
  }
  const known = new Set(manifest.items.map(item => item.id));
  const unknown = ids.filter(id => !known.has(id));
  if (unknown.length) {
    const message = 'ferramenta desconhecida: ' + unknown.join(', ');
    if (asJson) process.stdout.write(JSON.stringify({ ok: false, error: message }) + '\n');
    else process.stderr.write(message + '\n');
    return 2;
  }

  if (wantStatus && !wantInstall) {
    const status = arsenal.status(paths, cache ? { cacheDir: path.resolve(cache) } : {});
    if (asJson) { process.stdout.write(JSON.stringify({ ok: true, ...status }) + '\n'); return 0; }
    process.stdout.write('Arsenal: ' + status.installed + '/' + status.total + ' (' + (status.bytesInstalled / 1048576).toFixed(1) + ' de ' + (status.bytesTotal / 1048576).toFixed(1) + ' MB baixados)\n');
    process.stdout.write('raiz: ' + status.root + '\n');
    for (const item of status.items) {
      process.stdout.write((item.installed ? '[ok]  ' : '[--]  ') + item.id.padEnd(14) + item.name + ' ' + item.version + ' (' + (item.bytes / 1048576).toFixed(1) + ' MB)' + (item.shims.length ? ' -> ' + item.shims.join(', ') : '') + '\n');
    }
    return 0;
  }

  const log = asJson
    ? payload => { process.stdout.write(JSON.stringify(payload) + '\n'); }
    : payload => {
      if (payload.phase === 'download') {
        if (payload.percent === 0 || payload.percent === 100 || payload.percent % 10 === 0) {
          process.stdout.write('  baixando ' + payload.id + ': ' + payload.percent + '% (' + (payload.received / 1048576).toFixed(1) + '/' + (payload.total / 1048576).toFixed(1) + ' MB)\n');
        }
      } else if (payload.phase === 'start') {
        process.stdout.write('-> ' + payload.id + ' ' + payload.name + ' ' + payload.version + '\n');
      } else if (payload.phase === 'extract') {
        process.stdout.write('  extraindo ' + payload.id + '\n');
      } else if (payload.phase === 'installed') {
        process.stdout.write('  ok ' + payload.id + '\n');
      } else if (payload.phase === 'skip') {
        process.stdout.write('= ' + payload.id + ' ja instalado\n');
      } else if (payload.phase === 'error') {
        process.stderr.write('  FALHA ' + payload.id + ': ' + payload.error + '\n');
      } else if (payload.phase === 'done') {
        process.stdout.write('fim: ' + payload.status.installed + '/' + payload.status.total + ' instalados' + (payload.errors.length ? ', ' + payload.errors.length + ' com falha' : '') + '\n');
        for (const failure of payload.errors) process.stderr.write('  falha ' + failure.id + ': ' + failure.error + '\n');
      }
    };

  let result;
  try {
    result = await arsenal.install(paths, {
      ids,
      force,
      cacheDir: cache ? path.resolve(cache) : undefined,
      onProgress: log
    });
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    if (asJson) process.stdout.write(JSON.stringify({ ok: false, error: message }) + '\n');
    else process.stderr.write(message + '\n');
    return 2;
  }
  if (result.cancelled) return 3;
  return result.errors.length ? 1 : 0;
}

main(process.argv).then(code => { process.exitCode = code; }, error => {
  process.stderr.write((error && error.stack ? error.stack : String(error)) + '\n');
  process.exitCode = 2;
});
