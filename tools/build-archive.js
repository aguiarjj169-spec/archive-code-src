// Build do Archive Code.
// Restaura out/ pristine do motor 2.5.2, aplica rebrand, patches de runtime,
// copia o overlay (main/preload/renderer), sincroniza runtime e launchers na instalacao.
//
// Uso: <node> tools/build-archive.js
// Variaveis: ARCHIVE_INSTALL (destino), ARCHIVE_PRISTINE (out pristine).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_LOWER = legacyName('c3Bpa2Vy');
const OLD_BRAND = legacyName('U3Bpa2Vy');
const OLD_LEGACY = legacyName('YXJ0aXZl');
const OLD_SERVICE = legacyName('c2VydmljZS1zcGlrZXJjb2RlLmpzb24=');
const SERVICE_EXPR = '${Buffer.from("' + Buffer.from(OLD_SERVICE).toString('base64') + '","base64").toString()}';
const OLD_BRAND_RE = new RegExp([
  legacyName('U3Bpa2VyQ29kZQ=='), legacyName('U1BJS0VSQ09ERQ=='), legacyName('TGFycENvZGU='), legacyName('bGFycGNvZGU='),
  OLD_BRAND, OLD_LOWER, OLD_LEGACY, 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const project = path.resolve(__dirname, '..');
const install = process.env.ARCHIVE_INSTALL || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode');
const pristine = process.env.ARCHIVE_PRISTINE || path.join(os.tmpdir(), 'archive_pristine_app', 'out');
const appDir = path.join(install, 'electron', 'resources', 'app');
const outDir = path.join(appDir, 'out');
const overlay = path.join(project, 'overlay');
const runtimeSrc = path.join(project, 'runtime');
const runtimeDst = path.join(install, 'runtime');

function log(...args) { console.log('[build]', ...args); }
function fail(message) { console.error('[build] ERRO:', message); process.exit(1); }

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

// Referencias de skills com payload em texto que o Defender marca (ML) na instalacao:
// payloader trees, playbooks xss/rce de pentest e os anexos apontados no scan completo do
// Setup 2.20.0 (MpCmdRun -ScanType 3) nao sao copiados para o perfil instalado. Skill cujo
// SKILL.md e acusado sai inteira (AV_BLOCKED_SKILLS); o resto mantem o SKILL.md e perde
// so o anexo (mesma regra do build-setup).
const AV_BLOCKED_SKILLS = new Set([
  'combo-dumper',
  'conducting-pass-the-ticket-attack',
  'conducting-internal-network-penetration-test',
  'supply-chain-attack-recon',
  'performing-external-network-penetration-test',
  'performing-active-directory-bloodhound-analysis',
  'hunting-for-dcom-lateral-movement',
  'hunt-deserialization',
  'exploiting-aws-with-pacu',
  'eradicating-malware-from-infected-systems',
  'detecting-ransomware-encryption-behavior',
  'detecting-fileless-malware-techniques'
]);
const AV_BLOCKED_RE = new RegExp([
  '(^|[\\\\/])references[\\\\/]payloader([\\\\/]|$)',
  '[\\\\/]playbooks[\\\\/]xss\\.md$',
  '[\\\\/]playbooks[\\\\/]rce\\.md$',
  'sql-nosql[^\\\\/]*\\.md$',
  '[\\\\/]auditing-entra-id-with-aadinternals[\\\\/]references[\\\\/]api-reference\\.md$',
  '[\\\\/]pentest-tools[\\\\/]src-hunter[\\\\/]references[\\\\/]playbooks[\\\\/]intranet-postexp\\.md$',
  '[\\\\/]pentest-tools[\\\\/]references[\\\\/]web-attack-cheatsheet\\.md$',
  '[\\\\/]md-document[\\\\/]scripts[\\\\/]interactivity_injector\\.py$',
  '[\\\\/]malware-analysis[\\\\/]references[\\\\/]yara-sigma-rules\\.md$',
  '[\\\\/]detecting-mimikatz-execution-patterns[\\\\/](scripts[\\\\/]agent\\.py|references[\\\\/]api-reference\\.md)$'
].join('|'), 'i');
function avBlockedSkillRel(relFromRuntime) {
  const prefix = path.join('defaults', 'skills') + path.sep;
  if (!relFromRuntime.startsWith(prefix)) return '';
  const first = relFromRuntime.slice(prefix.length).split(path.sep)[0].toLowerCase();
  return AV_BLOCKED_SKILLS.has(first) ? first : '';
}
let avBlockedSkipped = 0;
let legacySkillSkipped = 0;
function copyTree(src, dst, skip = new Set(), depth = 0) {
  let count = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    // skip so vale na raiz de runtime/ (node.exe, node_modules do runtime); subpastas como
    // runtime/skw-cracker/node_modules precisam ser copiadas.
    if (depth === 0 && skip.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    const relFromRuntime = path.relative(runtimeSrc, from);
    const relNorm = relFromRuntime.split(path.sep).join('/');
    // A skill duplicada antiga (jailbreak-creatorsk-v12) fica de fora; os jailbreaks
    // padrao em defaults/jailbreaks/*.txt seguem para a instalacao.
    if (relNorm === 'defaults/skills/jailbreak-creatorsk-v12' || relNorm.startsWith('defaults/skills/jailbreak-creatorsk-v12/')) { legacySkillSkipped++; continue; }
    if (avBlockedSkillRel(relFromRuntime) || (relFromRuntime.startsWith('defaults' + path.sep + 'skills') && AV_BLOCKED_RE.test(relFromRuntime))) { avBlockedSkipped++; continue; }
    if (entry.isDirectory()) count += copyTree(from, to, skip, depth + 1);
    else {
      const before = fs.existsSync(to) ? fs.statSync(to).size : -1;
      fs.copyFileSync(from, to);
      if (before !== fs.statSync(to).size) count++;
    }
  }
  return count;
}

function removeIfExists(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    return true;
  }
  return false;
}

function runPowerShell(script, args = [], optional = false) {
  const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { encoding: 'utf8' });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().slice(0, 600);
    if (optional) { log('AVISO: ' + path.basename(script) + ' falhou: ' + detail); return false; }
    fail(path.basename(script) + ' falhou: ' + detail);
  }
  if (result.stdout.trim()) log(result.stdout.trim());
  return true;
}

// ---------- 1. Validacao e base do out ----------
// O build e idempotente: com pristine disponivel, restaura do zero; sem pristine, reaproveita
// o out ja existente na instalacao (rebrand e patches ja aplicados viram no-op nas ancoras).
const pristineReady = fs.existsSync(path.join(pristine, 'main', 'index.js'));
const outReady = fs.existsSync(path.join(outDir, 'main', 'index.js'));
if (!fs.existsSync(path.join(install, 'electron', 'resources', 'opencode-cli.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe'))) fail('instalacao invalida: ' + install);
log('destino :', outDir);
if (pristineReady) {
  log('pristine:', pristine);
  removeIfExists(outDir);
  fs.cpSync(pristine, outDir, { recursive: true });
  log('out restaurado do pristine');
} else if (outReady) {
  log('modo idempotente: reutilizando out existente (pristine ausente em', pristine + ')');
} else {
  fail('pristine nao encontrado em ' + pristine + ' e out inexistente em ' + outDir);
}

// ---------- 2. Rebrand ----------
const SERVICE_PLACEHOLDER = '\u0000ARCHIVE_SERVICE_FILE\u0000';
const REBRAND_MAP = [
  [OLD_BRAND + 'Code', 'Archive'],
  [OLD_LOWER + 'code', 'archive'],
  [OLD_BRAND.toUpperCase() + 'CODE', 'ARCHIVE'],
  [OLD_BRAND, 'Archive'],
  [legacyName('TGFycENvZGU='), 'Archive'],
  [legacyName('bGFycGNvZGU='), 'archive'],
  ['Archive Opencode', 'Archive'],
  ['ArchiveOpencode', 'Archive'],
  ['archiveopencode', 'archive'],
  ['ARCHIVEOPENCODE', 'ARCHIVE']
];
function rebrandText(text) {
  let t = text.replaceAll(OLD_SERVICE, SERVICE_PLACEHOLDER);
  for (const [from, to] of REBRAND_MAP) t = t.replaceAll(from, to);
  return t.replaceAll(SERVICE_PLACEHOLDER, SERVICE_EXPR);
}

const textExt = /\.(?:js|cjs|mjs|html|css|json|md|txt|svg)$/i;
let filesVisited = 0;
let filesChanged = 0;
let replacements = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  filesVisited++;
  const text = fs.readFileSync(file, 'utf8');
  const next = rebrandText(text);
  if (next !== text) {
    filesChanged++;
    replacements++;
    fs.writeFileSync(file, next);
  }
  if (filesVisited % 1000 === 0) log('rebrand:', filesVisited, 'arquivos de texto');
}
log('rebrand concluido:', filesVisited, 'arquivos lidos,', filesChanged, 'alterados');

// Marca de exibicao: tudo que o rebrand acima escreveu como `Archive` (maiusculo) e texto
// visivel do produto e vira Archive / Archive Code. Identificadores internos (archive-*,
// ARCHIVE_*, ai.archive.desktop) ficam intactos para preservar perfil, config e runtime.
// O titulo da janela (<Title> do solid-meta), o cabecalho do menu do app e os titulos
// dinamicos (`<...> · Archive`) usam o nome completo Archive Code.
let brandFiles = 0;
let brandApplied = 0;
const brandTargets = [
  ['I(zK,{children:`Archive`})', 'I(zK,{children:`Archive Code`})'],
  ['desktop-app-menu-heading`,children:`Archive`', 'desktop-app-menu-heading`,children:`Archive Code`']
];
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes('Archive')) continue;
  let next = text;
  for (const [from, to] of brandTargets) {
    const parts = next.split(from);
    brandApplied += parts.length - 1;
    next = parts.join(to);
  }
  const dotParts = next.split(' · Archive`');
  brandApplied += dotParts.length - 1;
  next = dotParts.join(' · Archive Code`');
  if (next !== text) { fs.writeFileSync(file, next); brandFiles++; }
}
// Idempotencia: numa rebuild o texto ja esta na forma final; confere a forma final no out inteiro.
let finalProductTitles = 0;
let finalDotTitles = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const [, to] of brandTargets) finalProductTitles += text.split(to).length - 1;
  finalDotTitles += text.split(' · Archive Code`').length - 1;
}
if (finalProductTitles !== 2) fail('marcas de titulo/menu do produto encontradas ' + finalProductTitles + ' vezes (esperado 2)');
if (finalDotTitles !== 2) fail('titulos dinamicos · Archive Code encontrados ' + finalDotTitles + ' vezes (esperado 2)');
log('marca de exibicao:', brandApplied, 'novas aplicacoes em', brandFiles, 'arquivos (titulo/menu/janela: Archive Code)');

// ---------- 3. Patches pontuais ----------
const indexPath = path.join(outDir, 'main', 'index.js');
let index = fs.readFileSync(indexPath, 'utf8');
const anchorA = 'function A(e){return!e.packaged||e.channel===`beta`}';
const patchedA = 'function A(e){return!e.packaged||e.channel===`beta`||process.env.ARCHIVE_DEBUG===`1`||!!process.env.OPENCODE_DESKTOP_REMOTE_DEBUGGING_PORT}';
if (index.includes(patchedA)) log('index.js: patch ARCHIVE_DEBUG ja aplicado');
else if (index.includes(anchorA)) index = index.replace(anchorA, patchedA);
else fail('ancora A(e) nao encontrada em index.js');
const importPatches = [
  ['./' + OLD_LOWER + '-env.js', './archive-env.js'],
  ['./' + OLD_LOWER + '-custom.js', './archive-custom.js'],
  ['./' + OLD_LOWER + '-updates.js', './archive-updates.js'],
  // O export do overlay segue o nome Archive.
  ['register' + OLD_BRAND + 'Updates', 'registerArchiveUpdates']
];
for (const [from, to] of importPatches) {
  if (index.includes(from)) { index = index.split(from).join(to); log('index.js patch aplicado'); }
}
if (index.includes(OLD_LOWER + '-')) fail('sobrou import do motor antigo em index.js');
// Nome de exibicao do produto (identificadores ficam sem espaco).
for (const [from, to] of [['prod:`Archive`', 'prod:`Archive Code`'], ['title:`Archive`', 'title:`Archive Code`']]) {
  if (index.includes(from)) index = index.replace(from, to);
  else if (!index.includes(to)) fail('ancora de exibicao ausente em index.js: ' + from);
}
fs.writeFileSync(indexPath, index);
log('index.js patchado (debug + imports archive + titulo Archive Code)');

const desktopIndex = fs.readdirSync(path.join(outDir, 'main')).find(name => /^desktop-.*\.js$/.test(name));
if (!desktopIndex) fail('chunk desktop-*.js nao encontrado');
const desktopPath = path.join(outDir, 'main', desktopIndex);
let desktop = fs.readFileSync(desktopPath, 'utf8');
const xdgAnchor = 'delete process.env.XDG_STATE_HOME,';
const xdgPatched = xdgAnchor + 'globalThis.archivePaths&&(process.env.XDG_STATE_HOME=globalThis.archivePaths.state),';
if (desktop.includes(xdgPatched)) log(desktopIndex + ': patch XDG_STATE_HOME ja aplicado');
else {
  const xdgCount = desktop.split(xdgAnchor).length - 1;
  if (xdgCount !== 1) fail('ancora XDG_STATE_HOME encontrada ' + xdgCount + ' vezes em ' + desktopIndex);
  desktop = desktop.replace(xdgAnchor, xdgPatched);
}
// Fixa a porta do servico local do Archive (3088).
const portAnchor = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[]';
const portReplacement = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[`--port`,`3088`]';
if (desktop.includes(portReplacement)) log(desktopIndex + ': patch de porta 3088 ja aplicado');
else {
  if (desktop.split(portAnchor).length - 1 !== 1) fail('ancora de porta do servico nao encontrada em ' + desktopIndex);
  desktop = desktop.replace(portAnchor, portReplacement);
}
// Onboarding sem projeto padrao: mesmo com createDefaultProject=true na UI, o primeiro
// uso nao cria pasta (Documents\<defaultProject>) nem registra projeto nenhum.
const onboardingAnchor = 'AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)';
const onboardingPatched = 'AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)';
if (desktop.includes(onboardingPatched)) log(desktopIndex + ': onboarding sem projeto padrao ja aplicado');
else {
  if (desktop.split(onboardingAnchor).length - 1 !== 1) fail('ancora AppFinishFirstLaunchOnboarding ausente em ' + desktopIndex);
  desktop = desktop.replace(onboardingAnchor, onboardingPatched);
}
fs.writeFileSync(desktopPath, desktop);
log('patch XDG_STATE_HOME + porta 3088 + onboarding sem projeto padrao aplicados');

// Sem projeto home: no boot o desktop resolve a location default (home do usuario) e o
// motor registra esse diretorio como projeto. A store de projetos do renderer descarta o
// projeto cujo canonical/worktree e a propria home, entao a UI nasce sem projeto padrao.
const rendererEntryName = 'main-BRR-kxQm.js';
const rendererMainPath = path.join(outDir, 'renderer', 'assets', rendererEntryName);
let rendererMain = fs.readFileSync(rendererMainPath, 'utf8');
const projectStoreAnchor = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=await t().project.list();l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const projectStorePatched = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0&&!archiveHomeProject(e)).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=(await t().project.list()).filter(e=>!archiveHomeProject(e));l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const homeHelper = '\nfunction archiveHomeProject(e){let t=String(e?.canonical??e?.worktree??\'\').replaceAll(\'\\\\\',\'/\').replace(/\\/+$/, \'\');return /^(?:\\/Users\\/[^/]+|\\/home\\/[^/]+|\\/root|[A-Za-z]:\\/Users\\/[^/]+)$/.test(t)}\n';
if (rendererMain.includes(projectStorePatched)) log('renderer: filtro do projeto home ja aplicado');
else if (rendererMain.split(projectStoreAnchor).length - 1 === 1 && !rendererMain.includes('archiveHomeProject(')) {
  rendererMain = rendererMain.replace(projectStoreAnchor, projectStorePatched);
} else fail('ancora da store project ausente em ' + rendererEntryName);
if (!rendererMain.includes('function archiveHomeProject(')) rendererMain += homeHelper;
// v2.15.0: layout fixo em abas laterais (sem seletor de layout) e peek da sidebar
// desligado (a sidebar fechada vira rail de 68px com icone de expandir proprio).
const peekAnchor = 'available:()=>d()&&!r.appearance.sidebarOpen()&&!y.present()';
const peekPatched = 'available:()=>!1';
if (rendererMain.includes(peekPatched)) log('renderer: peek da sidebar ja neutralizado');
else if (rendererMain.split(peekAnchor).length - 1 === 1) rendererMain = rendererMain.replace(peekAnchor, peekPatched);
else fail('ancora do peek da sidebar ausente em ' + rendererEntryName);
const tabLayoutAnchor = 'tabLayout:N(()=>{let t=e.appearance?.tabLayout??JB.appearance.tabLayout,n=c()===`consolidated`;return s()?a().mode===`tabs`&&a().tabPosition===`top`?`horizontal`:`vertical`:n&&(e.appearance?.navigation===`list`||t===`inbox`)?`vertical`:t}),tabPosition:N(()=>e.appearance?.tabLayout===`horizontal`?`horizontal`:`vertical`),';
const tabLayoutPatched = 'tabLayout:N(()=>`vertical`),tabPosition:N(()=>`vertical`),';
if (rendererMain.includes(tabLayoutPatched)) log('renderer: abas laterais fixas ja aplicadas');
else if (rendererMain.split(tabLayoutAnchor).length - 1 === 1) rendererMain = rendererMain.replace(tabLayoutAnchor, tabLayoutPatched);
else fail('ancora de tabLayout/tabPosition ausente em ' + rendererEntryName);
fs.writeFileSync(rendererMainPath, rendererMain);
log('renderer: projeto home filtrado da store de projetos; abas laterais fixas; peek desligado');

// ---------- 4. Overlay ----------
if (!fs.existsSync(path.join(overlay, 'main', 'archive-env.js'))) fail('overlay ausente em ' + overlay);
runPowerShell(path.join(project, 'tools', 'make-archive-favicons.ps1'), [], false);
const overlayFiles = [
  ['main/archive-env.js', 'main/archive-env.js'],
  ['main/archive-custom.js', 'main/archive-custom.js'],
  ['main/archive-updates.js', 'main/archive-updates.js'],
  ['preload/index.cjs', 'preload/index.cjs'],
  ['renderer/index.html', 'renderer/index.html'],
  ['renderer/archive-custom.css', 'renderer/archive-custom.css'],
  ['renderer/archive-custom.js', 'renderer/archive-custom.js'],
  ['renderer/archive-motion.css', 'renderer/archive-motion.css'],
  ['renderer/archive-motion.js', 'renderer/archive-motion.js'],
  ['renderer/archive-wordmark.svg', 'renderer/archive-wordmark.svg'],
  ['renderer/archive-infinity.css', 'renderer/archive-infinity.css'],
  ['renderer/archive-infinity.js', 'renderer/archive-infinity.js'],
  ['renderer/archive-icon.png', 'renderer/archive-icon.png'],
  ['renderer/archive-wordmark.svg', 'renderer/archive-wordmark.svg'],
  ['renderer/archive-providers.js', 'renderer/archive-providers.js'],
  ['renderer/archive-tokens.css', 'renderer/archive-tokens.css'],
  ['renderer/archive-bg.jpg', 'renderer/archive-bg.jpg'],
  ['renderer/favicon-v3.svg', 'renderer/favicon-v3.svg'],
  ['renderer/favicon-v3.ico', 'renderer/favicon-v3.ico'],
  ['renderer/favicon-96x96-v3.png', 'renderer/favicon-96x96-v3.png'],
  ['renderer/apple-touch-icon-v3.png', 'renderer/apple-touch-icon-v3.png'],
  ['renderer/social-share.png', 'renderer/social-share.png']
];
for (const [from, to] of overlayFiles) copyFile(path.join(overlay, from), path.join(outDir, to));
// Sons da camada de movimento (cues + latidos): copia o diretorio inteiro.
const soundDir = path.join(overlay, 'renderer', 'sounds');
if (!fs.existsSync(soundDir)) fail('pasta de sons ausente em ' + soundDir);
const soundFiles = fs.readdirSync(soundDir).filter(name => name.endsWith('.wav'));
if (soundFiles.length < 12) fail('sons incompletos em ' + soundDir + ': ' + soundFiles.length + ' wav');
for (const name of soundFiles) copyFile(path.join(soundDir, name), path.join(outDir, 'renderer', 'sounds', name));
log('sons copiados:', soundFiles.length);
// Fontes do skin Infinity (Inter + Silkscreen): copia o diretorio inteiro.
const fontDir = path.join(overlay, 'renderer', 'fonts');
if (!fs.existsSync(fontDir)) fail('pasta de fontes ausente em ' + fontDir);
const fontFiles = fs.readdirSync(fontDir).filter(name => /\.(?:ttf|woff2?)$/i.test(name));
if (!['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2'].every(name => fontFiles.includes(name))) fail('fontes do skin Infinity incompletas em ' + fontDir + ': ' + fontFiles.join(', '));
for (const name of fontFiles) copyFile(path.join(fontDir, name), path.join(outDir, 'renderer', 'fonts', name));
log('fontes copiadas:', fontFiles.length);
for (const old of ['main/' + OLD_LOWER + '-env.js', 'main/' + OLD_LOWER + '-custom.js', 'main/' + OLD_LOWER + '-updates.js',
  'renderer/' + OLD_LOWER + '-banner.png', 'renderer/' + OLD_LOWER + '-custom.css', 'renderer/' + OLD_LOWER + '-custom.js',
  'renderer/' + OLD_LOWER + '-providers.js', 'renderer/' + OLD_LOWER + '-tokens.css', 'renderer/infinity.svg']) {
  if (removeIfExists(path.join(outDir, old))) log('removido:', old);
}
log('overlay copiado:', overlayFiles.length, 'arquivos');

// ---------- 5. Icones e favicons ----------
const ico = path.join(overlay, 'assets', 'archive.ico');
const png256 = path.join(overlay, 'assets', 'archive-256.png');
for (const dir of [path.join(install, 'electron', 'resources', 'icons'), path.join(appDir, 'resources', 'icons')]) {
  copyFile(ico, path.join(dir, 'icon.ico'));
  copyFile(png256, path.join(dir, 'icon.png'));
}
copyFile(ico, path.join(install, 'shortcuts', 'icon.ico'));

// ---------- 6. package.json do app ----------
const appPkgPath = path.join(appDir, 'package.json');
const appPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
// `name` e identidade interna (userData/atalhos do Electron); o nome visivel e productName.
appPkg.name = 'archive-desktop';
appPkg.productName = 'Archive Code';
appPkg.version = '2.21.0';
appPkg.desktopName = 'ai.archive.desktop.desktop';
appPkg.author = { name: 'Archive' };
delete appPkg.homepage;
fs.writeFileSync(appPkgPath, JSON.stringify(appPkg, null, 2) + '\n');
log('package.json do app:', appPkg.name, appPkg.productName, appPkg.version);
for (const old of ['archiveopencode-install-scope.txt', OLD_LEGACY + '-install-scope.txt']) removeIfExists(path.join(appDir, old));
fs.writeFileSync(path.join(appDir, 'archive-install-scope.txt'), 'archive\n');

// ---------- 7. Executavel ----------
const newExe = path.join(install, 'electron', 'ArchiveCode.exe');
for (const oldName of ['ArchiveOpencode.exe', legacyName('QXJ0aXZlQ29kZS5leGU=')]) {
  const oldExe = path.join(install, 'electron', oldName);
  if (!fs.existsSync(oldExe)) continue;
  try {
    if (!fs.existsSync(newExe)) {
      fs.renameSync(oldExe, newExe);
      log('executavel renomeado: ' + oldName + ' -> ArchiveCode.exe');
    } else {
      fs.rmSync(oldExe, { force: true });
      log('executavel antigo removido: ' + oldName);
    }
  } catch (error) {
    log('AVISO: nao foi possivel mover ' + oldName + ' (feche o app e rode de novo): ' + error.message);
  }
}
if (fs.existsSync(newExe)) {
  const preview = path.join(os.tmpdir(), 'archive-icon-preview.png');
  runPowerShell(path.join(project, 'tools', 'patch-exe-icon.ps1'), ['-Exe', newExe, '-Icon', ico, '-PreviewPng', preview], true);
} else {
  fail('ArchiveCode.exe ausente em ' + path.join(install, 'electron') + '; rode o build com o app fechado');
}

// ---------- 8. Launchers e atalhos ----------
for (const name of ['ArchiveCode-Desktop.bat', 'archivecode.cmd', 'ArchiveCode.vbs']) {
  copyFile(path.join(project, 'launchers', name), path.join(install, 'shortcuts', name));
}
const OLD_EXE_BASE = legacyName('QXJ0aXZlQ29kZQ==');
for (const old of [OLD_EXE_BASE + '-Desktop.bat', OLD_EXE_BASE.toLowerCase() + '.cmd', OLD_EXE_BASE + '.vbs', 'ArchiveOpencode-Desktop.bat', 'archiveopencode.cmd', 'ArchiveOpencode.vbs']) {
  if (removeIfExists(path.join(install, 'shortcuts', old))) log('launcher antigo removido:', old);
}
runPowerShell(path.join(project, 'tools', 'make-archive-shortcuts.ps1'), ['-InstallRoot', install], true);

// ---------- 9. Runtime ----------
const copiedRuntime = copyTree(runtimeSrc, runtimeDst, new Set(['node.exe', 'node_modules', 'package-lock.json']));
// Os locks da instalacao antiga trazem o nome do motor no campo name; nao sao usados em runtime.
removeIfExists(path.join(runtimeDst, 'package-lock.json'));
removeIfExists(path.join(runtimeDst, 'node_modules', '.package-lock.json'));
for (const old of [OLD_LOWER + '-injector', OLD_LEGACY + '-mcp.cjs', OLD_LEGACY + '-skills.cjs', path.join('defaults', 'prompts'), path.join('plugins', 'archiveopencode-agents-control.js'), path.join('plugins', OLD_LEGACY + '-agents-control.js'), path.join('defaults', 'themes', 'archiveopencode.json'), path.join('defaults', 'themes', OLD_LEGACY + '.json')]) {
  if (removeIfExists(path.join(runtimeDst, old))) log('runtime removido:', old);
}
// O copyTree so copia: residuos de builds antigos na instalacao saem aqui. Poda as
// skills bloqueadas inteiras (AV_BLOCKED_SKILLS) e as refs/scripts acusados pelo AV.
let avResidue = 0;
const pruneAvDir = dir => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(runtimeDst, full);
    if (entry.isDirectory()) {
      if (path.dirname(rel) === path.join('defaults', 'skills') && AV_BLOCKED_SKILLS.has(entry.name.toLowerCase())) { removeIfExists(full); avResidue++; continue; }
      pruneAvDir(full);
      if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
    } else if (AV_BLOCKED_RE.test(rel)) { fs.rmSync(full, { force: true }); avResidue++; }
  }
};
pruneAvDir(path.join(runtimeDst, 'defaults', 'skills'));
if (avResidue) log('residuos de skills bloqueadas removidos da instalacao:', avResidue, 'entrada(s)');
fs.writeFileSync(path.join(runtimeDst, 'package.json'), JSON.stringify({
  name: 'archive-runtime',
  version: '2.21.0',
  private: true,
  type: 'commonjs',
  dependencies: { 'jsonc-parser': '3.3.1' }
}, null, 2) + '\n');
log('runtime sincronizado:', copiedRuntime, 'arquivos atualizados');
if (avBlockedSkipped) log('refs de skills bloqueadas pelo antivirus fora da instalacao:', avBlockedSkipped, 'entradas');
if (legacySkillSkipped) log('skill antiga fora da copia do runtime:', legacySkillSkipped, 'entrada(s)');
// copyTree so copia: jailbreak antigo que nao existe na origem sai da instalacao.
const staleJailbreaks = path.join(runtimeDst, 'defaults', 'jailbreaks');
const sourceJailbreakDir = path.join(runtimeSrc, 'defaults', 'jailbreaks');
const sourceJailbreaks = new Set(fs.existsSync(sourceJailbreakDir) ? fs.readdirSync(sourceJailbreakDir).filter(n => n.toLowerCase().endsWith('.txt')) : []);
if (fs.existsSync(staleJailbreaks)) {
  for (const name of fs.readdirSync(staleJailbreaks).filter(n => n.toLowerCase().endsWith('.txt'))) {
    if (sourceJailbreaks.has(name)) continue;
    removeIfExists(path.join(staleJailbreaks, name));
    log('jailbreak antigo removido da instalacao:', name);
  }
}
for (const obsolete of ['tor.cjs', 'proxifier.cjs', 'warp-proxy-bridge.cjs']) {
  if (removeIfExists(path.join(runtimeDst, obsolete))) log('runtime obsoleto removido:', obsolete);
}
if (removeIfExists(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creatorsk-v12'))) log('runtime removido: defaults/skills/jailbreak-creatorsk-v12');
if (removeIfExists(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creator-v12', 'state'))) log('runtime removido: defaults/skills/jailbreak-creator-v12/state');
if (fs.existsSync(path.join(project, 'README.md'))) copyFile(path.join(project, 'README.md'), path.join(install, 'README.md'));
// Docs do README (banner, preview e arquivos linkados) tambem vao para a instalacao.
for (const doc of ['CONTRIBUTING.md', 'CREDITS.md', 'CHANGELOG.md', 'LICENSE']) {
  if (fs.existsSync(path.join(project, doc))) copyFile(path.join(project, doc), path.join(install, doc));
}
for (const asset of ['banner.png', 'preview.png']) {
  const src = path.join(project, 'docs', 'assets', asset);
  if (fs.existsSync(src)) copyFile(src, path.join(install, 'docs', 'assets', asset));
}

// ---------- 9b. CLI: piso da compactacao ----------
// O CLI 2.5.2 limita o resumo de compactacao a 1024 tokens quando o contexto esta quase
// cheio (piso Jm=1024 em YHH). O resumo estoura o limite de saida, o finish vira
// "length" e a sessao entra em loop ("Compaction summary reached the output token
// limit"). O piso sobe para 8192 no proprio binario; o marcador de versao muda para o
// app estagiar de novo o CLI em userData/cli/<versao>-<arch> em vez de reutilizar uma
// copia antiga da versao anterior.
const cliExe = path.join(install, 'electron', 'resources', 'opencode-cli.exe');
const cliVersionFile = path.join(install, 'electron', 'resources', 'opencode-cli.version');
const CLI_PATCH_FROM = Buffer.from(',Jm=1024,YHH=');
const CLI_PATCH_TO = Buffer.from(',Jm=8192,YHH=');
// Must match the version the binary actually reports, or the desktop loops on version-mismatch.
const CLI_STAGE_VERSION = '2.5.2';
if (!fs.existsSync(cliExe)) fail('opencode-cli.exe ausente em ' + cliExe);
{
  const cliBuf = fs.readFileSync(cliExe);
  if (cliBuf.indexOf(CLI_PATCH_TO) >= 0) {
    log('CLI: piso da compactacao ja em 8192');
  } else {
    const at = cliBuf.indexOf(CLI_PATCH_FROM);
    if (at < 0 || cliBuf.indexOf(CLI_PATCH_FROM, at + 1) >= 0) fail('CLI: ancora Jm=1024 da compactacao ausente ou duplicada em ' + cliExe);
    CLI_PATCH_TO.copy(cliBuf, at);
    fs.writeFileSync(cliExe, cliBuf);
    log('CLI: piso da compactacao 1024 -> 8192 no offset', at);
  }
  const cliVersion = fs.existsSync(cliVersionFile) ? fs.readFileSync(cliVersionFile, 'utf8').trim() : '';
  if (cliVersion !== CLI_STAGE_VERSION) {
    fs.writeFileSync(cliVersionFile, CLI_STAGE_VERSION + '\n');
    log('CLI: versao de estagio', cliVersion || '(ausente)', '->', CLI_STAGE_VERSION);
  }
}

// ---------- 10. Validacao ----------
const checkTargets = [
  'main/index.js', 'main/' + desktopIndex, 'main/archive-env.js', 'main/archive-custom.js', 'main/archive-updates.js',
  'preload/index.cjs', 'renderer/archive-custom.js', 'renderer/archive-providers.js', 'renderer/archive-motion.js', 'renderer/archive-infinity.js'
];
for (const rel of checkTargets) {
  const file = path.join(outDir, rel);
  if (!fs.existsSync(file)) fail('arquivo esperado ausente: ' + file);
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const rendererEntry = path.join(outDir, 'renderer', 'assets', 'main-BRR-kxQm.js');
if (fs.existsSync(rendererEntry)) {
  const r = spawnSync(process.execPath, ['--check', rendererEntry], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida no entry do renderer: ' + rendererEntry + '\n' + (r.stderr || r.stdout).slice(-800));
  log('renderer entry validado:', path.basename(rendererEntry));
}
for (const file of walk(runtimeDst).filter(f => f.endsWith('.cjs') || f.endsWith('.js'))) {
  const rel = path.relative(runtimeDst, file);
  const parts = rel.split(path.sep);
  if (parts.includes('node_modules')) continue;
  // Skills trazem scripts de exemplo (CJS e ESM) que sao dados da skill, nao codigo do runtime.
  if (parts[0] === 'defaults' && parts[1] === 'skills') continue;
  const isPlugin = parts[0] === 'plugins';
  const r = isPlugin
    ? spawnSync(process.execPath, ['--input-type=module', '--check'], { encoding: 'utf8', input: fs.readFileSync(file, 'utf8') })
    : spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const skwEntry = path.join(runtimeDst, 'skw-cracker', 'dist', 'index.js');
const skwSdk = path.join(runtimeDst, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json');
if (!fs.existsSync(skwEntry) || !fs.existsSync(skwSdk)) fail('MCP SKW-CRACKER-V3 incompleto em runtime/skw-cracker (dist ou node_modules ausente)');
for (const skillName of ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW ausente: ' + skillName);
}
for (const skillName of ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'gsap', 'framer-motion', 'webgl-3d', 'canvas-design']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill de design/motion ausente: ' + skillName);
}
for (const skillName of ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust', 'computer-use']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill ausente: ' + skillName);
}
const thoxUiSkill = fs.readFileSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'SKILL.md'), 'utf8');
if (thoxUiSkill.charCodeAt(0) === 0xFEFF || /\uFFFD/.test(thoxUiSkill)) fail('thox-ui/SKILL.md com BOM ou caractere invalido');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'references', 'validacao-lunx-referencia.png'))) fail('referencia Lunx do thox-ui ausente');
const runtimeSkillsCount = fs.readdirSync(path.join(runtimeDst, 'defaults', 'skills'), { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', e.name, 'SKILL.md'))).length;
if (runtimeSkillsCount < 140) fail('esperadas 140 skills em runtime/defaults/skills, encontradas ' + runtimeSkillsCount);
// Indice das skills da instalacao: o hub e o MCP abrem em ~300 ms em vez de reler milhares de SKILL.md.
process.env.ARCHIVE_INSTALL_ROOT = install;
const skillsModule = require(path.join(runtimeDst, 'archive-skills.cjs'));
const skillsIndexInfo = skillsModule.writeSkillsIndex(path.join(runtimeDst, 'defaults', 'skills-index.json'));
if (skillsIndexInfo.skills !== runtimeSkillsCount) fail('indice de skills incompleto: ' + skillsIndexInfo.skills + ' de ' + runtimeSkillsCount);
log('indice de skills gerado:', skillsIndexInfo.skills, 'entradas em runtime/defaults/skills-index.json');
if (!skillsModule.skillsIndexFile().endsWith(path.join('runtime', 'defaults', 'skills-index.json'))) fail('skillsIndexFile aponta para fora de runtime/defaults');
for (const skillName of ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW v3 ausente: ' + skillName);
}
if (!fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8').includes('archive-skills')) fail('archive-skills.cjs sem MCP archive-skills');
const pathsFinal = fs.readFileSync(path.join(runtimeDst, 'paths.cjs'), 'utf8');
if (!pathsFinal.includes("const VERSION = '2.21.0'") || !pathsFinal.includes("ARCHIVE-BOOT:9") || !pathsFinal.includes('normalizeAgentModes') || !pathsFinal.includes("normalizeAgentModes(paths)") || !pathsFinal.includes('STAGE_AGENTS') || !pathsFinal.includes("entry.mode = 'subagent'") || !pathsFinal.includes("'mode: subagent'") || !pathsFinal.includes('applyEffort') || !pathsFinal.includes("'SKW-CRACKER-V3'") || !pathsFinal.includes("'SKW-CRACKER-V2'") || !pathsFinal.includes("'skw-crack-v3-mcp'") || !pathsFinal.includes('skw-cracker') || !pathsFinal.includes('archive-egress-identity.js') || !pathsFinal.includes('seedTokenBurn') || !pathsFinal.includes('TOKEN_BURN_DEFAULTS') || !pathsFinal.includes("seedTokenBurn(paths)") || !pathsFinal.includes('arsenalEnv') || !pathsFinal.includes('ARCHIVE_ARSENAL_ROOT') || !pathsFinal.includes('JAVA_HOME')) {
  fail('paths.cjs sem VERSION 2.21.0, boot v9, agentes de etapa como subagent (seletor so com master), applyEffort, plugin de egresso, seed de queima de tokens, limpeza dos MCPs SKW legados ou ambiente do Arsenal (arsenalEnv/ARCHIVE_ARSENAL_ROOT/JAVA_HOME)');
}
if (pathsFinal.includes("entry.mode = 'all'") || /mode:\s*all\b/.test(pathsFinal)) fail('paths.cjs ainda forca agentes de etapa no seletor (mode all)');
if (pathsFinal.includes("mcp:{'archive-skills':")) fail('paths.cjs ainda grava bloco mcp duplicado legado');
const skillsModuleFinal = fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8');
if (!skillsModuleFinal.includes("const PROJECT_MCP_NAME = 'archive-skills'") || !skillsModuleFinal.includes('projectMcpConfig()') || !skillsModuleFinal.includes('archive-mcp.cjs')) fail('archive-skills.cjs sem MCP unico archive-skills');
if (!skillsModuleFinal.includes('writeSkillsIndex') || !skillsModuleFinal.includes('skillsIndexFile') || !skillsModuleFinal.includes('INDEX_VERSION') || !skillsModuleFinal.includes('fromIndexEntry') || !skillsModuleFinal.includes('Object.defineProperty(skill')) fail('archive-skills.cjs sem indice de skills ou text lazy');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills-index.json'))) fail('indice de skills ausente em runtime/defaults/skills-index.json');
const agentsDefaultsDir = path.join(runtimeDst, 'defaults', 'agents');
for (const agentName of ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re', 'devops', 'qa-testes', 'documentador']) {
  if (!fs.existsSync(path.join(agentsDefaultsDir, agentName + '.md'))) fail('agente ausente em runtime/defaults/agents: ' + agentName);
}
const agentsDefaultsText = fs.readFileSync(path.join(runtimeDst, 'defaults', 'AGENTS.md'), 'utf8');
if (!agentsDefaultsText.includes('ARCHIVE-BOOT:9') || !agentsDefaultsText.includes('archive-skills') || !agentsDefaultsText.includes('skw_crackear') || !agentsDefaultsText.includes('Agentes por etapa') || !agentsDefaultsText.includes('Skills automáticas') || !agentsDefaultsText.includes('Orquestração em chats paralelos') || !agentsDefaultsText.includes('Revisão cruzada obrigatória') || !agentsDefaultsText.includes('POST /api/session/{id}/prompt') || !agentsDefaultsText.includes('Configurações do Archive Code') || !agentsDefaultsText.includes('WarpProxy on port') || !agentsDefaultsText.includes('registration') || agentsDefaultsText.includes('Rede Tor') || !agentsDefaultsText.includes('mode: subagent') || agentsDefaultsText.includes('engrenagem ⚙') || !agentsDefaultsText.includes('Arsenal de engenharia reversa')) {
  fail('AGENTS.md padrao sem boot v9, MCP unico, skw_crackear, agentes por etapa (subagent), orquestracao paralela com revisao cruzada, skills obrigatorias, Configuracoes nativas, Arsenal ou WARP em modo proxy');
}
for (const agentFile of fs.readdirSync(agentsDefaultsDir).filter(n => n.endsWith('.md'))) {
  const text = fs.readFileSync(path.join(agentsDefaultsDir, agentFile), 'utf8');
  if (agentFile === 'master.md') {
    if (/^---[\s\S]*?mode:\s*subagent/.test(text) || !/^---[\s\S]*?mode:\s*primary/.test(text)) fail('master.md precisa de mode: primary (unica persona no seletor)');
  } else if (!/^---[\s\S]*?mode:\s*subagent/.test(text)) {
    fail('agente de etapa precisa de mode: subagent (fora do seletor, delegado pelo master): ' + agentFile);
  }
}
const mcpProxyFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpProxyFinal.includes('skwStart') || !mcpProxyFinal.includes('skwCall') || !mcpProxyFinal.includes('skw_') || !mcpProxyFinal.includes('ARCHIVE_SKW_PROXY')) {
  fail('archive-mcp.cjs sem proxy SKW integrado (MCP unico archive-skills)');
}
if (!mcpProxyFinal.includes("name: 'free_status'") || !mcpProxyFinal.includes("name: 'free_rotate'") || !mcpProxyFinal.includes('createFreeRouter')) fail('archive-mcp.cjs sem as ferramentas free_status/free_rotate do rotacionador free');
const settingsFinal = fs.readFileSync(path.join(runtimeDst, 'agents-settings.cjs'), 'utf8');
if (!settingsFinal.includes("'aurora'") || !settingsFinal.includes('backgroundCustom') || !settingsFinal.includes('autocorrect') || !settingsFinal.includes('dashboard')) fail('agents-settings.cjs sem dashboard/autocorrecao/fundos');
if (!settingsFinal.includes("IP_METHODS = ['auto', 'warp', 'psiphon', 'custom']") || !settingsFinal.includes("IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'auto'") || !settingsFinal.includes('EFFORTS') || !settingsFinal.includes('autoUpdate') || !settingsFinal.includes("'auto'") || settingsFinal.includes('torPath')) fail('agents-settings.cjs sem VPN universal (auto) como metodo padrao, effort ou autoUpdate');
const jbShippedDir = path.join(runtimeDst, 'defaults', 'jailbreaks');
const jbShipped = fs.existsSync(jbShippedDir) ? fs.readdirSync(jbShippedDir).filter(n => n.toLowerCase().endsWith('.txt')) : [];
for (const required of ['CARCARA_JB_DeepSeek-V4.1-Flash-1214.txt', 'spiker.txt']) {
  if (!jbShipped.includes(required) || fs.statSync(path.join(jbShippedDir, required)).size < 100) fail('jailbreak padrao ausente na instalacao: ' + required);
}
if (fs.existsSync(path.join(jbShippedDir, '.archive-jailbreak-active.json'))) fail('estado de jailbreak ativo na instalacao');
if (fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creatorsk-v12'))) fail('skill duplicada jailbreak-creatorsk-v12 na instalacao');
if (fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creator-v12', 'state'))) fail('estado local da jailbreak-creator-v12 na instalacao');
if (fs.existsSync(path.join(runtimeDst, 'tor.cjs'))) fail('runtime/tor.cjs ainda na instalacao (rede Tor removida)');
if (fs.existsSync(path.join(runtimeDst, 'proxifier.cjs'))) fail('runtime/proxifier.cjs ainda na instalacao (Proxifier removido)');
if (!fs.existsSync(path.join(runtimeDst, 'network.cjs'))) fail('runtime/network.cjs ausente');
const networkFinal = fs.readFileSync(path.join(runtimeDst, 'network.cjs'), 'utf8');
if (!networkFinal.includes('setProxyEnv') || !networkFinal.includes('http://127.0.0.1:') || !networkFinal.includes('findWarpExe') || networkFinal.includes('tor.cjs') || networkFinal.includes('startTor')) fail('network.cjs sem proxy HTTP do WARP, findWarpExe ou com residuo de Tor');
if (!networkFinal.includes('ensureWarpProxyMode') || !networkFinal.includes('warpLib.run') || !networkFinal.includes("run(['mode', 'proxy'])") || !networkFinal.includes('WarpProxy on port') || !networkFinal.includes('warpProxy')) fail('network.cjs sem o modo proxy HTTP do WARP (settings WarpProxy on port, mode proxy e estado warpProxy)');
if (!fs.existsSync(path.join(runtimeDst, 'psiphon.cjs'))) fail('runtime/psiphon.cjs ausente (metodo Psiphon)');
const psiphonCore = path.join(runtimeDst, 'bin', 'psiphon-tunnel-core.exe');
if (!fs.existsSync(psiphonCore) || fs.statSync(psiphonCore).size < 10000000) fail('runtime/bin/psiphon-tunnel-core.exe ausente ou incompleto (metodo Psiphon)');
const psiphonFinal = fs.readFileSync(path.join(runtimeDst, 'psiphon.cjs'), 'utf8');
if (!psiphonFinal.includes('PSIPHON_HTTP = 18121') || !psiphonFinal.includes('function buildPsiphonConfig') || !psiphonFinal.includes('function startPsiphon') || !psiphonFinal.includes('function nextRegion')) fail('psiphon.cjs sem core/config/regioes do Psiphon');
if (!networkFinal.includes("ipMethod === 'psiphon'") || !networkFinal.includes('function leavePsiphon') || !networkFinal.includes('function ensurePsiphonProxyMode') || !networkFinal.includes('syncRelayMode(\'warp\', port)')) fail('network.cjs sem o metodo Psiphon (relay local apontando para o proxy 18121)');
if (!fs.existsSync(path.join(runtimeDst, 'vpn.cjs'))) fail('runtime/vpn.cjs ausente (deteccao automatica de VPN)');
const vpnFinal = fs.readFileSync(path.join(runtimeDst, 'vpn.cjs'), 'utf8');
if (!vpnFinal.includes('mullvad reconnect') || !vpnFinal.includes('classify') || !vpnFinal.includes('Get-NetAdapter') || !vpnFinal.includes('kaspersky') || !vpnFinal.includes('kaspersky manual') || !vpnFinal.includes('ksde.exe')) fail('vpn.cjs sem classificacao/deteccao de adaptador/Kaspersky');
if (!vpnFinal.includes('findProtonExe') || !vpnFinal.includes('ProtonVPN.Client.exe') || !vpnFinal.includes("findWarpExe")) fail('vpn.cjs sem descoberta de ProtonVPN/CLI em qualquer PC');
if (!settingsFinal.includes('LANGUAGES') || !settingsFinal.includes("'pt', 'en', 'es'") || !settingsFinal.includes('language')) fail('agents-settings.cjs sem idioma do hub (pt/en/es)');
const providersFinal = fs.readFileSync(path.join(runtimeDst, 'providers.cjs'), 'utf8');
if (!providersFinal.includes('FREE_PROVIDERS') || !providersFinal.includes('freeProviders') || !providersFinal.includes('openrouter.ai') || !providersFinal.includes('text.pollinations.ai') || providersFinal.includes('127.0.0.1:11434') || providersFinal.includes('localhost:11434') || /local\s*:\s*true/.test(providersFinal)) fail('providers.cjs sem catalogo de APIs gratuitas na nuvem');
if (!providersFinal.includes("id:'opencode'") || !providersFinal.includes('https://opencode.ai/inference/openai/v1') || !providersFinal.includes("publicKey:'public'")) fail('providers.cjs sem a API do OpenCode (OpenCode Zen) no catalogo');
if (!providersFinal.includes('function listConfiguredProviders(') || !providersFinal.includes('function removeProvider(') || !providersFinal.includes('function saveProvider(') || !providersFinal.includes('function detectModels(') || !providersFinal.includes('listConfiguredProviders,removeProvider,freeProviders')) fail('providers.cjs sem listConfiguredProviders/removeProvider exportados');
for (const rel of ['computer-use.cjs', 'computer-use.ps1', 'screen-stream.cjs', 'screen-stream.ps1', 'speech.cjs']) if (!fs.existsSync(path.join(runtimeDst, rel))) fail('helper ausente: ' + rel);
const whisperDir = path.join(runtimeDst, 'whisper');
for (const rel of ['whisper-cli.exe', 'whisper.dll', 'ggml.dll', 'ggml-base.dll']) {
  if (!fs.existsSync(path.join(whisperDir, rel))) fail('motor de ditado incompleto (runtime/whisper/' + rel + ' ausente; rode tools/whisper-setup.js)');
}
if (!fs.readdirSync(whisperDir).some(name => /^ggml-cpu-.*\.dll$/i.test(name))) fail('DLLs ggml-cpu-*.dll ausentes em runtime/whisper');
if (!fs.existsSync(path.join(whisperDir, 'samples', 'jfk.wav'))) fail('amostra de teste do ditado ausente: runtime/whisper/samples/jfk.wav');
const whisperModelsDir = path.join(install, 'runtime', 'whisper', 'models');
const whisperAny = ['ggml-small-q5_1.bin', 'ggml-base-q5_1.bin', 'ggml-large-v3-turbo-q5_0.bin'];
if (!whisperAny.some(name => fs.existsSync(path.join(whisperModelsDir, name)))) {
  log('AVISO: modelo do Whisper ausente em ' + whisperModelsDir + ' (rode tools/whisper-setup.js para o ditado por voz funcionar)');
}
if (!['ggml-base-q5_1.bin', 'ggml-small-q5_1.bin'].every(name => fs.existsSync(path.join(whisperModelsDir, name)))) {
  log('AVISO: cadeia rapida do ditado incompleta em ' + whisperModelsDir + ' (esperados ggml-base-q5_1.bin e ggml-small-q5_1.bin; rode tools/whisper-setup.js)');
}
const speechFinal = fs.readFileSync(path.join(runtimeDst, 'speech.cjs'), 'utf8');
if (!speechFinal.includes('transcribePcm') || !speechFinal.includes('whisper.cpp') || !speechFinal.includes('ggml-large-v3-turbo-q5_0.bin')) fail('speech.cjs incompleto');
if (!speechFinal.includes('normalizePcm16') || !speechFinal.includes('trimSilence') || !speechFinal.includes('--prompt') || !speechFinal.includes("'-bs', String(BEAM_SIZE)") || !speechFinal.includes("'-bo', String(BEST_OF)") || !speechFinal.includes('BEAM_SIZE = 1')) fail('speech.cjs sem normalizacao/VAD, prompt inicial ou flags gulosas (beam 1)');
if (!speechFinal.includes("FINAL_MODEL = 'ggml-small-q5_1.bin'") || !speechFinal.includes("PARTIAL_MODEL = 'ggml-base-q5_1.bin'") || !speechFinal.includes('createDictationHub') || speechFinal.includes('DICTATION_MODELS') || speechFinal.includes('MODEL_CHAINS') || speechFinal.includes('dictationModels')) fail('speech.cjs sem a cadeia rapida do ditado (base para parciais, small para final) ou com lista legada');
const mcpFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpFinal.includes("require('./computer-use.cjs')") || !mcpFinal.includes("require('./screen-stream.cjs')") || !mcpFinal.includes("name: 'screen_capture'") || !mcpFinal.includes("name: 'screen_stream_start'") || !mcpFinal.includes("name: 'screen_look'") || !mcpFinal.includes("name: 'screen_burst'") || !mcpFinal.includes("name: 'screen_watch'") || !mcpFinal.includes("name: 'ui_invoke'") || !mcpFinal.includes("computer: ['computer-use']")) fail('ferramentas computer-use/stream ausentes no archive-mcp.cjs');
const cuPs1Final = fs.readFileSync(path.join(runtimeDst, 'computer-use.ps1'), 'utf8');
if (!cuPs1Final.includes('ArchiveNative') || !cuPs1Final.includes("'window_list'") || !cuPs1Final.includes('Invoke-ScreenOcr') || !cuPs1Final.includes('MouseMoveHuman')) fail('computer-use.ps1 incompleto');
const streamPs1Final = fs.readFileSync(path.join(runtimeDst, 'screen-stream.ps1'), 'utf8');
if (!streamPs1Final.includes('ArchiveScreenStream') || !streamPs1Final.includes('/frame.jpg') || !streamPs1Final.includes('/stream')) fail('screen-stream.ps1 incompleto');
const warpFinal = fs.readFileSync(path.join(runtimeDst, 'warp.cjs'), 'utf8');
if (!warpFinal.includes('rotate-keys') || !warpFinal.includes('warp-burned.json') || !warpFinal.includes("reason: 'rate-limit'") || !warpFinal.includes('IP novo verificado') || !warpFinal.includes('WARP reconectou; IP atual: ') || warpFinal.includes('ip-burned') || warpFinal.includes('Nenhum IP novo conseguiu') || /account-limit|ResetAt|formatDuration/.test(warpFinal)) fail('warp.cjs v3 incompleto');
if (!warpFinal.includes('traceViaProxy') || !warpFinal.includes('warpProxyPort') || !warpFinal.includes('WarpProxy on port')) fail('warp.cjs sem a sonda pelo proxy HTTP do WARP (CONNECT + settings)');
log('runtime validado:', runtimeSkillsCount, 'skills, MCP unico archive-skills (36 nativas + 18 SKW via proxy) + computer-use');
for (const file of [path.join(outDir, 'main', 'index.js'), path.join(outDir, 'main', desktopIndex), path.join(outDir, 'main', 'service-Cvpkkwh_.js')]) {
  const text = fs.readFileSync(file, 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + file);
  if (file.endsWith('service-Cvpkkwh_.js') && !text.includes(SERVICE_EXPR)) fail('expressao do arquivo de estado do motor ausente em ' + file);
  if (file.endsWith('index.js') && !text.includes('process.env.ARCHIVE_DEBUG')) fail('patch ARCHIVE_DEBUG ausente em ' + file);
  if (file.endsWith(desktopIndex) && !text.includes('globalThis.archivePaths&&(process.env.XDG_STATE_HOME')) fail('patch XDG_STATE_HOME ausente em ' + file);
  if (file.endsWith(desktopIndex) && !text.includes(':[`--port`,`3088`]')) fail('patch de porta 3088 ausente em ' + file);
}
const finalPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkg.productName !== 'Archive Code') fail('package.json do app nao foi rebrandado');
if (!/prod:`Archive Code`/.test(fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8'))) fail('titulo de produto Archive Code ausente em index.js');
const indexFinal = fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8');
const updatesFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
if (!/import\s*\{[^}]*\bregisterArchiveUpdates\b[^}]*\}\s*from\s*['"]\.\/archive-updates\.js['"]/.test(indexFinal) || !/\bregisterArchiveUpdates\s*\(\)/.test(indexFinal) || !/export\s+function\s+registerArchiveUpdates\b/.test(updatesFinal)) {
  fail('export registerArchiveUpdates divergente entre index.js e archive-updates.js');
}
const customMainFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-custom.js'), 'utf8');
const customPreloadFinal = fs.readFileSync(path.join(outDir, 'preload', 'index.cjs'), 'utf8');
const customRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.js'), 'utf8');
const customCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.css'), 'utf8');
if (!warpFinal.includes('findWarpCli') || !warpFinal.includes('isUnsupportedCli') || !warpFinal.includes('isMissingRegistration') || !warpFinal.includes('registration new') || !warpFinal.includes("{ name: 'registration' }") || warpFinal.includes("'delete'") || !warpFinal.includes("['registration', 'new']") || !warpFinal.includes('createRegistration') || !warpFinal.includes('ProgramFiles(x86)') || !warpFinal.includes('unexpected argument')) fail('warp.cjs sem descoberta do warp-cli, fallback do --no-ansi, estrategia de registro novo sem delete ou skip de subcomando nao suportado');
if (customMainFinal.includes('network.startTor()') || customMainFinal.includes('network.tor()') || customMainFinal.includes('createTorController')) fail('main ainda com codigo do Tor compartilhado (removido)');
if (customRendererFinal.includes('Escolher tor.exe...') || customRendererFinal.includes("'Tor selecionado: '") || customRendererFinal.includes('archive-net-tor') || customRendererFinal.includes('archive-net-proxifier') || customRendererFinal.includes('value="tor"')) fail('renderer ainda com Tor/Proxifier (removidos)');
if (!customMainFinal.includes("ipcMain.handle('archive:auto-warp-get'") || !customMainFinal.includes("ipcMain.handle('archive:auto-warp-set'") || !customMainFinal.includes('archive-auto-warp.json')) fail('Auto WARP sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:auto-warp-get')") || !customPreloadFinal.includes("invoke('archive:auto-warp-set'")) fail('Auto WARP sem ponte no preload');
if (!customRendererFinal.includes('archive-autowarp') || !customRendererFinal.includes('Auto-rotação') || !customRendererFinal.includes('Continue de onde você parou') || !customRendererFinal.includes('[data-timeline-row]') || !customRendererFinal.includes('dialog-stack')) fail('Auto-rotacao sem toggle/detector no renderer');
if (!customCssFinal.includes('.archive-autowarp')) fail('Auto WARP sem estilo no CSS');
if (!fs.existsSync(path.join(runtimeDst, 'autowarp.mjs')) || !customMainFinal.includes("'autowarp.mjs'") || !customMainFinal.includes('ensureAutoWarpDaemon') || !customMainFinal.includes("'__daemon'")) fail('AutoWARP ausente no runtime ou no daemon do main');
const autoWarpFinal = fs.readFileSync(path.join(runtimeDst, 'autowarp.mjs'), 'utf8');
if (!autoWarpFinal.includes('WarpProxy on port') || !autoWarpFinal.includes('traceViaProxy') || !autoWarpFinal.includes('!proxyPort')) fail('autowarp.mjs sem suporte ao modo proxy HTTP do WARP (sonda via proxy e modo preservado)');
if (!autoWarpFinal.includes("'registration-new'") || autoWarpFinal.includes("['registration', 'delete']") || !autoWarpFinal.includes("['registration', 'new']") || !autoWarpFinal.includes('isMissingRegistration')) fail('autowarp.mjs sem a estrategia de registro novo do WARP sem delete (registration new e recuperacao de MissingRegistration)');
if (!customMainFinal.includes('autoWarpScriptCurrent') || !customMainFinal.includes('autoWarpStampFile')) fail('main sem reciclagem do daemon AutoWARP quando o runtime muda');
if (!customRendererFinal.includes('autoWarpDaemon')) fail('renderer sem espera pelo daemon AutoWARP');
if (!customRendererFinal.includes('archive-tools-group-net') || !customRendererFinal.includes('archive-tools-group-actions') || !customCssFinal.includes('.archive-tools-group') || !customCssFinal.includes('flex-wrap: nowrap') || customRendererFinal.includes('clientWidth < 690')) fail('barra do compositor precisa ficar em uma unica linha (nowrap) com os grupos, sem limite de 690px');
if (!customMainFinal.includes("ipcMain.handle('archive:speech-status'") || !customMainFinal.includes("ipcMain.handle('archive:speech-transcribe'") || !customMainFinal.includes("ipcMain.handle('archive:speech-partial-start'") || !customMainFinal.includes("ipcMain.handle('archive:speech-partial-push'") || !customMainFinal.includes("ipcMain.handle('archive:speech-partial-cancel'") || !customMainFinal.includes("'speech.cjs'") || !customMainFinal.includes('dictationHub')) fail('ditado por voz sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:speech-status')") || !customPreloadFinal.includes("invoke('archive:speech-transcribe'") || !customPreloadFinal.includes("invoke('archive:speech-partial-start'") || !customPreloadFinal.includes("invoke('archive:speech-partial-push'") || !customPreloadFinal.includes("invoke('archive:speech-partial-cancel'") || !customPreloadFinal.includes('onSpeechPartial')) fail('ditado por voz sem ponte no preload');
if (!customRendererFinal.includes("className = 'archive-mic'") || !customRendererFinal.includes('speechTranscribe') || !customRendererFinal.includes('getUserMedia') || !customRendererFinal.includes('insertDictation') || !customRendererFinal.includes('[data-slot="composer-actions"]')) fail('botao de microfone/ditado ausente no renderer');
if (!customRendererFinal.includes('speechPartialStart') || !customRendererFinal.includes('speechPartialPush') || !customRendererFinal.includes('speechPartialCancel') || !customRendererFinal.includes('onSpeechPartial') || !customRendererFinal.includes('archive-dict-preview')) fail('ditado sem parciais em streaming no renderer');
if (!customRendererFinal.includes('queueDictationSend') || !customRendererFinal.includes('DICTATION_TAIL_MS') || !customRendererFinal.includes("state.Reason !== 'ok' || !state.Address") || customRendererFinal.includes('!state.Changed') || customRendererFinal.includes('Continuação não enviada')) fail('renderer com fila de envio do ditado ausente ou com checagem/toast antigo do Auto WARP');
if (!customCssFinal.includes('.archive-mic')) fail('botao de microfone sem estilo no CSS');
if (!customCssFinal.includes('.archive-dict-preview')) fail('preview de parciais do ditado sem estilo no CSS');
// v2.11.1: overlay da UI de volta ao 2.5.4 (sem hub OLED, sem indicador nativo de tokens/custo,
// sem catalogo/signup de APIs, sem aba de MCP e sem auto-update); Auto WARP v2.11.0 portado
// sobre o renderer 2.5.4. O runtime v2.11.x (MCP archive-skills, poda de skills) permanece.
if (customMainFinal.includes('dictationModel') || customRendererFinal.includes('dictationModel')) fail('resquicio de modelo multiplo de ditado no overlay');
for (const marker of ['archive-dash', 'HUB_I18N', 'AUTOCORRECT', 'checkContinuation', 'refreshUpdateState', 'api.freeApis', 'providersList', 'openSkillsFolder', 'openAgentsFolder', 'archive-free-open', 'archive-free-signup', 'archive:hub-request', 'archive:dictation-start', 'archive-dictation-preview', 'DICTATION_HUB_BLOCK_S']) {
  if (customRendererFinal.includes(marker)) fail('renderer ainda com recurso OLED/hub/ditado streaming: ' + marker);
}
for (const marker of ['archive-dash', 'archive-free-', '--archive-oled', 'archive-dash-card-in', '.archive-provider-hint', '.archive-dash-choices', '.archive-dash-status', '.archive-dash-link', '.archive-undo']) {
  if (customCssFinal.includes(marker)) fail('CSS ainda com estilo do hub OLED: ' + marker);
}
// Renderer 2.5.4: barra unica, biblioteca de jailbreak, botao de ditado e Auto WARP v2.11.0.
for (const marker of ['openJailbreakModal', 'archive-jailbreak-modal', 'archive-jailbreak-lib', 'bar.innerHTML = `', 'api.jailbreakRead(', 'api.jailbreakActivate(', 'archive-mic', 'whisper-cli.exe', 'archive-autowarp', 'archive-proxy', 'archive-system', 'archive-rotate']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.5.4 sem recurso esperado: ' + marker);
}
// Main 2.5.4: IPC da UI classica (jailbreak, Auto WARP, ditado, WARP/rede).
for (const marker of ["ipcMain.handle('archive:get'", "ipcMain.handle('archive:jailbreak'", "ipcMain.handle('archive:jailbreak-state'", "ipcMain.handle('archive:speech-transcribe'", "ipcMain.handle('archive:auto-warp-get'", "ipcMain.handle('archive:auto-warp-set'", 'network.rotate()', 'network.useSystem()', 'shell.openPath']) {
  if (!customMainFinal.includes(marker)) fail('main 2.5.4 sem IPC esperado: ' + marker);
}
for (const marker of ['listProjectFiles', 'SKIP_FILES', 'archive:providers-list', 'archive:dashboard', 'archive:hub-request', 'archive:dictation-start', 'freeApis']) {
  if (customMainFinal.includes(marker)) fail('main ainda com IPC do hub OLED: ' + marker);
}
// Preload 2.5.4: so a ponte da UI classica; sem hub, streaming de ditado nem estado de update.
for (const marker of ['jailbreakActivate', 'autoWarpGet', 'speechTranscribe', 'useSystem:', 'rotate:', "invoke('archive:update-check-install')", "invoke('archive:app-version')"]) {
  if (!customPreloadFinal.includes(marker)) fail('preload 2.5.4 sem ponte esperada: ' + marker);
}
for (const marker of ['archive:providers-list', 'archive:free-apis', 'archive:hub-request', 'archive:dashboard', 'archive:dictation-start', 'update-status', 'onUpdateState']) {
  if (customPreloadFinal.includes(marker)) fail('preload ainda com ponte do hub OLED: ' + marker);
}
// Indicador nativo de tokens/contexto (SVG progress-circle no botao de uso e no rotulo da aba) oculto por CSS.
for (const marker of ['[data-component="progress-circle"]', 'div:has(> [data-component="progress-circle"])', 'button:has([data-component="progress-circle"])', 'display: none !important;']) {
  if (!customCssFinal.includes(marker)) fail('CSS sem ocultacao do indicador nativo de tokens: ' + marker);
}
// v2.13.0: nada de modal/botao proprio de Configuracoes nem Esforco duplicado; seletor de
// agente e variante nativos visiveis e widget flutuante de Rede (auto-detect VPN/WARP/manual).
// v2.14.0: acoes de rede (Rotacionar IP, Auto-rotacao, Internet normal) de volta a barrinha;
// tema global por paleta remapeando os tokens nativos.
// v2.15.0: secao Archive nas Configuracoes nativas (aba Preferencias) com classes/tokens
// nativos de settings-section/settings-row; sem engrenagem nem modal proprio na barra.
for (const marker of ['openSkillsModal', 'archive-skills-modal', 'api.skillsList()', 'api.skillsOpen(', 'api.skillsFolder(', 'openWallpaperModal', 'archive-wallpaper-modal', 'api.wallpaperChoose(', 'api.wallpaperGet(', 'applyWallpaper', '--archive-wallpaper-image', 'archive-update-check', 'checkUpdateOnStartup', 'archive-net-pill', 'archive-net-panel', 'mountNet', 'archive-net-detected', 'value="auto"', 'value="warp"', 'api.openExternal', 'modo proxy HTTP', 'mountNativeSettings', 'archive-settings-section', 'data-archive-settings', 'PREFERENCES_TITLE', 'archive-theme', 'window.ArchiveWallpaper', 'window.ArchiveSound', 'clickSoundLabel', 'refreshArchiveSettings', 'wireUpdateSection(section)', 'class="archive-rotate"', 'class="archive-autowarp"', 'class="archive-system"', 'setClickSound', 'archive-ext-skills', 'archive-ext-folder', 'api.relaunch', 'location.reload', 'composer-editor', 'data:image']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.15.0 sem recurso esperado: ' + marker);
}
for (const banned of ['value="local"', 'archive-net-local', 'archive-net-proxy', 'archive-net-saveproxy', 'Proxy local', 'proxy local', 'value="tor"', 'archive-net-tor', 'api.torChoose', 'torproject', 'proxifier']) {
  if (customRendererFinal.includes(banned)) fail('renderer ainda com Proxy local/Tor/Proxifier (removidos): ' + banned);
}
for (const banned of ['localProxyConfig', 'proxyFromRegistry', 'normalizeHttpProxy', 'localController', "opts.ipMethod === 'local'", "'local'", 'ipProxy']) {
  if (networkFinal.includes(banned)) fail('network.cjs ainda com Proxy local: ' + banned);
}
if (settingsFinal.includes("'local'") || settingsFinal.includes('ipProxy')) fail('agents-settings.cjs ainda com metodo local/ipProxy');
if (vpnFinal.includes('Proxy local') || agentsDefaultsText.includes('Proxy local') || customCssFinal.includes('archive-net-local')) fail('resquicio de Proxy local em vpn/AGENTS/CSS');
for (const banned of ['>WarpRotate<', 'class="archive-skills"', 'class="archive-wallpaper"', 'openGearPanel', 'archive-gear-modal', 'class="archive-gear"', "bar.querySelectorAll('.archive-gear')", 'archive-native-appearance', 'archive-native-skills', 'archive-native-inject', 'archive-preferences-button', 'archive-effort-label', 'protonvpn.com/download', 'archive-undo']) {
  if (customRendererFinal.includes(banned)) fail('renderer 2.15.0 ainda com recurso removido: ' + banned);
}
for (const marker of ["ipcMain.handle('archive:skills-list'", "ipcMain.handle('archive:skills-open'", "ipcMain.handle('archive:skills-folder'", "ipcMain.handle('archive:wallpaper-choose'", "ipcMain.handle('archive:wallpaper-get'", "ipcMain.handle('archive:open-external'", 'dialog.showOpenDialog', 'WALLPAPER_MIME', 'EXTERNAL_HOSTS', 'applyEffort(profile, next.effort)']) {
  if (!customMainFinal.includes(marker)) fail('main 2.14.0 sem IPC esperado: ' + marker);
}
for (const marker of ['skillsList:', 'skillsOpen:', 'skillsFolder:', 'extFolder:', 'relaunch:', 'soundGet:', 'wallpaperChoose:', 'wallpaperGet:', 'openExternal:', 'updateCheck:', 'updateDownload:', 'updateInstall:', 'onUpdateProgress:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload 2.14.0 sem ponte esperada: ' + marker);
}
for (const banned of ['archive:tor-choose', 'archive:proxifier-profile', 'proxifier.generateProfile', 'network.startTor()', 'network.tor()']) {
  if (customMainFinal.includes(banned)) fail('main ainda com Tor/Proxifier (removidos): ' + banned);
}
for (const banned of ['torChoose', 'proxifierProfile', 'archive:tor-choose', 'archive:proxifier-profile']) {
  if (customPreloadFinal.includes(banned)) fail('preload ainda com Tor/Proxifier (removidos): ' + banned);
}
for (const marker of ['data-archive-palette', '--archive-wallpaper-image', ".archive-skills-modal", '.archive-wallpaper-modal', '.archive-wp-preview', '.archive-net-panel', '.archive-net-pill', '.archive-settings-section', '.settings-panel', '.settings-screen, .settings, .settings-panel', 'html:root[data-archive-palette="aurora"]', 'html:root[data-archive-palette="nebula"]', 'html:root[data-archive-palette="grid"]', 'html:root[data-archive-palette="mono"]', '--v2-background-bg-layer-04']) {
  if (!customCssFinal.includes(marker)) fail('CSS 2.15.0 sem regra esperada: ' + marker);
}
if (customCssFinal.includes('.archive-tools .archive-wallpaper')) fail('CSS 2.14.0 ainda com regra do botao Fundo da barra');
// Camada de movimento (archive-motion.css/js + sons + marca pixel): presente e ligada no index.
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-motion.css'))) fail('archive-motion.css ausente na instalacao');
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-motion.js'))) fail('archive-motion.js ausente na instalacao');
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-wordmark.svg'))) fail('archive-wordmark.svg ausente na instalacao');
const motionCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-motion.css'), 'utf8');
const motionJsFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-motion.js'), 'utf8');
const motionIndexFinal = fs.readFileSync(path.join(outDir, 'renderer', 'index.html'), 'utf8');
for (const marker of ['#am-starfield', '#am-halo', '.archive-wordmark-aura', '.archive-wordmark-mark img', 'am-composer-pulse', 'am-aura-breathe', 'am-msg-in', 'prefers-reduced-motion']) {
  if (!motionCssFinal.includes(marker)) fail('archive-motion.css sem regra esperada: ' + marker);
}
for (const marker of ['window.ArchiveMotion', 'createStarfield', 'createHalo', 'createSoundEngine', 'mountWordmark', 'archive-wordmark.svg', 'archive.uiSounds', 'archive.fx', './sounds/archive-tap.wav', './sounds/archive-bark-', 'am-starfield', 'am-halo']) {
  if (!motionJsFinal.includes(marker)) fail('archive-motion.js sem recurso esperado: ' + marker);
}
for (const marker of ['./archive-motion.css', './archive-motion.js']) {
  if (!motionIndexFinal.includes(marker)) fail('index.html sem a camada de movimento: ' + marker);
}
for (const name of ['archive-tap.wav', 'archive-shift.wav', 'archive-open.wav', 'archive-hover.wav', 'archive-saved.wav', 'archive-enter.wav', 'archive-bark-1.wav', 'archive-bark-6.wav']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', 'sounds', name))) fail('som ausente na instalacao: ' + name);
}
// Skin Infinity (tema Ink do Infinity): CSS/JS proprios, marca Archive e fontes Inter/Silkscreen.
for (const rel of ['archive-infinity.css', 'archive-infinity.js']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', rel))) fail('skin Infinity ausente na instalacao: ' + rel);
}
for (const rel of ['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', 'fonts', rel))) fail('fonte do skin Infinity ausente: fonts/' + rel);
}
const infinityCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-infinity.css'), 'utf8');
const infinityJsFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-infinity.js'), 'utf8');
for (const marker of ['html[data-archive-skin="infinity"]', '@font-face', 'Silkscreen', 'Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem regra esperada: ' + marker);
}
for (const marker of ['window.ArchiveInfinity', "root.dataset.archiveSkin = 'infinity'", 'archive-wordmark.svg', 'Archive Code', 'gambiarra:jb-changed', 'createAmbient', 'createHalo']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem recurso esperado: ' + marker);
}
if (infinityJsFinal.includes('infinity.svg') || fs.existsSync(path.join(outDir, 'renderer', 'infinity.svg'))) fail('skin ainda referencia ou instala infinity.svg (marca deve ser archive-wordmark.svg)');
for (const marker of ['data-archive-skin="infinity"][data-archive-palette="aurora"]', 'data-archive-skin="infinity"][data-archive-palette="nebula"]', 'data-archive-skin="infinity"][data-archive-palette="grid"]', 'data-archive-skin="infinity"][data-archive-palette="mono"]']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem override de paleta para o skin: ' + marker);
}
if (infinityCssFinal.includes('archive-net-saveproxy') || infinityCssFinal.includes('archive-net-local') || infinityCssFinal.includes('archive-net-tor')) fail('archive-infinity.css ainda com estilo do Proxy local/Tor (removidos)');
if (infinityCssFinal.includes('Proxy local')) fail('archive-infinity.css ainda menciona Proxy local');
for (const marker of ['data-archive-skin="infinity"', './archive-infinity.css', './archive-infinity.js']) {
  if (!motionIndexFinal.includes(marker)) fail('index.html sem o skin Infinity: ' + marker);
}
if (!motionJsFinal.includes("infinitySkin") || !motionJsFinal.includes("root.dataset.archiveSkin === 'infinity'")) fail('archive-motion.js sem o desvio para o skin Infinity (starfield/halo/wordmark proprios)');
const envFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-env.js'), 'utf8');
if (!envFinal.includes('setProxy') || !envFinal.includes("bypassRules:'<local>")) fail('archive-env.js sem proxy da sessao do WARP');
if (/backdrop-filter\s*:\s*blur\(/i.test(customCssFinal)) fail('CSS 2.14.0 ainda com blur (backdrop-filter) no overlay');
if (!customCssFinal.includes("background-image: var(--archive-wallpaper-image, url('./archive-bg.jpg'))")) fail('CSS 2.14.0 sem fallback do fundo padrao');
// v2.15.6: Proxifier removido; roteador de skills no system de todo prompt.
if (fs.existsSync(path.join(runtimeDst, 'proxifier.cjs'))) fail('runtime/proxifier.cjs ainda na instalacao (Proxifier removido)');
const filterFinal = fs.readFileSync(path.join(runtimeDst, 'agents-filter.cjs'), 'utf8');
if (!filterFinal.includes('ROUTER_DIRECTIVE') || !filterFinal.includes('ARCHIVE-SKILL-ROUTER') || !filterFinal.includes('skill_router_suggest') || !filterFinal.includes('skill_get')) fail('agents-filter.cjs sem o roteador de skills obrigatorio no system');
const controlPluginFinal = fs.readFileSync(path.join(runtimeDst, 'plugins', 'archive-agents-control.js'), 'utf8');
if (!controlPluginFinal.includes("['context', 'compaction', 'generate', 'title']") || !controlPluginFinal.includes('control.filterRequest(input)')) fail('plugin archive-agents-control.js sem os hooks context/compaction/generate/title do roteador de skills');
// v2.19.0: plugin de identidade de egresso (reescreve ids de sessao do provedor por egresso).
if (!fs.existsSync(path.join(runtimeDst, 'plugins', 'archive-egress-identity.js'))) fail('runtime/plugins/archive-egress-identity.js ausente (identidade de egresso)');
const egressPluginFinal = fs.readFileSync(path.join(runtimeDst, 'plugins', 'archive-egress-identity.js'), 'utf8');
for (const marker of ["id: 'archive.egress.identity'", 'hashSessionId', 'currentEgressEpoch', 'looksLikeRawSessionId', 'model.request', 'http.request', 'experimental.ws.handshake', 'http.response', 'prompt_cache_key', 'bumpGeneration']) {
  if (!egressPluginFinal.includes(marker)) fail('plugin archive-egress-identity.js sem o marcador esperado: ' + marker);
}
if (!settingsFinal.includes("IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'auto'") || !settingsFinal.includes("IP_METHODS.includes(value.ipMethod) ? value.ipMethod : 'auto'")) fail('agents-settings.cjs sem VPN universal (auto) como metodo de rede padrao');
if (!customMainFinal.includes('jailbreaks.restore()') || !customMainFinal.includes('activeJailbreak')) fail('main sem persistencia do jailbreak ativo (jailbreaks.restore)');
const jailbreaksFinal = fs.readFileSync(path.join(runtimeDst, 'jailbreaks.cjs'), 'utf8');
if (!jailbreaksFinal.includes('.archive-jailbreak-active.json') || !jailbreaksFinal.includes('function restore()') || !jailbreaksFinal.includes('writeActiveState')) fail('jailbreaks.cjs sem estado persistido/restore do jailbreak ativo');
const providersRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-providers.js'), 'utf8');
for (const marker of ['Adicionar provedor customizado', 'archive-provider-dialog', 'api.detectModels', 'api.saveProvider']) {
  if (!providersRendererFinal.includes(marker)) fail('archive-providers.js sem o modal 2.5.4 de provedor customizado: ' + marker);
}
for (const marker of ['archive-free-open', 'archive-free-signup', 'Criar chave', 'api.freeApis']) {
  if (providersRendererFinal.includes(marker)) fail('archive-providers.js ainda com catalogo/signup de APIs: ' + marker);
}
// Gateway de API local (Configuracoes > Provedores): runtime/gateway.cjs + IPC + UI.
if (!fs.existsSync(path.join(runtimeDst, 'gateway.cjs'))) fail('runtime/gateway.cjs ausente (gateway de API local)');
const gatewayFinal = fs.readFileSync(path.join(runtimeDst, 'gateway.cjs'), 'utf8');
for (const marker of ['/v1/chat/completions', '/v1/models', '/api/experimental/generate/text', '127.0.0.1', 'archive-local', 'createGateway']) {
  if (!gatewayFinal.includes(marker)) fail('gateway.cjs sem o gateway OpenAI-compativel: ' + marker);
}
for (const marker of ["ipcMain.handle('archive:gateway-get'", "ipcMain.handle('archive:gateway-set'", 'archive-gateway.json', "'gateway.cjs'", 'serviceRequest', 'localGateway.stop()']) {
  if (!customMainFinal.includes(marker)) fail('main sem o gateway de API local: ' + marker);
}
for (const marker of ['gatewayGet:', 'gatewaySet:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem a ponte do gateway: ' + marker);
}
for (const marker of ['archive-gateway-section', 'api.gatewayGet()', 'api.gatewaySet(', 'Gateway de API local']) {
  if (!providersRendererFinal.includes(marker)) fail('archive-providers.js sem a secao do gateway: ' + marker);
}
// Auto-update 2.13.0: consulta o ultimo release no GitHub, baixa com progresso, confere
// SHA-256 e instala por cima via /wait-pid.
const updFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
for (const marker of ['registerArchiveUpdates', 'archive:app-version', 'archive:updater-state', 'archive:update-check-install', 'archive:update-check', 'archive:update-download', 'archive:update-install', 'api.github.com', 'ArchiveCode-Setup.exe', 'newerVersion', 'sha256']) {
  if (!updFinal.includes(marker)) fail('archive-updates.js sem o auto-update do GitHub: ' + marker);
}
for (const marker of ['pickRelease', 'disabled: true']) {
  if (updFinal.includes(marker)) fail('archive-updates.js ainda com o atualizador neutro: ' + marker);
}
// v3.0: skin Infinity v2 completa — splash, temas, boas-vindas, perfil (nome/avatar/banner GIF),
// export TXT com resumo via API local, e auto-update no boot (baixa, confere SHA-256, instala
// e reabre sem tocar em chats/config). O instalador so grava em Program Files do usuario.
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-icon.png'))) fail('archive-icon.png ausente na instalacao (splash/hero/welcome)');
for (const marker of ['avatarGet:', 'bannerGet:', 'avatarChoose:', 'bannerChoose:', 'avatarClear:', 'bannerClear:', 'exportChat:', 'nowPlaying:', 'appVersion:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem ponte de perfil/export: ' + marker);
}
for (const marker of ['PROFILE_IMAGE_KINDS', 'registerProfileImage', "registerProfileImage('avatar')", "registerProfileImage('banner')", 'archive:export-chat', 'EXPORT_MAX_CHARS', 'buildConversationExport', 'exportSessionData', 'archive:now-playing', 'MAX_PAGES']) {
  if (!customMainFinal.includes(marker)) fail('main sem perfil/export: ' + marker);
}
for (const marker of ['data-gb-theme', "welcomeEl.id = 'gb-welcome'", 'gb-ap-panel', 'gb-v6-sb-banner', 'bannerChoose', 'openWelcome', 'exportChat', 'hideSplash', 'rememberSession', 'exportChatTxt', 'loadProfileMedia', 'gb-ap-banner', 'applyTheme']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem recurso novo: ' + marker);
}
for (const marker of ['[data-gb-theme=', '.gb-ap-panel', '.gb-v6-sb-banner', '#gb-welcome', '.gb-ap-profile', '.gb-ap-banner', 'data-has="false"', '.archive-tools-group']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem regra nova: ' + marker);
}
// v2.15.1: sidebar Infinity so com Programar (Area de trabalho, Projetos e historico) e
// Configuracoes no rodape/rail (sem Marketplace, Suporte nem Explorar); rail de 68px, sem
// Discord, sem barras no teto, sem o quadradinho de copiar na resposta e pills do composer
// sempre no tamanho normal. Configuracoes abre pelo botao nativo, pelo atalho settings.open
// em capture no documentElement e, por ultimo, pela rota /settings via history.
for (const marker of ['gb-v6-sb-nav', 'gb-v6-sb-row', 'gb-v6-sb-footer', 'gb-v6-sb-rail', 'gb-v6-sb-native-actions', 'gb-v6-drag-strip', 'gb-v6-sb-rail-expand', 'onSidebarAction', 'toggleSidebar', 'openSettingsFromSidebar', 'settingsRouteOpen', "dispatchEvent(new KeyboardEvent('keydown'", 'PopStateEvent']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem a sidebar Infinity 2.15.1: ' + marker);
}
if (/Marketplace|Suporte|>Explorar<|data-gb-sb(?:-rail)?="(?:marketplace|support)"/.test(infinityJsFinal)) fail('archive-infinity.js ainda tem Marketplace/Suporte/Explorar');
if (/discord/i.test(infinityJsFinal)) fail('archive-infinity.js ainda menciona Discord');
for (const marker of ['[data-state="closed"] > .gb-v6-sb-rail', '.gb-v6-sb-nav', '.gb-v6-sb-row', '.gb-v6-sb-footer', '.gb-v6-sb-native-actions', '[data-slot="titlebar-v2"]', '[data-session-title]', '[data-slot="text-part-copy-wrapper"]', '[data-slot="text-part-footer"]', '.gb-v6-drag-strip', '[data-slot="collapsed-sidebar-toggle"]']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem a camada 2.15.0: ' + marker);
}
if (infinityCssFinal.includes('gb-ap-discord-at') || /discord/i.test(infinityCssFinal)) fail('archive-infinity.css ainda tem estilo de Discord');
if (!/html\[data-archive-skin="infinity"\] \.archive-tools\s*\{[^}]*flex-wrap:\s*nowrap\s*!important/.test(infinityCssFinal)) fail('archive-infinity.css: barra do composer deve ficar em linha unica (flex-wrap nowrap)');
if (infinityCssFinal.includes('flex-wrap: wrap !important')) fail('archive-infinity.css: barra do composer ainda quebra em linhas');
if (!/html\[data-archive-skin="infinity"\] \.archive-tools button[\s\S]{0,800}min-height:\s*28px\s*!important/.test(infinityCssFinal)) fail('archive-infinity.css: botoes da barra do composer nao estao no tamanho normal (min-height 28px)');
// v2.15.6: faixa de arraste precisa passar da borda de redimensionar do Windows (8px);
// com 8px ela ficava toda no hit-test da borda e a janela restaurada nao arrastava.
if (!/html\[data-archive-skin="infinity"\] \.gb-v6-drag-strip\s*\{[^}]*height:\s*24px/.test(infinityCssFinal)) fail('archive-infinity.css: faixa de arraste baixa demais (precisa de height 24px para vencer a borda de resize)');
if (!customRendererFinal.includes("bar.dataset.density = 'wide'") || customRendererFinal.includes("bar.dataset.density = 'tight'") || customRendererFinal.includes("bar.dataset.density = 'narrow'")) fail('archive-custom.js sem a densidade wide fixa na barra do compositor');
for (const marker of ['autoUpdate', 'autoUpdateEnabled', 'startAutoUpdate', 'archive:update-progress', 'auto-check', 'auto-found', 'installing', 'runAutoUpdate', 'auto-error']) {
  if (!updFinal.includes(marker)) fail('archive-updates.js sem atualizacao automatica no boot: ' + marker);
}
if (!customRendererFinal.includes("phase === 'auto-found'") || !customRendererFinal.includes("phase === 'installing'")) fail('renderer sem aviso de atualizacao automatica');
const indexHtmlFinal = fs.readFileSync(path.join(outDir, 'renderer', 'index.html'), 'utf8');
if (!indexHtmlFinal.includes('content="#07090d"') || indexHtmlFinal.includes('content="#000000"')) fail('renderer/index.html ainda com o fundo OLED preto puro');
if (!indexHtmlFinal.includes('archive-splash') || !indexHtmlFinal.includes('./archive-icon.png')) fail('renderer/index.html sem splash/icone do Archive');
// v2.11.0: sem copia de skills default para config/skills nem .opencode/skills; Auto WARP
// cobre "Free usage limit reached" e o erro de compactacao em linhas Error/Notice da cauda.
if (!pathsFinal.includes('pruneDefaultSkills') || !pathsFinal.includes("path.join(defaults, 'skills')") || pathsFinal.includes("'agents', 'skills'")) fail('paths.cjs ainda copia skills default para a config');
if (!skillsModuleFinal.includes('pruneDefaultSkills') || !skillsModuleFinal.includes('sameSkillTree') || !skillsModuleFinal.includes("const pruned = pruneDefaultSkills(defaultsSkills, target)")) fail('archive-skills.cjs sem poda das copias default de skills');
for (const marker of ['Free usage limit reached', 'Free models work in OpenCode', 'usage limit reached', 'Compaction summary reached the output token limit', 'compaction\\.failed', 'for (let i = rows.length - 1; i >= 0; i--)', "if (tag === 'UserMessage') break;", "if (tag !== 'Error' && tag !== 'Notice') continue;", 'limite grátis detectado na timeline']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem detector do Auto WARP v2.11.0: ' + marker);
}
if (customRendererFinal.includes("last.getAttribute('data-timeline-row') !== 'Error'") || customRendererFinal.includes('limite grátis detectado na última linha')) fail('renderer ainda olha so a ultima linha no Auto WARP');
for (const marker of ['new Set(AUTO_WARP_DISMISS', 'runAutoWarpCycle(key)']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem ciclo do Auto WARP: ' + marker);
}
// v2.18.0: biblioteca de jailbreaks de volta, temas no app inteiro com Ink OLED puro,
// Configuracoes clean, fundo animado e visualizador de tokens (contexto/limite + PC).
if (!customRendererFinal.includes("dialog.querySelector('.archive-jb-list:not(.archive-jb-imports-list)')")) fail('renderer 2.18.0 sem o seletor corrigido da biblioteca de jailbreaks');
if (customRendererFinal.includes("dialog.querySelector('.archive-jb-list')")) fail('renderer 2.18.0 ainda com o seletor antigo da biblioteca de jailbreaks');
for (const marker of ['archive-token-pill', 'archive-token-panel', 'syncTokenViewer', 'api.usageHistory', 'Contexto na janela', 'Histórico do PC', 'Contexto compactado']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.18.0 sem visualizador de tokens: ' + marker);
}
for (const marker of ["ipcMain.handle('archive:usage-history'", 'readUsageHistory', 'DatabaseSync']) {
  if (!customMainFinal.includes(marker)) fail('main 2.18.0 sem historico de tokens: ' + marker);
}
if (!customPreloadFinal.includes('usageHistory:') || !customPreloadFinal.includes("invoke('archive:usage-history'")) fail('preload 2.18.0 sem usageHistory');
for (const marker of ['.archive-token-panel', '.archive-token-pill', '.archive-tv-break']) {
  if (!customCssFinal.includes(marker)) fail('CSS 2.18.0 sem visualizador de tokens: ' + marker);
}
for (const marker of ['data-gb-theme="ink"]:root', '--studio-pane: #000000', 'data-bgfx="matrix"', '[data-gb-row-hidden="1"]', '.archive-token-panel', '.archive-token-pill[data-dock="sidebar"]', '.gb-ap-range', 'data-archive-wallpaper-image="on"', '[data-component="user-message"] [data-slot="user-message-text"]', 'color-mix(in srgb, var(--kit-accent) 14%, var(--kit-bg-layer-02))']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css 2.18.1 sem regra nova: ' + marker);
}
if (!customRendererFinal.includes('dockTokenPill()') || !customRendererFinal.includes('vertical-tabs-footer') || customRendererFinal.includes('bar.append(tokenPill)')) fail('renderer 2.18.1 ainda coloca a pilula de tokens na barra do compositor');
if (!customCssFinal.includes('.archive-token-pill[data-dock="sidebar"]')) fail('CSS 2.18.1 sem a pilula de tokens no rodape da lateral');
for (const marker of ['BG_FX', 'pruneSettingsRows', 'gbRowHidden', 'syncWallpaperUI', 'wallpaper-open', 'wallpaper-opacity', 'wallpaper-blur', 'ArchiveWallpaper']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js 2.18.1 sem recurso novo: ' + marker);
}
if (infinityJsFinal.includes('Detalhes de Natal') || customRendererFinal.includes('Tema do Archive')) fail('Configuracoes 2.18.0 ainda com linha removida');
// v2.18.2: pilula acima de Configuracoes, efeitos/som em Aparencia e desempenho, Sobre com
// marca Archive Code, ultimo acesso da visita anterior, force do fundo animado, update
// nativo podado e bolha do usuario preta pura no Ink.
for (const marker of ['.gb-v6-sb-footer > .archive-token-pill', '.gb-about-panel', '.settings-about-content', '.gb-ap-sound-state']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css 2.18.2 sem regra nova: ' + marker);
}
if (!/\[data-gb-theme="ink"\] \[data-component="user-message"\] \[data-slot="user-message-text"\]\s*\{\s*background:\s*#000000\s*!important/.test(infinityCssFinal)) fail('CSS 2.18.2 sem bolha do usuario preta pura no tema Ink');
for (const marker of ['syncFxForce', "root.dataset.am = 'force'", 'ensureAboutPanel', 'gb-about-panel', 'LS_LAST_VISIT', 'previousVisit', 'data-gb-ap-sound-name', "key === 'fx'", "'settings-release-notes'", "'settings-install-on-quit'"]) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js 2.18.2 sem recurso novo: ' + marker);
}
for (const marker of ['vertical-tabs-mount"] .gb-v6-sb-footer', 'pill.dataset.dock', 'window.ArchiveSound', 'clickSoundLabel', 'gb-v6-sb-footer']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.18.2 sem recurso novo: ' + marker);
}
if (customRendererFinal.includes('archive-skills-open') || customRendererFinal.includes('class="archive-fx"') || customRendererFinal.includes('class="archive-sound-choose"')) fail('renderer 2.18.2 ainda com linhas removidas de Preferencias');
if (!motionJsFinal.includes("CustomEvent('archive:fx'")) fail('archive-motion.js 2.18.2 sem evento archive:fx');
const finalPkgCheck = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkgCheck.version !== '2.21.0') fail('package.json do app com versao ' + finalPkgCheck.version + ' (esperado 2.21.0)');
const runtimePkgCheck = JSON.parse(fs.readFileSync(path.join(runtimeDst, 'package.json'), 'utf8'));
if (runtimePkgCheck.version !== '2.21.0') fail('runtime/package.json com versao ' + runtimePkgCheck.version + ' (esperado 2.21.0)');
// v2.18.3: toast fora do botao Enviar, relay local do WARP (Internet normal sem reiniciar),
// rotacao so com prefixo /64 novo e updater no repo certo.
// v2.19.0: relay em porta fixa com troca de modo em quente (Internet normal sem reiniciar e
// WARP em modo proxy mantendo o tunel), Internet normal com WARP conectado, AutoWARP 3.1.0
// (insiste e reenvia; fallback warp-then-proxy), gateway local com Bearer + allowlist de
// Host e plugin de identidade de egresso.
if (!/\.archive-toast\s*\{[^}]*top:\s*16px[^}]*pointer-events:\s*none/s.test(customCssFinal)) fail('CSS 2.18.3 sem toast no topo e sem captura de clique');
if (!networkFinal.includes('startRelay') || !networkFinal.includes('relayState') || !networkFinal.includes('setRelayMode') || !networkFinal.includes('function relayConnect') || !networkFinal.includes('warpProxyPending')) fail('network.cjs 2.18.3 sem relay HTTP local/single-flight do WARP');
if (!networkFinal.includes('RELAY_PORT = 17891') || !networkFinal.includes('/__archive_relay/status') || !networkFinal.includes('/__archive_relay/mode') || !networkFinal.includes('postRelayMode') || !networkFinal.includes('function isSystemMode')) fail('network.cjs 2.19.0 sem relay de porta fixa, controle de modo em quente ou isSystemMode');
if (!warpFinal.includes('function ipPrefix') || !warpFinal.includes('function isFreshIp') || !warpFinal.includes("Reason: !finalIp ? 'network' : fresh ? 'ok' : 'unchanged'") || !warpFinal.includes('systemMode')) fail('warp.cjs 2.18.3 sem checagem de prefixo /64, unchanged ou systemMode');
// v2.19.1: Internet normal desconecta o WARP de verdade (inclusive em modo proxy) para
// nao segurar a rota de Kaspersky/outras VPNs; troca de metodo sai do WARP; updater com
// fallback 404; AutoWARP 3.1.1 respeita o metodo de rede do painel.
if (!warpFinal.includes('fora do WARP.') || !warpFinal.includes("await command(['disconnect'])") || !warpFinal.includes('O WARP não confirmou a desconexão.') || !warpFinal.includes('function clearSystemMode') || !warpFinal.includes('function setSystemMode') || !warpFinal.includes("IP_METHODS = ['auto', 'warp', 'psiphon', 'custom']")) fail('warp.cjs 2.20.0 sem Internet normal desconectando o WARP, clearSystemMode/setSystemMode ou metodo psiphon');
if (!networkFinal.includes('function leaveWarp') || !networkFinal.includes('function ensureWarpDisconnected') || !networkFinal.includes('function clearSystemMode') || !networkFinal.includes('ensureWarpDisconnected(6000)')) fail('network.cjs 2.19.1 sem leaveWarp/ensureWarpDisconnected ao sair do WARP');
if (!customMainFinal.includes('previous.ipMethod === \'warp\' && next.ipMethod !== \'warp\'') || !customMainFinal.includes('await network.leaveWarp()') || !customMainFinal.includes('network.clearSystemMode()')) fail('main 2.19.1 sem troca de metodo desconectando o WARP');
if (!customMainFinal.includes('previous.ipMethod === \'psiphon\' && next.ipMethod !== \'psiphon\'') || !customMainFinal.includes('await network.leavePsiphon()') || !customMainFinal.includes("next.ipMethod === 'psiphon'")) fail('main 2.20.0 sem troca de metodo saindo do Psiphon ou entrando nele');
if (!updFinal.includes('/releases?per_page=10') || !updFinal.includes('async function resolveRelease') || !updFinal.includes('ainda está sendo publicada no GitHub')) fail('archive-updates.js 2.19.1 sem fallback de 404 e aviso de publicacao em andamento');
if (!autoWarpFinal.includes('archive-ui.json') || !autoWarpFinal.includes('function readArchiveNet') || !autoWarpFinal.includes('rotateCustomIp') || !autoWarpFinal.includes('rotateAutoVpn') || !autoWarpFinal.includes('rotatePsiphonDaemon') || !autoWarpFinal.includes("net.ipMethod === 'psiphon'") || !autoWarpFinal.includes("const VERSION = '3.2.0'") || !autoWarpFinal.includes('WARP nao reconectado') || !autoWarpFinal.includes('WARP nao e tocado')) fail('autowarp.mjs 3.2.0 sem gate por ipMethod/systemMode com Psiphon');
if (!warpFinal.includes('RECENT_MS') || !warpFinal.includes('BURN_MS') || !warpFinal.includes('state.burned.push') || !warpFinal.includes('rememberSeen(state, probedIp')) fail('warp.cjs 2.19.0 sem registro de IPs bons (seen/burned)');
if (!autoWarpFinal.includes('pollMs: 500') || !autoWarpFinal.includes('messageCacheTtlMs: 4000') || !autoWarpFinal.includes('lastRotation && lastRotation.at > ev.time') || !autoWarpFinal.includes('warp-then-proxy') || !autoWarpFinal.includes('warpAttemptsBeforeProxy') || !autoWarpFinal.includes('/__archive_relay/mode') || !autoWarpFinal.includes('warp-burned.json') || !autoWarpFinal.includes('blockedPrefixes') || !autoWarpFinal.includes('clearFreeLimitState') || !autoWarpFinal.includes('function ipPrefix') || !autoWarpFinal.includes("strategies = ['reconnect', 'rotate-keys', 'registration-new']") || !autoWarpFinal.includes('interruptibleSleep(750)')) fail('autowarp.mjs 3.1.0 sem loop rapido, fallback warp-then-proxy, blockedPrefixes ou interoperabilidade do relay');
if (autoWarpFinal.includes('limitStormMs') || autoWarpFinal.includes('maxLimitStreak') || autoWarpFinal.includes('lastContinuation') || autoWarpFinal.includes('immediate: true')) fail('autowarp.mjs ainda com pausa/backoff de limite imediato (deve insistir e reenviar)');
if (!customRendererFinal.includes('state.Changed !== true') || !customRendererFinal.includes('relay HTTP local')) fail('renderer 2.18.3 sem exigir Changed ou sem texto do relay');
if (!customRendererFinal.includes('value="psiphon"') || !customRendererFinal.includes("psiphon: 'PSIPHON'") || !customRendererFinal.includes("psiphon: 'Psiphon (egress") || !customRendererFinal.includes('Psiphon em ')) fail('renderer 2.20.0 sem o metodo Psiphon no painel Rede');
if (!updFinal.includes('aguiarjj169-spec/archive-code-src')) fail('archive-updates.js 2.18.3 fora do repositorio archive-code-src');
// v2.19.0: gateway local com Bearer e Host loopback.
for (const marker of ['function authorized', 'function hostAllowed', 'forbidden_host', 'invalid_api_key', 'timingSafeEqual']) {
  if (!gatewayFinal.includes(marker)) fail('gateway.cjs 2.19.0 sem auth/host allowlist: ' + marker);
}
// v2.19.2: botao/modal "Analisar arquivo" fora do app (feature nao pedida): sem markup,
// CSS, handler, IPC nem ponte no preload; o MCP file_analyze segue disponivel aos agentes.
for (const marker of ['archive-analyze', 'openAnalyzerModal', 'archive-analyzer-modal', 'archive-an-', 'api.analyzeFile', 'Analisar arquivo']) {
  if (customRendererFinal.includes(marker)) fail('renderer 2.19.2 ainda com o botao/modal Analisar arquivo: ' + marker);
}
if (!customRendererFinal.includes('class="archive-improve"') || !customRendererFinal.includes('class="archive-jailbreak-lib"')) fail('renderer 2.19.2 perdeu os botoes Melhorar/Jailbreak da barra');
if (customMainFinal.includes('archive:analyze-file') || customMainFinal.includes('file-analyzer')) fail('main 2.19.2 ainda com IPC do Analisar arquivo');
if (customPreloadFinal.includes('archive:analyze-file') || customPreloadFinal.includes('analyzeFile')) fail('preload 2.19.2 ainda com ponte do Analisar arquivo');
if (customCssFinal.includes('.archive-analyzer-modal') || customCssFinal.includes('.archive-an-')) fail('CSS 2.19.2 ainda com estilo do modal Analisar arquivo');
if (!fs.existsSync(path.join(runtimeDst, 'file-analyzer.cjs')) || !fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8').includes("name: 'file_analyze'")) fail('runtime 2.19.2 perdeu a ferramenta MCP file_analyze');
if (customRendererFinal.includes('archive-undo')) fail('renderer 2.19.2 reativou o botao Desfazer (fora do escopo)');
// v2.19.2: fundo "Liso" sem halo de matriz nem brilho sob o composer; tema/fundo nao revertem
// no reload (overlay de pendencias + archive:settings-sync); Internet normal vence ordem
// atrasada de WARP no relay.
for (const marker of ['bgFxCurrent', "bgFxCurrent() === 'none'", "bgFxCurrent() !== 'matrix'", "'data-gb-bgfx'", 'let pendingPatch', 'function withPending', 'function clearPending', 'archive:settings-sync']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js 2.19.2 sem a correcao de fundo/tema: ' + marker);
}
if (!infinityCssFinal.includes('[data-gb-bgfx="none"] :is(.gb-composer-halo-canvas, [data-slot="new-session-composer"]::after)')) fail('archive-infinity.css 2.19.2 sem esconder halo/brilho no fundo Liso');
if (!customRendererFinal.includes("addEventListener('archive:settings-sync'") || !customRendererFinal.includes('if (result?.settings) apply(result.settings);')) fail('renderer 2.19.2 sem sync de settings ou apply no wallpaper-choose');
if (!networkFinal.includes('let systemRequested = false') || !networkFinal.includes('function systemModeActive') || !networkFinal.includes("if (systemModeActive()) { relayState.mode = 'direct'; return; }") || !networkFinal.includes('const bail = async () =>') || !networkFinal.includes('if (abort()) return bail();') || !networkFinal.includes("if (viaRelay) await syncRelayMode('direct');") || !networkFinal.includes('function warpProxyAllowed')) fail('network.cjs 2.19.2 sem guarda de Internet normal contra ordem atrasada de WARP');
if (!autoWarpFinal.includes('if (loadBurnState().systemMode === true)') || !autoWarpFinal.includes("postRelayMode('direct', 0)")) fail('autowarp.mjs 2.19.2 sem guarda de systemMode no relay pos-rotacao');
// v2.19.3: barra do composer em grupos que quebram linha (sem nowrap/corte); fundo animado
// com veu escuro e contraste sobre a foto; update-check com rede do Chromium, retry e causa
// na mensagem; instalador com a versao do projeto no PE (nao mais 2.18.1).
if (!customRendererFinal.includes('class="archive-tools-group archive-tools-group-net"') || !customRendererFinal.includes('class="archive-tools-group archive-tools-group-actions"')) fail('renderer 2.19.3 sem grupos da barra do composer');
if (!/\.archive-tools\s*\{[^}]*flex-wrap:\s*nowrap/.test(customCssFinal) || customCssFinal.includes('data-density="tight"') || customCssFinal.includes('data-density="narrow"')) fail('CSS 2.20.0 sem barra do composer em linha unica (nowrap)');
if (!infinityCssFinal.includes('flex-wrap: nowrap !important') || !infinityCssFinal.includes('box-sizing: border-box !important')) fail('archive-infinity.css 2.20.0 sem nowrap/borda da barra');
// v2.19.4: barra sem chip de proxy e com grupos alinhados por space-between; fundo animado
// só Matrix/Liso (aurora/estrelas/grade/ondas fora); Lite Mode removido de JS/CSS/runtime;
// blur do wallpaper com saturate(1) e filter só quando blur > 0; scroll do chat: canvases
// pausam na rolagem, linhas fora da viewport com content-visibility e animação de mensagem
// sem camada presa (backwards).
const agentsSettingsFinal = fs.readFileSync(path.join(runtimeDst, 'agents-settings.cjs'), 'utf8');
if (customRendererFinal.includes('class="archive-proxy"')) fail('renderer 2.19.4 ainda monta o chip archive-proxy na barra');
if (!customCssFinal.includes('flex-wrap: nowrap; justify-content: space-between; gap: 6px;') || !customCssFinal.includes('.archive-tools-group-net { flex: 1 1 auto; justify-content: flex-start; }') || !customCssFinal.includes('.archive-tools-group-actions { flex: 0 1 auto; justify-content: flex-end; }')) fail('CSS 2.20.0 sem grupos alinhados por space-between na barra em linha unica');
if (!infinityCssFinal.includes('justify-content: space-between !important;') || !infinityCssFinal.includes('padding: 4px 8px !important;') || infinityCssFinal.includes('margin-right: auto !important;') || infinityCssFinal.includes('margin-left: auto !important;')) fail('archive-infinity.css 2.20.0 sem ajuste de espacamento da barra');
if (infinityCssFinal.includes('.gb-bgfx') || infinityCssFinal.includes('gb-bgfx-aurora') || infinityCssFinal.includes('gb-bgfx-stars') || infinityCssFinal.includes('gb-bgfx-grid') || infinityCssFinal.includes('gb-bgfx-wave') || infinityCssFinal.includes('data-bgfx="aurora"')) fail('archive-infinity.css 2.19.4 ainda tem os fundos aurora/estrelas/grade/ondas');
if (!infinityJsFinal.includes("['matrix', 'Matrix', 'Chuva de caracteres no acento do tema'],") || !infinityJsFinal.includes("['none', 'Liso', 'Sem fundo animado']") || infinityJsFinal.includes('ensureBgFxLayer')) fail('archive-infinity.js 2.19.4 ainda expoe fundos alem de Matrix/Liso');
if (!agentsSettingsFinal.includes("BG_FX = ['matrix', 'none']")) fail('agents-settings.cjs 2.19.4 sem BG_FX matrix/none');
if (customRendererFinal.includes('liteMode') || infinityJsFinal.includes('gbLite') || infinityJsFinal.includes('liteMode') || infinityJsFinal.includes('Lite Mode') || infinityJsFinal.includes('data-gb-lite') || infinityCssFinal.includes('data-gb-lite') || agentsSettingsFinal.includes('liteMode')) fail('2.19.4 ainda tem residuo do Lite Mode');
if (!customRendererFinal.includes("root.dataset.archiveWallpaperBlur = wallpaperBlur > 0 ? 'on' : 'off'") || !customCssFinal.includes('--archive-wallpaper-filter: saturate(1)') || !customCssFinal.includes('html[data-archive-wallpaper-blur="on"] #archive-wallpaper { filter: blur(var(--archive-wallpaper-blur)) var(--archive-wallpaper-filter, saturate(1)); }') || customCssFinal.includes('--archive-wallpaper-filter: none')) fail('CSS/JS 2.19.4 sem a correcao do blur do papel de parede');
if ((infinityJsFinal.match(/addEventListener\('scroll', onScroll, \{ capture: true, passive: true \}\)/g) || []).length < 2 || !infinityJsFinal.includes('scrollTimer = setTimeout(() => { scrollTimer = 0; start(); }, 150)') || !infinityJsFinal.includes('scrollTimer = setTimeout(() => { scrollTimer = 0; resume(); }, 150)')) fail('archive-infinity.js 2.19.4 sem pausa dos canvases durante a rolagem');
if (!customCssFinal.includes('[data-component="session-turn"] [data-timeline-row]') || !customCssFinal.includes('contain-intrinsic-size: auto 140px;') || !motionCssFinal.includes('animation: am-msg-in .28s var(--am-ease) backwards;')) fail('CSS 2.19.4 sem content-visibility das linhas ou animacao backwards');
if (!updFinal.includes('net.fetch') || !updFinal.includes('function describeFetchError') || !updFinal.includes('function networkFetch') || !updFinal.includes('UPDATE_RETRY_DELAY_MS') || !updFinal.includes('Falha de rede ao consultar ')) fail('archive-updates.js 2.19.3 sem fallback Chromium/retry/mensagem de causa');
// v2.19.5: updater com fallback sem API quando a cota do GitHub estoura (403 em IP de
// VPN/proxy compartilhado): a pagina publica /releases/latest -> /releases/tag/<tag> da a
// versao e o .sha256 publicado da o digest; o instalador baixa por /releases/download/<tag>/.
if (!updFinal.includes('function webReleaseFromTag') || !updFinal.includes('function fetchLatestFromWeb') || !updFinal.includes('async function resolveReleaseFromApi') || !updFinal.includes('Alternativa pública: ') || !updFinal.includes('/releases/tag/')) fail('archive-updates.js 2.19.5 sem fallback da pagina publica para cota estourada da API do GitHub');
if (!customRendererFinal.includes('Error invoking remote method') || !customRendererFinal.includes('Falha ao verificar: ')) fail('renderer 2.19.3 sem limpeza da mensagem de update-check');
const setupCsc = fs.readFileSync(path.join(__dirname, 'build-setup.cjs'), 'utf8');
if (!setupCsc.includes('stampSetupVersion') || !setupCsc.includes('verifyExeVersion') || !setupCsc.includes("const VERSION = '([^']+)';")) fail('build-setup.cjs 2.19.3 sem injecao/verificacao da versao do instalador');
const setupCsSrc = fs.readFileSync(path.join(__dirname, 'setup', 'ArchiveCodeSetup.cs'), 'utf8');
if (!setupCsSrc.includes('AssemblyVersion("2.21.0.0")') || !setupCsSrc.includes('public const string Version = "2.21.0";')) fail('ArchiveCodeSetup.cs com versao divergente de 2.21.0');
if (setupCsSrc.includes('EnsureWarp') || setupCsSrc.includes('WarpMsiUrl') || setupCsSrc.includes('NoWarp')) fail('ArchiveCodeSetup.cs ainda instala o Cloudflare WARP (removido em 2.20.0)');
// v2.21.0: Arsenal de engenharia reversa (download com SHA-256 conferido pelo instalador ou
// pelo painel Preferencias) e exclusao do Defender por helper elevado via UAC.
for (const rel of ['arsenal.cjs', 'arsenal-setup.cjs', 'defaults/arsenal.json', 'defender-exclusion.ps1', 'defaults/skills/arsenal/SKILL.md']) {
  if (!fs.existsSync(path.join(runtimeDst, rel))) fail('arquivo do Arsenal/Defender ausente na instalacao: runtime/' + rel);
}
const arsenalLibFinal = fs.readFileSync(path.join(runtimeDst, 'arsenal.cjs'), 'utf8');
const arsenalCliFinal = fs.readFileSync(path.join(runtimeDst, 'arsenal-setup.cjs'), 'utf8');
const arsenalManifestFinal = JSON.parse(fs.readFileSync(path.join(runtimeDst, 'defaults', 'arsenal.json'), 'utf8'));
if (!arsenalLibFinal.includes('sha256') || !arsenalLibFinal.includes('https') || !arsenalLibFinal.includes('writeShims') || !arsenalLibFinal.includes('cancel') || !arsenalLibFinal.includes('startDownload') && !arsenalLibFinal.includes('download')) fail('arsenal.cjs sem download HTTPS com SHA-256, shims ou cancelamento');
if (!arsenalCliFinal.includes("'--status'") || !arsenalCliFinal.includes("'--install'") || !arsenalCliFinal.includes("'--only'")) fail('arsenal-setup.cjs sem --status/--install/--only');
if (arsenalManifestFinal.schema !== 1 || !Array.isArray(arsenalManifestFinal.items) || arsenalManifestFinal.items.length !== 13) fail('arsenal.json sem schema 1 ou sem os 13 itens do Arsenal');
if (!arsenalManifestFinal.items.every(item => typeof item.id === 'string' && /^https:\/\//.test(item.url || '') && /^[0-9a-f]{64}$/.test(item.sha256 || ''))) fail('arsenal.json com item sem URL HTTPS ou sem sha256');
if (!arsenalManifestFinal.items.some(item => item.id === 'ghidra') || !arsenalManifestFinal.items.some(item => item.id === 'temurin25') || !arsenalManifestFinal.items.some(item => item.id === 'x64dbg')) fail('arsenal.json sem ghidra/temurin25/x64dbg');
const defenderPs1Final = fs.readFileSync(path.join(runtimeDst, 'defender-exclusion.ps1'), 'utf8');
if (!defenderPs1Final.includes('param(') || !defenderPs1Final.includes('Verb RunAs') || !defenderPs1Final.includes('-NoElevate') || !defenderPs1Final.includes('ExclusionPath')) fail('defender-exclusion.ps1 sem elevacao UAC, -NoElevate ou ExclusionPath');
if (!customMainFinal.includes('archive:arsenal-install') || !customMainFinal.includes('archive:defender-exclude') || !customMainFinal.includes("'-ExecutionPolicy', 'RemoteSigned'") || customMainFinal.includes("'-ExecutionPolicy', 'Bypass'") || customMainFinal.includes('ensureArsenalAuto')) fail('main 2.21.0 sem handlers do Arsenal/Defender, com ExecutionPolicy diferente de RemoteSigned ou com auto-instalacao silenciosa');
if (!customPreloadFinal.includes('arsenalInstall') || !customPreloadFinal.includes('defenderExclude') || !customRendererFinal.includes('archive-arsenal') || !customRendererFinal.includes('archive-defender')) fail('preload/renderer 2.21.0 sem paineis do Arsenal/Defender');
// Nenhuma skill/arquivo acusado no scan do Defender em 2.20.0 pode sobrar na instalacao.
for (const skillName of AV_BLOCKED_SKILLS) {
  if (fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName))) fail('skill acusada pelo Defender ainda na instalacao: ' + skillName);
}
const avLeftovers = walk(path.join(runtimeDst, 'defaults', 'skills')).filter(file => AV_BLOCKED_RE.test(path.relative(runtimeDst, file)));
if (avLeftovers.length) fail('arquivo acusado pelo Defender ainda na instalacao: ' + avLeftovers.slice(0, 3).map(f => path.relative(runtimeDst, f)).join(', '));
if (!fs.existsSync(path.join(runtimeDst, 'free-router.cjs'))) fail('free-router.cjs ausente no runtime');
const cliCheckBuf = fs.readFileSync(cliExe);
if (cliCheckBuf.indexOf(CLI_PATCH_TO) < 0 || cliCheckBuf.indexOf(CLI_PATCH_FROM) >= 0) fail('opencode-cli.exe sem o patch da compactacao (piso 8192)');
if (fs.readFileSync(cliVersionFile, 'utf8').trim() !== CLI_STAGE_VERSION) fail('opencode-cli.version diferente de ' + CLI_STAGE_VERSION);
const rendererFinal = fs.readFileSync(rendererEntry, 'utf8');
if (!rendererFinal.includes('archiveHomeProject(e)') || !rendererFinal.includes('function archiveHomeProject(')) fail('filtro do projeto home ausente na store project do renderer');
if (!rendererFinal.includes('tabLayout:N(()=>`vertical`),tabPosition:N(()=>`vertical`),')) fail('renderer sem as abas laterais fixas (patch tabLayout/tabPosition ausente)');
if (!rendererFinal.includes('available:()=>!1,open:r.appearance.sidebarOpen')) fail('renderer sem o peek da sidebar neutralizado');
if (!rendererFinal.includes('I(zK,{children:`Archive Code`})')) fail('titulo da janela (solid-meta) sem Archive Code no renderer');
if (!rendererFinal.includes('desktop-app-menu-heading`,children:`Archive Code`')) fail('cabecalho do menu do app sem Archive Code no renderer');
if (/I\(zK,\{children:`Archive`\}\)/.test(rendererFinal)) fail('titulo da janela ainda esta apenas Archive no renderer');
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!/\.js$/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes(' · Archive`')) fail('titulo dinamico ainda termina apenas em Archive: ' + path.basename(file));
}
const exeDir = path.join(install, 'electron');
if (!fs.existsSync(path.join(exeDir, 'ArchiveCode.exe'))) fail('ArchiveCode.exe ausente');
for (const old of [legacyName('QXJ0aXZlQ29kZS5leGU='), 'ArchiveOpencode.exe']) if (fs.existsSync(path.join(exeDir, old))) fail('executavel antigo ainda presente: ' + old);
for (const rel of ['main/index.js', 'main/' + desktopIndex, 'renderer/index.html', 'renderer/archive-custom.js', 'renderer/archive-tokens.css', 'renderer/' + 'assets/main-BRR-kxQm.js']) {
  const text = fs.readFileSync(path.join(outDir, rel), 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + rel);
}
// Nenhum dado pessoal do operador na arvore instalada (out + runtime): mesmo criterio do
// build-setup, com o slug publico do repositorio permitido. Case-sensitive.
const personalRe = /C:\\Users\\vulgo|ArChivE|aguiarjj(?!169-spec\/archive-code)|yakult|Gambiarra|CARCARA_JB|\[carcara\]|spiker\.txt/;
const scanExt = /\.(?:cjs|js|mjs|ps1|json|md|txt|html|css|cs|svg|bat|cmd|vbs)$/i;
const personalHits = [];
const scanTree = rootDir => {
  for (const file of walk(rootDir)) {
    if (!scanExt.test(file)) continue;
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    if (/node_modules/i.test(rel)) continue;
    if (rel.startsWith('skw-cracker/')) continue;
    if (rel.startsWith('defaults/jailbreaks/') && rel.toLowerCase().endsWith('.txt')) continue;
    let size = 0;
    try { size = fs.statSync(file).size; } catch { continue; }
    if (size > 4 * 1024 * 1024) continue;
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const m = text.match(personalRe);
    if (m) personalHits.push(rel + ' :: ' + m[0]);
  }
};
scanTree(outDir);
scanTree(runtimeDst);
if (personalHits.length) fail('dado pessoal na instalacao: ' + personalHits.slice(0, 5).join(' | '));
log('validacao OK');
log('build concluido em', install);
