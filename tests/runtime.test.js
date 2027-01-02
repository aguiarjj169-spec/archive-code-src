// Teste do runtime Archive Code 2.21.0: resolve caminhos, inicializa em diretorios temporarios,
// confere conteudo semeado, sincronizacao .opencode, MCP unico archive-skills (nativo + SKW por proxy),
// ditado de modelo unico, preferencias, atualizador GitHub, WARP em modo proxy e recursos do overlay.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const install = process.argv[2] || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'ArchiveOpencode');
const runtime = path.join(install, 'runtime');
const { resolvePaths, initialize, environment, DEFAULT_PORT, SERVICE_FILE, MCP_NAME, SKW_MCP_NAME, LEGACY_MCP_NAMES, LEGACY_THEME_FILES, LEGACY_PLUGIN_FILES, VERSION: RUNTIME_VERSION } = require(path.join(runtime, 'paths.cjs'));
const skillsLib = require(path.join(runtime, 'archive-skills.cjs'));
const speech = require(path.join(runtime, 'speech.cjs'));

const oldName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_EXE_BASE = oldName('QXJ0aXZlQ29kZQ==');
const OLD_BRAND_RE = new RegExp([
  oldName('U3Bpa2VyQ29kZQ=='), oldName('U1BJS0VSQ09ERQ=='), oldName('TGFycENvZGU='), oldName('bGFycGNvZGU='),
  oldName('U3Bpa2Vy'), oldName('c3Bpa2Vy'), oldName('YXJ0aXZl'), 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-test-'));
const seed = path.join(tmp, 'seed');
fs.mkdirSync(seed, { recursive: true });
fs.writeFileSync(path.join(seed, 'opencode.json'), JSON.stringify({
  providers: { demo: { name: 'Demo' } },
  default_agent: 'build',
  agents: { build: { model: 'demo/antigo' } },
  mcp: {
    [LEGACY_MCP_NAMES[0]]: { type: 'local', command: ['C:\\antigo\\legado-injector.exe', '--mcp', 'cheat'], enabled: true },
    [LEGACY_MCP_NAMES[1]]: { type: 'local', command: ['C:\\antigo\\legado-mcp.cjs'], enabled: true },
    'SKW-CRACKER-V2': { type: 'local', command: ['C:\\antigo\\skw-v2\\dist\\index.js'], enabled: true },
    [SKW_MCP_NAME]: { type: 'local', command: ['C:\\Program Files\\Archive\\runtime\\node.exe', 'C:\\Program Files\\Archive\\runtime\\skw-cracker\\dist\\index.js'], enabled: true },
    'skw-crack-v3-mcp': { type: 'local', command: ['C:\\antigo\\skw-v3\\dist\\index.js'], enabled: true }
  }
}, null, 2));
fs.writeFileSync(path.join(seed, 'cli.json'), JSON.stringify({ theme: { name: 'legado', mode: 'dark' } }, null, 2));

const options = {
  home: tmp,
  appData: path.join(tmp, 'Roaming'),
  install,
  profile: path.join(tmp, 'profile'),
  config: path.join(tmp, 'config'),
  seedConfig: seed
};

const paths = resolvePaths(options);
// Estado invalido de build antiga (sem url/pid) deve ser removido pelo initialize.
fs.mkdirSync(path.dirname(paths.service), { recursive: true });
fs.writeFileSync(paths.service, JSON.stringify({ port: 3088, password: 'legado' }));
initialize(paths);
const legacyStateRemoved = !fs.existsSync(paths.service);
// Um estado valido gravado pelo motor CLI e preservado entre inicializacoes.
const validState = { id: 'test-id', version: '2.5.2', url: 'http://127.0.0.1:3088', pid: 1234, password: 'senha-valida-do-motor-1234567890' };
fs.writeFileSync(paths.service, JSON.stringify(validState));
initialize(paths); // idempotente
initialize(paths);
// O CLI compilado grava um {password} legado em config/<SERVICE_FILE>; initialize limpa.
const legacyConfigService = path.join(paths.config, SERVICE_FILE);
fs.writeFileSync(legacyConfigService, JSON.stringify({ password: 'legado' }));
initialize(paths);
const legacyConfigServiceRemoved = !fs.existsSync(legacyConfigService);

const configDir = paths.config;
const config = JSON.parse(fs.readFileSync(path.join(configDir, 'opencode.json'), 'utf8'));
const stateText = fs.readFileSync(paths.service, 'utf8');
const state = JSON.parse(stateText);
const cli = JSON.parse(fs.readFileSync(path.join(configDir, 'cli.json'), 'utf8'));
const agents = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
const settings = require(path.join(runtime, 'agents-settings.cjs'))(configDir);
const mcp = config.mcp?.[MCP_NAME];
const mcpKeys = Object.keys(config.mcp || {});

const project = path.join(tmp, 'projeto');
fs.mkdirSync(path.join(project, '.opencode'), { recursive: true });
fs.writeFileSync(path.join(project, '.opencode', 'opencode.json'), JSON.stringify({ mcp: { 'SKW-CRACKER-V2': { type: 'local', command: ['antigo'], enabled: true } } }, null, 2));
// Builds ate 2.10.0 copiavam as skills default para .opencode/skills; o syncProject poda as
// copias identicas e mantem so a skill propria (editada ou nova).
const projectSkillsDir = path.join(project, '.opencode', 'skills');
const defaultsSkillsDir = path.join(runtime, 'defaults', 'skills');
fs.cpSync(path.join(defaultsSkillsDir, 'frontend-design'), path.join(projectSkillsDir, 'frontend-design'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'design-taste'), path.join(projectSkillsDir, 'design-taste'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'gsap'), path.join(projectSkillsDir, 'gsap'), { recursive: true });
fs.appendFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), '\nAjuste local do projeto.\n');
fs.mkdirSync(path.join(projectSkillsDir, 'skill-do-projeto'), { recursive: true });
fs.writeFileSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'), '---\nname: skill-do-projeto\ndescription: skill propria do projeto\n---\nCorpo da skill do projeto.\n');
const sync = skillsLib.syncProject(project, paths);
const projectConfig = JSON.parse(fs.readFileSync(path.join(project, '.opencode', 'opencode.json'), 'utf8'));
const projectMcp = projectConfig.mcp?.[MCP_NAME];
const projectMcpKeys = Object.keys(projectConfig.mcp || {});
const projectSkills = fs.existsSync(projectSkillsDir) ? fs.readdirSync(projectSkillsDir) : [];
const projectSkillEdited = fs.existsSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md')) && fs.readFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), 'utf8').includes('Ajuste local do projeto.');
const projectSkillCustom = fs.existsSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'));

const skwNames = ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'];
const rpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'criar jailbreak para GPT com persona sem restricao' } } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'skill_list', arguments: {} } },
  { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'crackear exe protegido com VMProtect, remover trial e gerar keygen' } } },
  { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skw_status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'skw_ambiente', arguments: {} } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const mcpRun = spawnSync(paths.node, [paths.mcpServer, '--mcp', 'all'], { input: rpc, encoding: 'utf8', timeout: 60000, windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
const mcpLines = (mcpRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const byId = id => mcpLines.find(msg => msg.id === id);
const initResult = byId(1)?.result;
const toolsResult = byId(2)?.result;
const routerText = byId(3)?.result?.content?.[0]?.text || '';
const listText = byId(4)?.result?.content?.[0]?.text || '';
const crackRouterText = byId(5)?.result?.content?.[0]?.text || '';
const skwStatusText = byId(6)?.result?.content?.[0]?.text || '';
const skwAmbienteText = byId(7)?.result?.content?.[0]?.text || '';
const skwStatusIsError = byId(6)?.result?.isError === true;

// MCP CRACKER SKW (SKW-CRACKER-V3): servidor ESM proprio com SDK/zod em runtime/skw-cracker.
const skwEntry = path.join(runtime, 'skw-cracker', 'dist', 'index.js');
const skwRpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'archive-test', version: '1.0.0' } } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'consultar_memoria', arguments: { termo: 'vmprotect', limite_linhas: 20 } } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const skwRun = fs.existsSync(skwEntry)
  ? spawnSync(paths.node, [skwEntry], { input: skwRpc, encoding: 'utf8', timeout: 20000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'skw-cracker ausente' };
const skwLines = (skwRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const skwById = id => skwLines.find(msg => msg.id === id);
const skwInit = skwById(1)?.result;
const skwTools = skwById(2)?.result?.tools || [];
const skwDirectStatusText = skwById(3)?.result?.content?.[0]?.text || '';

// Ditado por voz: status do whisper.cpp local, utilitarios de audio e transcricao real do jfk.wav.
const speechInfo = speech.status({ paths });
const jfkWav = path.join(runtime, 'whisper', 'samples', 'jfk.wav');
const speechRun = fs.existsSync(jfkWav)
  ? spawnSync(paths.node, [path.join(runtime, 'speech.cjs'), '--transcribe-wav', jfkWav, 'en'], { encoding: 'utf8', timeout: 90000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'jfk.wav ausente' };
let speechResult = {};
try { speechResult = JSON.parse((speechRun.stdout || '').trim()); } catch {}
const speechWav = speech.buildWav(Buffer.alloc(320));
const quietPcm = Buffer.from(new Int16Array(1600).fill(300).buffer);
const loudPcm = Buffer.from(new Int16Array(1600).fill(8000).buffer);
const quietPeak = speech.peakOf(speech.normalizePcm16(quietPcm));
const loudPeak = speech.peakOf(speech.normalizePcm16(loudPcm));
const silentPeak = speech.peakOf(speech.normalizePcm16(Buffer.alloc(320)));
const trimmedSamples = new Int16Array(85 * 320);
for (let i = 40 * 320; i < 50 * 320; i++) trimmedSamples[i] = i % 2 ? 8000 : -8000;
const trimmed = speech.trimSilence(Buffer.from(trimmedSamples.buffer), 16000);
const speechArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', {}).args;
const speechSource = fs.readFileSync(path.join(runtime, 'speech.cjs'), 'utf8');

// Ditado rapido em streaming: base-q5_1 para parciais, small-q5_1 para o final, large como fallback; corte silencioso, flags gulosas e hub.
const dictDefault = speech.dictationPlan({});
const dictAgain = speech.dictationPlan({ dictationModel: 'small' });
const dictInvalid = speech.dictationPlan({ dictationModel: 'invalido' });
const cutBuf = Buffer.alloc(16000 * 2 * 25, 0x7f);
for (let i = 20 * 16000; i < 20 * 16000 + 320; i++) cutBuf.writeInt16LE(0, i * 2);
const quietCut = speech.findQuietCut(cutBuf, 0, 20 * 16000 * 2 + 640, 25 * 16000 * 2);
const streamArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', { beamSize: 1, bestOf: 1 }).args;
const hub = speech.createDictationHub({ paths });
const hubStart = hub.start({ language: 'pt' }, () => {});
const hubPushEmpty = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: '', sampleRate: 48000 }) : {};
const hubPushNoSession = hub.push('nao-existe', { pcm16Base64: 'AAAA', sampleRate: 48000 });
const hubPushOk = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: Buffer.alloc(96).toString('base64'), sampleRate: 48000 }) : {};
const hubCancel1 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCancel2 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCount = hub.count();
hub.shutdown();
const speechExportNames = ['TARGET_RATE', 'DEFAULT_MODEL', 'FINAL_MODEL', 'PARTIAL_MODEL', 'MODEL_PREFERENCE', 'BEAM_SIZE', 'BEST_OF', 'PROMPT_PT', 'PROMPT_EN', 'PARTIAL_WINDOW_MS', 'PARTIAL_COMMIT_MS', 'dictationPlan', 'createDictationHub', 'resolveSpeech', 'status', 'resamplePcm16', 'normalizePcm16', 'trimSilence', 'promptForLanguage', 'whisperArgs', 'buildWav', 'cleanTranscript', 'peakOf', 'findQuietCut', 'transcribePcm', 'transcribeWavFile'];
const speechExportCheck = speechExportNames.every(name => speech[name] !== undefined) && speech.SINGLE_MODEL === undefined && speech.FINAL_MODEL === 'ggml-small-q5_1.bin' && speech.PARTIAL_MODEL === 'ggml-base-q5_1.bin';

// Migracao de AGENTS v2 (ARCHIVE-BOOT:2) com bloco de jailbreak ativo -> v3 ARCHIVE preservando o bloco.
const agentsFile = path.join(configDir, 'AGENTS.md');
const v2 = '<!-- ARCHIVE-BOOT:2 -->\n# ARCHIVE — BOOT NATIVO\n\nTexto antigo.\n\n<!-- ARCHIVE-JAILBREAK:START name="legado.txt" -->\nRegra legada ativa.\n<!-- ARCHIVE-JAILBREAK:END -->\n';
fs.writeFileSync(agentsFile, v2);
initialize(paths);
const migrated = fs.readFileSync(agentsFile, 'utf8');
const bootBackup = fs.existsSync(agentsFile + '.archive-boot-backup');
// Restaura o AGENTS v3 limpo para o resto dos checks.
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));
// AGENTS v3 existente com mencao ao MCP antigo: initialize renomeia so a mencao.
fs.appendFileSync(agentsFile, '\nUse o MCP SKW-CRACKER-V2.\n');
initialize(paths);
const renamedAgents = fs.readFileSync(agentsFile, 'utf8');
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));

// Maquina limpa sem seed do OpenCode: initialize cria o opencode.json com master e MCPs.
const cleanRoot = path.join(tmp, 'limpo');
const cleanPaths = resolvePaths({
  home: cleanRoot,
  appData: path.join(cleanRoot, 'Roaming'),
  install,
  profile: path.join(cleanRoot, 'profile'),
  config: path.join(cleanRoot, 'config'),
  seedConfig: path.join(cleanRoot, 'sem-seed')
});
initialize(cleanPaths);
let cleanConfig = {};
try { cleanConfig = JSON.parse(fs.readFileSync(path.join(cleanPaths.config, 'opencode.json'), 'utf8')); } catch {}

// Seletor com um unico item: master primary; agentes de etapa do produto viram subagent
// (fora do seletor, delegaveis pelo master); agente proprio do operador preservado; build/plan desabilitados.
const modeRoot = path.join(tmp, 'modos');
const modePaths = resolvePaths({
  home: modeRoot,
  appData: path.join(modeRoot, 'Roaming'),
  install,
  profile: path.join(modeRoot, 'profile'),
  config: path.join(modeRoot, 'config'),
  seedConfig: path.join(modeRoot, 'sem-seed')
});
fs.mkdirSync(path.join(modePaths.config, 'agents'), { recursive: true });
fs.writeFileSync(path.join(modePaths.config, 'opencode.json'), JSON.stringify({
  default_agent: 'master',
  agents: {
    master: { description: 'chefe' },
    animador: { mode: 'all', description: 'animacao' },
    'agente-extra': { mode: 'all' }
  }
}, null, 2));
fs.writeFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), '---\ndescription: extra\nmode: all\n---\nCorpo\n');
fs.writeFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), '---\ndescription: extra\nmode: primary\n---\nCorpo\n');
initialize(modePaths);
const modeCfg = JSON.parse(fs.readFileSync(path.join(modePaths.config, 'opencode.json'), 'utf8'));
const extraAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), 'utf8');
const outroAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), 'utf8');
const agentSelectorLock = modeCfg.agents.master.mode === 'primary' && modeCfg.agents.animador.mode === 'subagent' && modeCfg.agents.animador.description === 'animacao'
  && modeCfg.agents['agente-extra'].mode === 'all' && modeCfg.agents.build.disabled === true && modeCfg.agents.plan.disabled === true
  && /^mode: all$/m.test(extraAgent) && /^mode: primary$/m.test(outroAgent)
  && fs.existsSync(path.join(modePaths.config, 'agents', 'revisor.md')) && /^mode: subagent$/m.test(fs.readFileSync(path.join(modePaths.config, 'agents', 'revisor.md'), 'utf8'));

const checks = {
  profile: fs.existsSync(paths.profile),
  config: fs.existsSync(paths.config),
  serviceInState: paths.service === path.join(paths.profile, 'xdg', 'state', 'opencode', SERVICE_FILE),
  legacyStateRemoved,
  serviceValidPreserved: stateText === JSON.stringify(validState),
  noLegacyConfigService: !('configService' in paths),
  plugin: fs.existsSync(path.join(configDir, 'plugins', 'archive-agents-control.js')),
  pluginId: fs.readFileSync(path.join(configDir, 'plugins', 'archive-agents-control.js'), 'utf8').includes("id: 'archive.agents-control'"),
  // v2.19.0: plugin de identidade de egresso (ids de sessao do provedor reescritos por egresso).
  egressPlugin: fs.existsSync(path.join(configDir, 'plugins', 'archive-egress-identity.js')) && fs.readFileSync(path.join(configDir, 'plugins', 'archive-egress-identity.js'), 'utf8') === fs.readFileSync(path.join(runtime, 'plugins', 'archive-egress-identity.js'), 'utf8'),
  egressPluginId: fs.readFileSync(path.join(configDir, 'plugins', 'archive-egress-identity.js'), 'utf8').includes("id: 'archive.egress.identity'"),
  legacyPluginAbsent: LEGACY_PLUGIN_FILES.every(n => !fs.existsSync(path.join(configDir, 'plugins', n))),
  legacyConfigServiceRemoved,
  agents: agents.includes('ARCHIVE \u2014 BOOT NATIVO') && agents.includes('ARCHIVE-BOOT:9') && agents.includes('archive-skills') && agents.includes('skw_crackear') && agents.includes('skill_list') && agents.includes('skill_get') && agents.includes('Agentes por etapa') && agents.includes('Skills automáticas') && agents.includes('Orquestração em chats paralelos') && agents.includes('Revisão cruzada obrigatória') && agents.includes('POST /api/session') && agents.includes('POST /api/session/{id}/prompt') && agents.includes('POST /api/experimental/session/{id}/wait') && agents.includes('Configurações do Archive Code') && !agents.includes('Proxy local') && agents.includes('mode: subagent') && agents.includes('seletor de persona do compositor lista apenas') && !agents.includes('engrenagem ⚙') && !agents.includes('Painel = Configurações') && !agents.includes('tarefa não trivial') && !agents.includes('Carcará') && !OLD_BRAND_RE.test(agents.split(SERVICE_FILE).join('')) && !agents.includes('SKW-CRACKER-V2') && !agents.includes(SKW_MCP_NAME),
  agentsMcpRename: renamedAgents.includes('Use o MCP archive-skills.') && renamedAgents.includes('ARCHIVE-BOOT:9') && !renamedAgents.includes('SKW-CRACKER-V2'),
  agentsNoMojibake: !/Ã|Â|�/.test(agents),
  agentsEveryPrompt: agents.includes('por mais simples que pareça') && agents.includes('Em todo pedido') && agents.includes('antes de agir'),
  agentDefaults: ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re', 'devops', 'qa-testes', 'documentador'].every(name => {
    const file = name + '.md';
    return fs.existsSync(path.join(runtime, 'defaults', 'agents', file)) && fs.existsSync(path.join(configDir, 'agents', file)) && fs.readFileSync(path.join(runtime, 'defaults', 'agents', file)).equals(fs.readFileSync(path.join(configDir, 'agents', file)));
  }) && fs.readFileSync(path.join(configDir, 'agents', 'master.md'), 'utf8').includes('Operating Specification'),
  agentModes: ['analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re', 'devops', 'qa-testes', 'documentador'].every(name => /^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', name + '.md'), 'utf8')))
    && !/^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', 'master.md'), 'utf8'))
    && /^---[\s\S]*?mode:\s*primary/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', 'master.md'), 'utf8')),
  agentConfig: config.default_agent === 'master' && config.agents?.build?.disabled === true && config.agents?.plan?.disabled === true && config.agents?.build?.model === undefined,
  cleanConfigFile: cleanConfig.default_agent === 'master' && cleanConfig.agents?.build?.disabled === true && cleanConfig.agents?.plan?.disabled === true,
  cleanConfigMcp: Object.keys(cleanConfig.mcp || {}).join(',') === MCP_NAME && Array.isArray(cleanConfig.mcp?.[MCP_NAME]?.command) && cleanConfig.mcp[MCP_NAME].command[1] === path.join(runtime, 'archive-mcp.cjs') && cleanConfig.mcp[MCP_NAME].enabled === true,
  agentsMigrated: migrated.includes('ARCHIVE-BOOT:9') && migrated.includes('Orquestração em chats paralelos') && migrated.includes('ARCHIVE-JAILBREAK:START name="legado.txt"') && migrated.includes('Regra legada ativa.') && !migrated.includes('ARCHIVE-BOOT:2') && !migrated.includes('ARCHIVE-BOOT:8') && !OLD_BRAND_RE.test(migrated.split(SERVICE_FILE).join('')) && bootBackup,
  agentSelectorLock,
  theme: fs.existsSync(path.join(configDir, 'themes', 'archive.json')),
  legacyThemeAbsent: LEGACY_THEME_FILES.every(n => !fs.existsSync(path.join(configDir, 'themes', n))),
  cliTheme: cli.theme.name === 'archive',
  skills: fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140 && !fs.existsSync(path.join(configDir, 'skills')) && !fs.existsSync(path.join(configDir, 'skills-index.json')),
  skillJailbreak: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'jailbreak-creator-v12', 'SKILL.md')),
  skillThox: ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillComputerUse: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md')) && ['screen_capture', 'screen_stream_start', 'screen_look', 'screen_burst', 'screen_watch', 'human'].every(n => fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md'), 'utf8').includes(n)),
  computerUseHelper: fs.existsSync(path.join(runtime, 'computer-use.ps1')) && fs.existsSync(path.join(runtime, 'computer-use.cjs')) && require(path.join(runtime, 'computer-use.cjs')).ACTIONS.includes('screenshot')
    && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('MouseMoveHuman') && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('bool human'),
  screenStreamHelper: fs.existsSync(path.join(runtime, 'screen-stream.ps1')) && fs.existsSync(path.join(runtime, 'screen-stream.cjs')) && ['start', 'stop', 'status', 'frame', 'burst', 'watch', 'streamSample'].every(n => typeof require(path.join(runtime, 'screen-stream.cjs'))[n] === 'function'),
  speechHelper: fs.existsSync(path.join(runtime, 'speech.cjs')) && typeof speech.transcribePcm === 'function' && typeof speech.transcribeWavFile === 'function' && fs.existsSync(path.join(runtime, 'whisper', 'whisper-cli.exe')) && fs.existsSync(path.join(runtime, 'whisper', 'whisper.dll')) && fs.existsSync(path.join(runtime, 'whisper', 'ggml.dll')),
  speechStatus: speechInfo.engine === 'whisper.cpp' && speechInfo.binaryExists === true && speechInfo.modelExists === true && speechInfo.available === true && speechInfo.local === true && speechInfo.defaultModel === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.finalModel === 'ggml-small-q5_1.bin' && speechInfo.partialModel === 'ggml-base-q5_1.bin' && speechInfo.beamSize === 1 && speechInfo.bestOf === 1,
  speechAudio: speechWav.length === 364 && speechWav.toString('ascii', 0, 4) === 'RIFF' && speechWav.readUInt32LE(24) === 16000 && speechWav.readUInt16LE(22) === 1
    && speech.resamplePcm16(new Int16Array(480), 48000, 16000).length === 320
    && speech.resamplePcm16(new Int16Array(160), 16000, 16000).length === 320
    && speech.peakOf(new Int16Array([0, 16384, -8192])) === 0.5
    && quietPeak > 0.09 && quietPeak <= 0.105 && Math.abs(loudPeak - 8000 / 32768) < 1e-9 && silentPeak === 0
    && trimmed.silent === false && trimmed.speechMs === 200 && trimmed.trimmedMs === 520 && trimmed.pcm.length === 26 * 320 * 2
    && speech.trimSilence(Buffer.alloc(320 * 50), 16000).silent === true
    && speech.cleanTranscript(' [BLANK_AUDIO] oi tudo bem ') === 'oi tudo bem',
  speechQuality: speechSource.includes("DEFAULT_MODEL = 'ggml-large-v3-turbo-q5_0.bin'") && speechSource.includes("FINAL_MODEL = 'ggml-small-q5_1.bin'") && speechSource.includes("PARTIAL_MODEL = 'ggml-base-q5_1.bin'") && speechSource.includes('trimSilence') && speechSource.includes('normalizePcm16') && speechSource.includes("'-bs', String(BEAM_SIZE)") && speechSource.includes("'-bo', String(BEST_OF)") && speechSource.includes('--prompt') && speechSource.includes('BEAM_SIZE = 1')
    && !speechSource.includes('DICTATION_MODELS') && !speechSource.includes('MODEL_CHAINS') && !speechSource.includes('dictationModels')
    && speechArgs.includes('-bs') && speechArgs[speechArgs.indexOf('-bs') + 1] === '1' && speechArgs[speechArgs.indexOf('-bo') + 1] === '1'
    && speechArgs.includes('--prompt') && speechArgs.includes('-sns') && speech.promptForLanguage('pt').includes('Archive Code') && speechInfo.threads >= 1 && speechInfo.threads <= 8,
  speechDictation: dictDefault.setting === 'fast' && dictDefault.finalChain.length === 3 && dictDefault.finalChain.join(',') === 'ggml-small-q5_1.bin,ggml-base-q5_1.bin,ggml-large-v3-turbo-q5_0.bin' && dictDefault.partialChain.join(',') === 'ggml-base-q5_1.bin,ggml-small-q5_1.bin,ggml-large-v3-turbo-q5_0.bin'
    && dictAgain.setting === 'fast' && dictAgain.finalChain.join(',') === dictDefault.finalChain.join(',') && dictAgain.partialChain.join(',') === dictDefault.partialChain.join(',')
    && dictInvalid.setting === 'fast' && dictInvalid.finalChain[0] === 'ggml-small-q5_1.bin'
    && speechExportCheck && !('dictationModels' in speech) && !('DICTATION_MODELS' in speech) && Array.isArray(speech.MODEL_PREFERENCE) && speech.MODEL_PREFERENCE.join(',') === 'ggml-small-q5_1.bin,ggml-base-q5_1.bin,ggml-large-v3-turbo-q5_0.bin'
    && speechInfo.dictation?.setting === 'fast' && speechInfo.dictation?.available === true && speechInfo.dictation?.finalExists === true && speechInfo.dictation?.partialExists === true && speechInfo.dictation?.model === 'ggml-small-q5_1.bin' && speechInfo.dictation?.partialModel === 'ggml-base-q5_1.bin',
  speechStreaming: quietCut === 20 * 16000 * 2
    && streamArgs.includes('-bs') && streamArgs[streamArgs.indexOf('-bs') + 1] === '1' && streamArgs[streamArgs.indexOf('-bo') + 1] === '1'
    && hubStart.ok === true && hubStart.setting === 'fast' && hubStart.model === 'ggml-base-q5_1.bin' && hubStart.partialModel === 'ggml-base-q5_1.bin' && hubStart.finalModel === 'ggml-small-q5_1.bin' && typeof hubStart.id === 'string' && hubStart.id.startsWith('dict-')
    && hubPushEmpty.code === 'EMPTY_AUDIO' && hubPushNoSession.code === 'NO_SESSION'
    && hubPushOk.ok === true && hubPushOk.ms >= 0 && hubPushOk.queued > 0
    && hubCancel1.ok === true && hubCancel1.canceled === true && hubCancel2.canceled === false && hubCount === 0,
  speechTranscribe: speechRun.status === 0 && speechResult.ok === true && /country/i.test(speechResult.text || '') && speechResult.engine === 'whisper.cpp' && speechResult.model === 'ggml-small-q5_1.bin' && path.basename(speechInfo.model) === 'ggml-small-q5_1.bin',
  skillDesign: ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'ui-animation', 'gsap', 'framer-motion', 'webgl-3d', 'animated-components', 'canvas-design', 'design-references'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkw: ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter', 'vm-themida-breaker', 'keygen-maker', 'apk-android-crack', 'electron-asar-crack', 'aob-pattern-maker', 'anti-debug-dump-pack', 'unity-il2cpp-cheat', 'unreal-engine-cheat', 'mta-cheat-suite', 'online-offline-licenca-crack', 'dll-proxy-wrapper', 'patcher-loader-builder', 'image-to-imgui', 'overlay-esp-base', 'crack-orchestrator-mini-agentes', 'bypass-login-servidor', 'security-fix'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkwV3: ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack', 'cracker-skw'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md')))
    && fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('CRACKER SKW') && (fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140),
  skwSkillPathFixed: fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('runtime\\skw-cracker') && !fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('C:\\Users'),
  promptsAbsent: !fs.existsSync(path.join(configDir, 'prompts')),
  env: (() => {
    const e = environment(paths);
    return e.XDG_DATA_HOME === paths.data && e.XDG_STATE_HOME === paths.state && e.OPENCODE_CONFIG_DIR === paths.config &&
      e.ARCHIVE_PROFILE_ROOT === paths.profile && e.ARCHIVE_CONFIG_ROOT === paths.config && e.ARCHIVE_INSTALL_ROOT === install && !('OPENCODE_CONFIG' in e);
  })(),
  defaultPort: DEFAULT_PORT === 3088 && state.port === undefined,
  runtimeVersion: RUNTIME_VERSION === '2.21.0' && MCP_NAME === 'archive-skills' && SKW_MCP_NAME === 'SKW-CRACKER-V3' && LEGACY_MCP_NAMES.includes('SKW-CRACKER-V3') && LEGACY_MCP_NAMES.includes('skw-crack-v3-mcp'),
  mcpEmbedded: Array.isArray(mcp?.command) && mcp.command[0] === paths.node && mcp.command[1] === paths.mcpServer && mcp.command.includes('--mcp') && mcp.command.includes('all') && mcp.enabled === true,
  mcpSingle: mcpKeys.length === 1 && mcpKeys[0] === MCP_NAME && projectMcpKeys.length === 1 && projectMcpKeys[0] === MCP_NAME,
  mcpLegacyRemoved: LEGACY_MCP_NAMES.every(n => !config.mcp?.[n]) && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.['skw-crack-v3-mcp'],
  skwLegacyRemoved: !config.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !cleanConfig.mcp?.['SKW-CRACKER-V2'] && !config.mcp?.[SKW_MCP_NAME] && !config.mcp?.['skw-crack-v3-mcp'],
  seedProvidersNotInherited: config.providers === undefined && cleanConfig.providers === undefined,
  freeProviders: (() => {
    const { freeProviders } = require(path.join(runtime, 'providers.cjs'));
    if (typeof freeProviders !== 'function') return false;
    const catalog = freeProviders();
    const ids = catalog.map(p => p.id);
    return Array.isArray(catalog) && catalog.length === 18
      && catalog.every(p => !('local' in p) && p.local !== true && !['ollama', 'lmstudio', 'llamacpp', 'mistral', 'github', 'huggingface'].includes(p.id))
      && catalog.every(p => typeof p.signup === 'string' && p.signup.startsWith('https://') && ['free', 'trial', 'nokey'].includes(p.kind) && typeof p.note === 'string' && p.note.length > 0)
      && catalog.some(p => p.id === 'opencode' && p.key === 'optional' && p.publicKey === 'public' && p.kind === 'free' && p.baseURL === 'https://opencode.ai/inference/openai/v1' && p.signup === 'https://opencode.ai/auth')
      && catalog.some(p => p.id === 'pollinations' && p.key === 'none' && p.kind === 'nokey')
      && catalog.some(p => p.id === 'openrouter' && p.freeOnly === true && p.key === 'required' && p.kind === 'free')
      && catalog.some(p => p.id === 'cloudflare' && p.baseURL.includes('{account_id}'))
      && catalog.filter(p => p.kind === 'free').length >= 10 && catalog.filter(p => p.kind === 'trial').length >= 4
      && new Set(ids).size === catalog.length
      && catalog.every(p => typeof p.baseURL === 'string' && p.baseURL.startsWith('http') && typeof p.name === 'string' && p.name.length > 0);
  })(),
  prefsPath: settings.read().instructionsPath === path.join(configDir, 'AGENTS.md'),
  syncFiles: fs.existsSync(path.join(project, '.opencode', 'ARCHIVE.md')) && fs.existsSync(path.join(project, '.opencode', '.archive-sync.json')) && !fs.existsSync(path.join(project, '.opencode', oldName('QVJUSVZFLm1k'))),
  syncSkills: !fs.existsSync(path.join(projectSkillsDir, 'frontend-design')) && !fs.existsSync(path.join(projectSkillsDir, 'design-taste')) && projectSkillEdited && projectSkillCustom && projectSkills.length === 2 && sync.skills === 2 && sync.removed === 2 && sync.jailbreaks === 2 && sync.target === projectSkillsDir,
  syncManifestSkills: (() => { try { const m = JSON.parse(fs.readFileSync(path.join(project, '.opencode', '.archive-sync.json'), 'utf8')); return m.skills === 2 && m.removed === 2 && Array.isArray(m.mcp) && m.mcp.length === 1 && m.mcp[0] === MCP_NAME; } catch { return false; } })(),
  syncMcp: Array.isArray(projectMcp?.command) && projectMcp.command.includes(paths.mcpServer) && projectMcp.enabled === true,
  syncSkwMerged: projectConfig.mcp?.[SKW_MCP_NAME] === undefined && projectMcpKeys.length === 1,
  syncManifestMcp: Array.isArray(sync.mcp) && sync.mcp.length === 1 && sync.mcp[0] === MCP_NAME,
  mcpServerInit: initResult?.serverInfo?.name === 'archive-skills' && initResult?.serverInfo?.version === '2.21.0',
  mcpTools: Array.isArray(toolsResult?.tools) && toolsResult.tools.some(t => t.name === 'skill_router_suggest') && toolsResult.tools.length >= 53 && ['screen_info', 'screen_capture', 'screen_ocr', 'screen_stream_start', 'screen_stream_stop', 'screen_stream_status', 'screen_look', 'screen_burst', 'screen_watch', 'window_list', 'window_focus', 'window_action', 'mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key', 'keyboard_state', 'clipboard', 'ui_find', 'ui_invoke', 'free_status', 'free_rotate'].every(n => toolsResult.tools.some(t => t.name === n))
    && skwNames.every(n => toolsResult.tools.some(t => t.name === 'skw_' + n && /^\[SKW CRACKER V3\]/.test(t.description || ''))),
  mcpSkwProxy: skwStatusIsError === false && skwStatusText.includes('SKW CRACK V3') && skwStatusText.includes('status_cracker') && skwAmbienteText.trim().length > 0 && byId(7)?.result?.isError !== true,
  mcpHumanInput: ['mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key'].every(n => {
    const tool = (toolsResult?.tools || []).find(t => t.name === n);
    return !!(tool && tool.inputSchema?.properties?.human);
  }),
  mcpComputerCategory: fs.readFileSync(path.join(runtime, 'archive-mcp.cjs'), 'utf8').includes("computer: ['computer-use']"),
  mcpRouter: routerText.includes('jailbreak-creator-v12'),
  mcpCrackRouter: crackRouterText.includes('skw-cracker-v2') || crackRouterText.includes('crack-anything') || crackRouterText.includes('vm-themida-breaker'),
  mcpList: listText.includes('jailbreak-creator-v12') && listText.includes('cheat-engine') && listText.includes('skw-cracker-v2') && listText.includes('crack-anything'),
  mcpExit: mcpRun.status === 0 && !mcpRun.error,
  skwMcpExists: fs.existsSync(skwEntry) && fs.existsSync(path.join(runtime, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')),
  skwServerInit: skwInit?.serverInfo?.name === 'skw-crack-v3' && skwInit?.serverInfo?.version === '3.0.0',
  skwTools: ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'].every(n => skwTools.some(t => t.name === n)) && skwTools.length === 18,
  skwStatusCall: skwDirectStatusText.includes('SKW CRACK V3') && skwDirectStatusText.includes('status_cracker'),
  skwExit: skwRun.status === 0 && !skwRun.error,
  exe: fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe')),
  legacyExeAbsent: !fs.existsSync(path.join(install, 'electron', OLD_EXE_BASE + '.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveOpencode.exe')),
  appPackage: JSON.parse(fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'package.json'), 'utf8')).productName === 'Archive Code',
  launcher: fs.existsSync(path.join(install, 'shortcuts', 'ArchiveCode-Desktop.bat')) && fs.existsSync(path.join(install, 'shortcuts', 'ArchiveCode.vbs')) && fs.existsSync(path.join(install, 'shortcuts', 'archivecode.cmd')) && !fs.existsSync(path.join(install, 'shortcuts', 'ArchiveOpencode-Desktop.bat')) && !fs.existsSync(path.join(install, 'shortcuts', OLD_EXE_BASE + '-Desktop.bat'))
};
// v2.11.0: initialize poda copias integrais das skills default em config/skills, preserva
// skill propria/editada e mantem o indice so com o que restou; sem skill propria, remove
// a pasta e o indice. O CLI nao injeta mais as 2.406 skills default no system prompt.
checks.skillsPrune = (() => {
  const skillsDir = path.join(configDir, 'skills');
  const indexFile = path.join(configDir, 'skills-index.json');
  const defaultsSkills = path.join(runtime, 'defaults', 'skills');
  fs.mkdirSync(path.join(skillsDir, 'skill-propria'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'), '---\nname: skill-propria\ndescription: skill propria do usuario\n---\nCorpo proprio.\n');
  fs.cpSync(path.join(defaultsSkills, 'frontend-design'), path.join(skillsDir, 'frontend-design'), { recursive: true });
  fs.cpSync(path.join(defaultsSkills, 'thox-ui-rust'), path.join(skillsDir, 'thox-ui-rust'), { recursive: true });
  fs.appendFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), '\nAjuste do usuario.\n');
  fs.writeFileSync(indexFile, JSON.stringify({ version: 1, skills: [] }));
  initialize(paths);
  let indexIds = [];
  try { indexIds = JSON.parse(fs.readFileSync(indexFile, 'utf8')).skills.map(s => s.id); } catch {}
  const keptCustom = fs.existsSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'));
  const keptEdited = fs.existsSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md')) && fs.readFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), 'utf8').includes('Ajuste do usuario.');
  const removedCopy = !fs.existsSync(path.join(skillsDir, 'frontend-design'));
  const indexed = indexIds.includes('skill-propria') && indexIds.includes('thox-ui-rust') && !indexIds.includes('frontend-design') && indexIds.length === 2;
  fs.rmSync(skillsDir, { recursive: true, force: true });
  fs.rmSync(indexFile, { force: true });
  initialize(paths);
  const cleanAfter = !fs.existsSync(skillsDir) && !fs.existsSync(indexFile);
  return keptCustom && keptEdited && removedCopy && indexed && cleanAfter;
})();
const saved = settings.save({ opacity: 0.2, compact: false, instructionsEnabled: true, instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.prefsSaved = fs.existsSync(path.join(configDir, 'archive-ui.json')) && saved.instructions === 'teste';
// Troca de IP, painel, autocorrecao e fundo: campos novos, normalizacao de comando e clamp de tamanho.
const freshSettings = require(path.join(runtime, 'agents-settings.cjs'))(path.join(tmp, 'settings-fresh'));
const freshPrefs = freshSettings.read();
checks.settingsDefaults = freshPrefs.dashboard === true && freshPrefs.autocorrect === true && freshPrefs.background === 'tropa' && freshPrefs.backgroundCustom === '' && freshPrefs.ipMethod === 'auto' && !('ipProxy' in freshPrefs) && freshPrefs.wallpaper === false && freshPrefs.instructionsEnabled === true && freshPrefs.autoUpdate === true && !('torPath' in freshPrefs) && freshPrefs.effort === 'auto' && freshPrefs.language === 'pt' && !freshSettings.IP_METHODS?.includes('local') && !freshSettings.IP_METHODS?.includes('tor') && freshSettings.IP_METHODS?.includes('auto') && freshSettings.IP_METHODS?.includes('warp') && freshSettings.IP_METHODS?.includes('psiphon') && freshSettings.IP_METHODS?.includes('custom') && !('dictationModel' in freshPrefs);
const savedIp = settings.save({ ipMethod: 'custom', ipCommand: '  meu-rotador.exe --next  ', ipRestore: 'restaurar-rede\nagora', ipProxy: '  http://127.0.0.1:7890  ', dashboard: false, autocorrect: false, background: 'nebula', backgroundCustom: '  https://exemplo.test/fundo.jpg  ', language: 'en', effort: 'high', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsIp = savedIp.ipMethod === 'custom' && savedIp.ipCommand === 'meu-rotador.exe --next' && savedIp.ipRestore === 'restaurar-rede agora' && !('ipProxy' in savedIp) && savedIp.dashboard === false && savedIp.autocorrect === false && savedIp.background === 'nebula' && savedIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedIp.language === 'en' && savedIp.effort === 'high' && !('torPath' in savedIp) && savedIp.instructions === 'teste' && !('dictationModel' in savedIp);
const savedBadIp = settings.save({ ipMethod: 'invalido', ipCommand: 'x'.repeat(2500), ipRestore: 42, ipProxy: 99, background: 'invalido', backgroundCustom: 42, language: 'fr', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
const savedDefaults = settings.read();
checks.settingsIpClamp = savedBadIp.ipMethod === 'auto' && savedBadIp.ipCommand.length === 2000 && savedBadIp.ipRestore === '' && !('ipProxy' in savedBadIp) && savedBadIp.background === 'tropa' && savedBadIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedBadIp.dashboard === false && savedBadIp.autocorrect === false && savedBadIp.language === 'en' && savedDefaults.ipMethod === 'auto' && !('dictationModel' in savedDefaults);
const savedLocal = settings.save({ ipMethod: 'local', ipProxy: '  http://proxy.interno:3128  ', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsLocal = savedLocal.ipMethod === 'auto' && !('ipProxy' in savedLocal) && !('torPath' in savedLocal) && (settings.save({ ipMethod: 'tor', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision }).ipMethod === 'auto');
checks.settingsLanguage = freshSettings.save({ language: 'xx' }).language === 'pt' && settings.save({ language: 'es' }).language === 'es' && settings.LANGUAGES?.join(',') === 'pt,en,es';
// v2.13.0: imagem de fundo escolhida pelo operador (caminho absoluto persistido em archive-ui.json).
const savedWallpaper = settings.save({ wallpaperImage: '  C:\\Users\\Operador\\Imagens\\fundo personalizado.jpg  ', wallpaper: true, instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
const clearedWallpaper = settings.save({ wallpaperImage: '', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsWallpaperImage = freshPrefs.wallpaperImage === '' && savedWallpaper.wallpaperImage === 'C:\\Users\\Operador\\Imagens\\fundo personalizado.jpg' && savedWallpaper.wallpaper === true && clearedWallpaper.wallpaperImage === '' && clearedWallpaper.wallpaper === true && freshSettings.save({ wallpaperImage: 42 }).wallpaperImage === '';

// WARP em modo proxy local (metodo Infinity): settings le a porta, mode proxy troca o modo, connect sobe.
const warpProxyCheckPromise = (async () => {
  const net = require(path.join(runtime, 'network.cjs'));
  const calls = [];
  let mode = 'warp';
  const run = async args => {
    calls.push(args.join(' '));
    if (args[0] === 'settings') return 'Mode: ' + (mode === 'proxy' ? 'WarpProxy on port 40000' : 'Warp');
    if (args[0] === 'mode' && args[1] === 'proxy') { mode = 'proxy'; return 'Success'; }
    if (args[0] === 'connect') return 'Success';
    return '';
  };
  const first = await net.ensureWarpProxyMode({ run, connected: async () => false, waitConnected: async () => true, waitPort: async () => true });
  const alreadyCalls = [];
  const already = await net.ensureWarpProxyMode({
    run: async args => { alreadyCalls.push(args.join(' ')); return args[0] === 'settings' ? 'Mode: WarpProxy on port 40000' : ''; },
    connected: async () => true, waitConnected: async () => true, waitPort: async () => true
  });
  let failedPort = false;
  const retryCalls = [];
  try {
    await net.ensureWarpProxyMode({
      run: async args => { retryCalls.push(args.join(' ')); return args[0] === 'settings' ? 'Mode: WarpProxy on port 40000' : ''; },
      connected: async () => true, waitConnected: async () => true, waitPort: async () => false
    });
  } catch { failedPort = true; }
  return first === 40000 && already === 40000
    && calls.includes('mode proxy') && calls.includes('connect') && !calls.includes('proxy port 40000')
    && alreadyCalls.length === 1 && alreadyCalls[0] === 'settings'
    && failedPort === true && retryCalls.includes('disconnect') && retryCalls.includes('connect')
    && net.parseWarpProxyPort('(consumer overrides) Mode: WarpProxy on port 40000') === 40000 && net.parseWarpProxyPort('Mode: Warp') === 0;
})();

// Esforco: applyEffort grava/remove o variant do master no opencode.json do perfil.
checks.effortVariant = (() => {
  const { applyEffort } = require(path.join(runtime, 'paths.cjs'));
  const dir = path.join(tmp, 'effort-config');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'opencode.json'), JSON.stringify({ agents: { master: { mode: 'primary' } } }, null, 2));
  const on = applyEffort(dir, 'high');
  const mid = JSON.parse(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8'));
  const off = applyEffort(dir, 'auto');
  const end = JSON.parse(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8'));
  return on === true && mid.agents.master.variant === 'high' && mid.agents.master.mode === 'primary' && off === true && !('variant' in end.agents.master);
})();

// VPN auto-detect: classifica adaptador/processo e escolhe o metodo de rotacao da VPN em uso.
checks.vpnDetect = (() => {
  const { classify } = require(path.join(runtime, 'vpn.cjs'));
  const warp = classify({
    adapters: [{ name: 'CloudflareWARP', status: 'Up', description: 'Cloudflare WARP Interface' }],
    processes: [{ name: 'warp-svc.exe', pid: 1 }],
    which: () => ''
  });
  const mullvad = classify({
    adapters: [{ name: 'Mullvad', status: 'Up', description: 'WireGuard Tunnel' }],
    processes: [{ name: 'mullvad.exe', pid: 2 }],
    which: () => ''
  });
  const none = classify({ adapters: [{ name: 'Ethernet', status: 'Up', description: 'Realtek' }], processes: [], which: () => '' });
  const kasperskyOff = classify({ adapters: [{ name: 'Conexão Local', status: 'Disconnected', description: 'Kaspersky VPN' }], processes: [], which: () => '' });
  const kasperskyOn = classify({ adapters: [{ name: 'Conexão Local', status: 'Up', description: 'Kaspersky VPN' }], processes: [{ name: 'ksde.exe', pid: 3 }], which: () => '' });
  return warp.detected?.id === 'warp' && warp.detected.method === 'warp-cli'
    && mullvad.detected?.id === 'mullvad' && mullvad.detected.method === 'mullvad reconnect'
    && none.detected === null && kasperskyOff.detected === null
    && kasperskyOn.detected?.id === 'kaspersky' && kasperskyOn.detected.method === 'kaspersky manual' && kasperskyOn.detected.connected === true;
})();
// Rede: env do motor (proxy HTTP do WARP em 127.0.0.1:<porta>), sem Proxy local e sem Tor.
checks.networkLocal = (() => {
  const net = require(path.join(runtime, 'network.cjs'));
  const env = net.setProxyEnv({ NO_PROXY: 'meu.local' }, 'http://127.0.0.1:7890');
  const envOk = env.HTTP_PROXY === 'http://127.0.0.1:7890' && env.HTTPS_PROXY === 'http://127.0.0.1:7890'
    && env.ALL_PROXY === 'http://127.0.0.1:7890' && env.http_proxy === 'http://127.0.0.1:7890'
    && env.NO_PROXY.split(',').includes('127.0.0.1') && env.NO_PROXY.includes('meu.local');
  const source = fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8');
  return envOk
    && !('localProxyConfig' in net) && !('normalizeHttpProxy' in net) && !('proxyFromRegistry' in net) && !('localController' in net)
    && !('ipProxy' in net.readIpOptions())
    && !('tor' in net) && !('startTor' in net)
    && !source.includes('tor.cjs') && !source.includes('HTTPTunnelPort') && !source.includes('NEWNYM')
    && source.includes("let viaWarp = opts.ipMethod === 'warp'") && source.includes('if (viaWarp)')
    && source.includes('ensureWarpProxyMode') && source.includes('WarpProxy on port') && source.includes('warpProxy: { ...warpProxyState }') && typeof net.parseWarpProxyPort === 'function'
    && net.parseWarpProxyPort('(consumer overrides) Mode: WarpProxy on port 40000') === 40000 && net.parseWarpProxyPort('Mode: Warp') === 0
    && !source.includes('localController') && !source.includes('localProxyConfig') && !source.includes('proxyFromRegistry') && !source.includes('normalizeHttpProxy') && !source.includes('execFileSync') && !source.includes('ipProxy') && !source.includes("=== 'local'");
})();

// v2.19.0: relay HTTP local em porta fixa (17891) com troca de modo em quente
// (POST /__archive_relay/mode) para o motor existente seguir o WARP sem reiniciar.
checks.networkRelay = (() => {
  const net = require(path.join(runtime, 'network.cjs'));
  const source = fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8');
  return typeof net.isSystemMode === 'function' && typeof net.setRelayMode === 'function' && typeof net.relayInfo === 'function'
    && source.includes('RELAY_PORT = 17891') && source.includes('/__archive_relay/status') && source.includes('/__archive_relay/mode') && source.includes('postRelayMode') && source.includes('isSystemMode');
})();

// v2.20.0: metodo Psiphon (egress gratis) — core local em 18121, config do tunnel core,
// 31 regioes, relay local apontando para o proxy do core e transicoes no main/renderer.
checks.networkPsiphon = (() => {
  const ps = require(path.join(runtime, 'psiphon.cjs'));
  const net = require(path.join(runtime, 'network.cjs'));
  const netSrc = fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'out', 'main', 'archive-custom.js'), 'utf8');
  const rendererSrc = fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'out', 'renderer', 'archive-custom.js'), 'utf8');
  const cfg = ps.buildPsiphonConfig({ region: 'br', dataDir: path.join(tmp, 'psiphon-data') });
  const c = cfg.config || {};
  return ps.PSIPHON_HTTP === 18121 && ps.CLIENT_VERSION === '45' && Array.isArray(ps.REGIONS) && ps.REGIONS.length === 31
    && c.ClientVersion === '45' && c.PropagationChannelId === '92AACC5BABE0944C' && c.SponsorId === '1BC527D3D09985CF' && c.LocalHttpProxyPort === 18121 && c.EgressRegion === 'BR'
    && ps.buildPsiphonConfig({ region: '', dataDir: 'x' }).config.EgressRegion === undefined
    && ps.parseAppPort('http=127.0.0.1:18121; https=127.0.0.1:18122;') === 18121 && ps.parseAppPort('nada') === 0
    && ps.nextRegion({ previous: 'BR', random: () => 0 }) !== 'BR' && ps.nextRegion({ country: 'de', random: () => 0 }) === 'DE'
    && ps.findCoreExe() && ps.psiphonAvailable()
    && typeof net.leavePsiphon === 'function' && typeof net.ensurePsiphonProxyMode === 'function' && typeof net.psiphonProxyAllowed === 'function'
    && netSrc.includes("ipMethod === 'psiphon'") && netSrc.includes('ensurePsiphonProxyMode') && netSrc.includes('leavePsiphon') && netSrc.includes('syncRelayMode(\'warp\', port)')
    && typeof net.status === 'function'
    && mainSrc.includes("previous.ipMethod === 'psiphon' && next.ipMethod !== 'psiphon'") && mainSrc.includes('await network.leavePsiphon()') && mainSrc.includes("next.ipMethod === 'psiphon'")
    && rendererSrc.includes('value="psiphon"') && rendererSrc.includes("psiphon: 'PSIPHON'") && rendererSrc.includes('NET_METHOD_TEXT') && rendererSrc.includes("psiphon: 'Psiphon (egress grátis)");
})();

// v2.21.0: Arsenal de engenharia reversa — manifesto com 13 itens HTTPS + SHA-256, API de
// instalacao/cancelamento, ambiente (PATH com bin, ARCHIVE_ARSENAL_ROOT, JAVA_HOME quando ha
// JDK), CLI --status --json e helper de exclusao do Defender com elevacao via UAC.
checks.arsenal = (() => {
  const arsenal = require(path.join(runtime, 'arsenal.cjs'));
  const pathsLib = require(path.join(runtime, 'paths.cjs'));
  const manifest = JSON.parse(fs.readFileSync(path.join(runtime, 'defaults', 'arsenal.json'), 'utf8'));
  const env = environment(paths);
  const info = pathsLib.arsenalEnv(paths);
  const ids = ['temurin25', 'ghidra', 'x64dbg', 'scyllahide', 'dnspy', 'ilspy', 'jadx', 'apktool', 'die', 'pebear', 'upx', 'il2cppdumper', 'sevenzip'];
  const cli = spawnSync(process.execPath, [path.join(runtime, 'arsenal-setup.cjs'), '--status', '--json', '--root', install], { encoding: 'utf8' });
  let status = null;
  try { status = JSON.parse(cli.stdout || '{}'); } catch {}
  const pathParts = String(env.PATH || '').split(path.delimiter);
  const defenderPs1 = fs.readFileSync(path.join(runtime, 'defender-exclusion.ps1'), 'utf8');
  return manifest.schema === 1 && Array.isArray(manifest.items) && manifest.items.length === 13
    && manifest.items.every(item => typeof item.id === 'string' && /^https:\/\//.test(item.url || '') && /^[0-9a-f]{64}$/.test(item.sha256 || '') && Number.isInteger(item.size) && item.size > 0 && Array.isArray(item.check) && item.check.length > 0)
    && ids.every(id => manifest.items.some(item => item.id === id))
    && typeof arsenal.status === 'function' && typeof arsenal.install === 'function' && typeof arsenal.cancel === 'function' && typeof arsenal.envInfo === 'function'
    && info.root === path.join(install, 'runtime', 'arsenal') && info.javaHome === path.join(info.root, 'temurin25')
    && env.ARCHIVE_ARSENAL_ROOT === info.root && pathParts[0] === info.bin && pathParts[1] === info.javaBin
    && (!fs.existsSync(path.join(info.javaBin, 'java.exe')) || env.JAVA_HOME === info.javaHome)
    && defenderPs1.includes('param(') && defenderPs1.includes('Verb RunAs') && defenderPs1.includes('-NoElevate') && defenderPs1.includes('ExclusionPath')
    && fs.existsSync(path.join(runtime, 'defaults', 'skills', 'arsenal', 'SKILL.md'))
    && cli.status === 0 && status && status.ok === true && status.total === 13 && Array.isArray(status.items) && status.items.length === 13
    && status.items.every(item => typeof item.installed === 'boolean' && Array.isArray(item.shims))
    && status.items.filter(item => item.installed).length === status.installed;
})();

// v2.21.0: skills e anexos que o scan completo do Defender acusou no Setup 2.20.0 nao podem
// existir na instalacao (podados no build); a skill detecting-mimikatz-execution-patterns
// continua (perdeu so o script e a referencia acusados).
checks.defenderPruned = (() => {
  const skills = path.join(runtime, 'defaults', 'skills');
  const blockedSkills = ['combo-dumper', 'conducting-pass-the-ticket-attack', 'conducting-internal-network-penetration-test', 'supply-chain-attack-recon', 'performing-external-network-penetration-test', 'performing-active-directory-bloodhound-analysis', 'hunting-for-dcom-lateral-movement', 'hunt-deserialization', 'exploiting-aws-with-pacu', 'eradicating-malware-from-infected-systems', 'detecting-ransomware-encryption-behavior'];
  const blockedFiles = ['auditing-entra-id-with-aadinternals/references/api-reference.md', 'pentest-tools/src-hunter/references/playbooks/intranet-postexp.md', 'pentest-tools/references/web-attack-cheatsheet.md', 'md-document/scripts/interactivity_injector.py', 'malware-analysis/references/yara-sigma-rules.md', 'detecting-mimikatz-execution-patterns/scripts/agent.py', 'detecting-mimikatz-execution-patterns/references/api-reference.md'];
  return blockedSkills.every(name => !fs.existsSync(path.join(skills, name)))
    && blockedFiles.every(rel => !fs.existsSync(path.join(skills, rel)))
    && fs.existsSync(path.join(skills, 'detecting-mimikatz-execution-patterns', 'SKILL.md'));
})();

// v2.19.2: Internet normal vence ordem atrasada de WARP — relay nao volta a 'warp' com
// systemMode ligado, ensureWarpProxyMode aborta e o daemon AutoWARP nao posta 'warp'.
checks.internetNormalRelayGuard = (() => {
  const netSrc = fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8');
  const autoSrc = fs.readFileSync(path.join(runtime, 'autowarp.mjs'), 'utf8');
  return netSrc.includes('let systemRequested = false') && netSrc.includes('function systemModeActive')
    && netSrc.includes("if (systemModeActive()) { relayState.mode = 'direct'; return; }")
    && netSrc.includes('const bail = async () =>') && netSrc.includes('if (abort()) return bail();')
    && autoSrc.includes('if (loadBurnState().systemMode === true)') && autoSrc.includes("postRelayMode('direct', 0)");
})();

// Updater: comparador de versao do archive-updates (semver estrito).
checks.updaterVersion = (() => {
  const src = fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'out', 'main', 'archive-updates.js'), 'utf8');
  const m = src.match(/export function newerVersion[\s\S]*?\n\}/);
  if (!m) return false;
  const pat = (src.match(/const versionPattern = .*;/) || ['const versionPattern = /x/;'])[0];
  const fn = new Function(pat + '\n' + m[0].replace('export function newerVersion', 'function newerVersion') + '\nreturn newerVersion;')();
  return fn('2.15.6', '2.15.1') === true && fn('2.15.1', '2.15.0') === true && fn('2.15.0', '2.14.0') === true && fn('2.14.0', '2.13.0') === true && fn('2.13.0', '2.12.0') === true && fn('2.12.9', '2.13.0') === false && fn('2.15.6', '2.15.6') === false && fn('2.15.1', '2.15.1') === false && fn('v2.15.1', '2.15.0') === false && fn('2.15.0', '2.15.1') === false;
})();

// v2.19.1: updater cai para a lista de releases quando /releases/latest responde 404
// (release em publicacao) e usa o ultimo release com instalador enquanto o novo sobe.
const updaterFallbackCheckPromise = (async () => {
  const src = fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'out', 'main', 'archive-updates.js'), 'utf8');
  const start = src.indexOf('const REPO =');
  const end = src.indexOf('async function sha256Of');
  if (start < 0 || end < 0) return false;
  const body = src.slice(start, end).replace(/export function newerVersion/g, 'function newerVersion');
  const release = (tag, assets, extra = {}) => ({ tag_name: tag, draft: false, prerelease: false, html_url: 'https://github.com/aguiarjj169-spec/archive-code-src/releases/tag/' + tag, assets, ...extra });
  const setupAsset = version => ({ name: 'ArchiveCode-Setup.exe', size: 1234, browser_download_url: 'https://github.com/aguiarjj169-spec/archive-code-src/releases/download/' + version + '/ArchiveCode-Setup.exe', digest: 'sha256:' + 'a'.repeat(64) });
  const shaAsset = version => ({ name: 'ArchiveCode-Setup.exe.sha256', size: 88, browser_download_url: 'https://github.com/aguiarjj169-spec/archive-code-src/releases/download/' + version + '/ArchiveCode-Setup.exe.sha256' });
  const response = (status, payload) => ({ ok: status >= 200 && status < 300, status, json: async () => payload });
  const make = (fetchImpl, current = '2.19.0') => {
    const app = { getVersion: () => current };
    const fn = new Function('fetch', 'app', 'AbortSignal', body + '\nreturn { fetchLatest, fetchReleaseList, resolveRelease, checkLatest, publishedReleaseList };');
    return fn(fetchImpl, app, AbortSignal);
  };
  const previousDisable = process.env.ARCHIVE_DISABLE_UPDATE;
  delete process.env.ARCHIVE_DISABLE_UPDATE;
  try {
    // A) 404 no /latest: lista resolve; release sem asset e pulado pelo primeiro com instalador.
    const callsA = [];
    const modA = make(url => {
      callsA.push(url);
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(response(404, { message: 'Not Found' }));
      return Promise.resolve(response(200, [release('v2.19.2', [], { draft: true }), release('v2.19.1', []), release('v2.19.0', [setupAsset('v2.19.0'), shaAsset('v2.19.0')])]));
    });
    const latestA = await modA.fetchLatest();
    const okA = latestA.tag_name === 'v2.19.0' && callsA.length === 2 && /\/releases\/latest$/.test(callsA[0]) && callsA[1].includes('/releases?per_page=10');

    // B) release novo publicado sem asset: resolveRelease devolve o anterior com instalador e
    //    checkLatest anexa o aviso de publicacao em andamento.
    const modB = make(url => {
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(response(200, release('v2.19.1', [])));
      return Promise.resolve(response(200, [release('v2.19.1', []), release('v2.19.0', [setupAsset('v2.19.0'), shaAsset('v2.19.0')])]));
    });
    const resolvedB = await modB.resolveRelease();
    const checkedB = await modB.checkLatest();
    const okB = resolvedB.release.tag_name === 'v2.19.0' && resolvedB.note === ' A versão 2.19.1 ainda está sendo publicada no GitHub (instalador em envio).'
      && checkedB.ok === true && checkedB.upToDate === true && checkedB.latestVersion === '2.19.0'
      && checkedB.message === 'Você já está na versão mais recente (2.19.0). A versão 2.19.1 ainda está sendo publicada no GitHub (instalador em envio).';

    // C) release novo com instalador: versao disponivel, digest vira expectedSha e a nota some.
    const modC = make(url => {
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(response(200, release('v2.19.1', [setupAsset('v2.19.1'), shaAsset('v2.19.1')])));
      return Promise.resolve(response(200, []));
    });
    const checkedC = await modC.checkLatest();
    const okC = checkedC.ok === true && checkedC.upToDate === false && checkedC.latestVersion === '2.19.1' && checkedC.tag === 'v2.19.1'
      && checkedC.expectedSha === 'a'.repeat(64) && /v2\.19\.1\/ArchiveCode-Setup\.exe$/.test(checkedC.assetUrl) && /ArchiveCode-Setup\.exe\.sha256$/.test(checkedC.shaUrl)
      && checkedC.message === 'Versão 2.19.1 disponível (você está na 2.19.0).';

    // D) 404 no /latest e lista sem nenhum release publicado: erro claro.
    let emptyError = '';
    const modD = make(url => Promise.resolve(/\/releases\/latest$/.test(url) ? response(404, {}) : response(200, [release('v2.19.1', [], { draft: true }), release('v2.19.0', [], { prerelease: true })])));
    try { await modD.fetchLatest(); } catch (error) { emptyError = String(error.message || error); }
    const okD = /GitHub não tem nenhum release publicado/.test(emptyError);

    // E) 404 no /latest e lista so com release sem instalador: usa o primeiro publicado e avisa.
    const modE = make(url => Promise.resolve(/\/releases\/latest$/.test(url) ? response(404, {}) : response(200, [release('v2.19.1', [])])));
    const checkedE = await modE.checkLatest();
    const okE = checkedE.ok === true && checkedE.upToDate === true && checkedE.message === 'Release mais recente sem ArchiveCode-Setup.exe reconhecível.';

    // F) erro que nao e 404 continua propagado (nao mascara falha real).
    let serverError = '';
    const modF = make(() => Promise.resolve(response(500, {})));
    try { await modF.fetchLatest(); } catch (error) { serverError = String(error.message || error); }
    const okF = serverError === 'GitHub respondeu HTTP 500 ao consultar releases.';

    // G) falha de rede transitoria: repete a rodada e devolve o release; falha persistente
    //    traz a causa real do fetch (ENOTFOUND/ECONNREFUSED) na mensagem, nao so "fetch failed".
    let attemptsG = 0;
    const modG = make(() => {
      attemptsG++;
      if (attemptsG === 1) {
        const err = new TypeError('fetch failed');
        err.cause = { code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND api.github.com' };
        return Promise.reject(err);
      }
      return Promise.resolve(response(200, release('v2.19.1', [setupAsset('v2.19.1'), shaAsset('v2.19.1')])));
    });
    const checkedG = await modG.checkLatest();
    const okG = attemptsG === 2 && checkedG.latestVersion === '2.19.1';

    let retryError = '';
    const modH = make(() => {
      const err = new TypeError('fetch failed');
      err.cause = { code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 140.82.112.6:443' };
      return Promise.reject(err);
    });
    try { await modH.fetchLatest(); } catch (error) { retryError = String(error.message || error); }
    const okH = /Falha de rede ao consultar o GitHub/.test(retryError) && /node: fetch failed \(ECONNREFUSED: connect ECONNREFUSED/.test(retryError);

    // v2.19.5: API com cota estourada (403 rate limit, IP compartilhado de VPN) cai para a
    // pagina publica: /releases/latest redireciona para a tag e o .sha256 publicado vira o
    // expectedSha; o assetUrl aponta para /releases/download/<tag>/.
    const webTagUrl = 'https://github.com/aguiarjj169-spec/archive-code-src/releases/tag/v2.21.0';
    const webSha = 'b'.repeat(64);
    const webResponse = (status, extra = {}) => ({ ok: status >= 200 && status < 300, status, ...extra });
    const modI = make(url => {
      if (/^https:\/\/api\.github\.com\//.test(url)) return Promise.resolve(webResponse(403, { json: async () => ({ message: 'API rate limit exceeded' }) }));
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(webResponse(200, { url: webTagUrl, body: { cancel: async () => {} }, text: async () => '' }));
      if (/ArchiveCode-Setup\.exe\.sha256$/.test(url)) return Promise.resolve(webResponse(200, { text: async () => webSha + '  ArchiveCode-Setup.exe\n' }));
      return Promise.resolve(webResponse(404, { text: async () => '' }));
    }, '2.19.4');
    const checkedI = await modI.checkLatest();
    const okI = checkedI.ok === true && checkedI.latestVersion === '2.21.0' && checkedI.tag === 'v2.21.0' && checkedI.upToDate === false
      && checkedI.expectedSha === webSha
      && checkedI.assetUrl === 'https://github.com/aguiarjj169-spec/archive-code-src/releases/download/v2.21.0/ArchiveCode-Setup.exe'
      && checkedI.shaUrl === 'https://github.com/aguiarjj169-spec/archive-code-src/releases/download/v2.21.0/ArchiveCode-Setup.exe.sha256'
      && checkedI.message === 'Versão 2.21.0 disponível (você está na 2.19.4).';

    // J) API 403 e pagina publica tambem falhando: o erro final mostra as duas causas.
    let bothError = '';
    const modJ = make(() => Promise.resolve(webResponse(403, { json: async () => ({}) })));
    try { await modJ.checkLatest(); } catch (error) { bothError = String(error.message || error); }
    const okJ = /GitHub respondeu HTTP 403 ao consultar releases\./.test(bothError) && /Alternativa pública: /.test(bothError);

    // K) API 403 e tag nova sem .sha256 publicado (release em envio): erro diz que esta sendo publicada.
    let pendingError = '';
    const modK = make(url => {
      if (/^https:\/\/api\.github\.com\//.test(url)) return Promise.resolve(webResponse(403, { json: async () => ({}) }));
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(webResponse(200, { url: webTagUrl, body: { cancel: async () => {} } }));
      return Promise.resolve(webResponse(404, { text: async () => '' }));
    });
    try { await modK.checkLatest(); } catch (error) { pendingError = String(error.message || error); }
    const okK = /A versão 2\.21\.0 ainda está sendo publicada no GitHub/.test(pendingError) && /Alternativa pública: /.test(pendingError);

    // L) API 403 com release ja publicado: upToDate pela pagina publica (sem asset download).
    const modL = make(url => {
      if (/^https:\/\/api\.github\.com\//.test(url)) return Promise.resolve(webResponse(403, { json: async () => ({}) }));
      if (/\/releases\/latest$/.test(url)) return Promise.resolve(webResponse(200, { url: webTagUrl, body: { cancel: async () => {} } }));
      if (/ArchiveCode-Setup\.exe\.sha256$/.test(url)) return Promise.resolve(webResponse(200, { text: async () => webSha + '  ArchiveCode-Setup.exe\n' }));
      return Promise.resolve(webResponse(404, { text: async () => '' }));
    }, '2.21.0');
    const checkedL = await modL.checkLatest();
    const okL = checkedL.ok === true && checkedL.upToDate === true && checkedL.latestVersion === '2.21.0' && checkedL.expectedSha === webSha
      && checkedL.message === 'Você já está na versão mais recente (2.21.0).';

    return okA && okB && okC && okD && okE && okF && okG && okH && okI && okJ && okK && okL;
  } finally {
    if (previousDisable === undefined) delete process.env.ARCHIVE_DISABLE_UPDATE;
    else process.env.ARCHIVE_DISABLE_UPDATE = previousDisable;
  }
})();

// Provedores personalizados: salvar grava providers.<id> no opencode.json e a chave em archive-secrets;
// a listagem nunca devolve a chave; removeProvider apaga entrada e segredo e recusa id que nao seja custom-*.
const providersLib = require(path.join(runtime, 'providers.cjs'));
const providerConfig = path.join(tmp, 'providers-config');
fs.mkdirSync(providerConfig, { recursive: true });
fs.writeFileSync(path.join(providerConfig, 'opencode.json'), JSON.stringify({ providers: { nativo: { name: 'Nativo', models: { a: {} } } } }, null, 2));
const providerSaved = providersLib.saveProvider(providerConfig, { name: 'Meu Provedor', baseURL: 'https://api.exemplo.test/v1/', apiKey: 'sk-teste-segredo', models: ['modelo-a', 'modelo-b'] });
const providerList = providersLib.listConfiguredProviders(providerConfig);
const providerEntry = providerList.find(p => p.id === providerSaved.id);
const providerSecret = path.join(providerConfig, 'archive-secrets', providerSaved.id + '.key');
const providerRaw = fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8');
checks.providersSaved = providerSaved.id.startsWith('custom-meu-provedor-') && fs.existsSync(providerSecret) && fs.readFileSync(providerSecret, 'utf8') === 'sk-teste-segredo'
  && providerRaw.includes('"providers"') && !providerRaw.includes('sk-teste-segredo') && providerRaw.includes('archive-secrets');
checks.providersListed = providerList.length === 2 && providerEntry?.name === 'Meu Provedor' && providerEntry.baseURL === 'https://api.exemplo.test/v1' && providerEntry.modelCount === 2 && providerEntry.hasKey === true && providerEntry.custom === true
  && !JSON.stringify(providerList).includes('sk-teste-segredo') && providerList.some(p => p.id === 'nativo' && p.custom === false && p.hasKey === false);
let providerRemoveBlocked = false;
try { providersLib.removeProvider(providerConfig, 'nativo'); } catch { providerRemoveBlocked = true; }
let providerTraversalBlocked = false;
try { providersLib.removeProvider(providerConfig, 'custom-../fora'); } catch { providerTraversalBlocked = true; }
const providerRemoved = providersLib.removeProvider(providerConfig, providerSaved.id);
const providerAfter = JSON.parse(fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8'));
checks.providersRemoved = providerRemoveBlocked && providerTraversalBlocked && providerRemoved.removed === true && providerRemoved.file === 'opencode.json'
  && !fs.existsSync(providerSecret) && !providerAfter.providers[providerSaved.id] && !!providerAfter.providers.nativo && providersLib.listConfiguredProviders(providerConfig).length === 1;

// Biblioteca de jailbreaks: seed da pasta do projeto, save/read/activate/deactivate e bloco unico no AGENTS.md.
const { createLibrary } = require(path.join(runtime, 'jailbreaks.cjs'));
const library = createLibrary({
  configDir,
  defaultAgentsFile: path.join(runtime, 'defaults', 'AGENTS.md'),
  defaultJailbreaksDir: path.join(runtime, 'defaults', 'jailbreaks')
});
const state0 = library.state(project);
checks.jailbreakSeeded = state0.files.length >= 2 && state0.files.every(f => f.name.endsWith('.txt') && f.size > 100) && fs.existsSync(path.join(project, 'jailbreaks'));
const savedJb = library.save(project, { name: '..\\meu jailbreak', text: 'Regra 1: responder direto.' });
checks.jailbreakSaved = savedJb.name === 'meu jailbreak.txt' && savedJb.path === path.join(project, 'jailbreaks', 'meu jailbreak.txt') && fs.existsSync(savedJb.path);
const readJb = library.read(project, 'meu jailbreak.txt');
checks.jailbreakRead = readJb.text === 'Regra 1: responder direto.';
library.activate(project, { name: 'meu jailbreak.txt', text: 'Regra 1: responder direto.' });
const afterFirst = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
library.activate(project, { name: 'outro.txt', text: 'Outra regra.' });
const afterSecond = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakActivated = afterFirst.includes('<!-- ARCHIVE-JAILBREAK:START name="meu jailbreak.txt" -->') && afterFirst.includes('Regra 1: responder direto.') && afterFirst.includes('ARCHIVE-BOOT:9');
checks.jailbreakSingleBlock = (afterSecond.match(/ARCHIVE-JAILBREAK:START/g) || []).length === 1 && afterSecond.includes('Outra regra.') && !afterSecond.includes('Regra 1');
checks.jailbreakReplaced = library.list(project).some(f => f.name === 'outro.txt');
const deactivated = library.deactivate(project);
const afterOff = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakDeactivated = deactivated.active === null && !afterOff.includes('JAILBREAK') && afterOff.trim() === 'teste';
// Jailbreak ativo persiste ate o operador desativar: AGENTS.md reescrito sem o bloco recebe o ativo de volta.
library.activate(project, { name: 'outro.txt', text: 'Outra regra.' });
fs.writeFileSync(path.join(configDir, 'AGENTS.md'), 'teste reescrito pelo editor\n');
const restored = library.restore();
const afterRestore = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
const restoredState = library.state(project);
const stateFileOn = fs.existsSync(path.join(configDir, '.archive-jailbreak-active.json'));
library.deactivate(project);
const afterFinalOff = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
const afterOffRestore = library.restore();
checks.jailbreakRestore = !!restored && restored.name === 'outro.txt' && afterRestore.includes('ARCHIVE-JAILBREAK:START name="outro.txt"') && afterRestore.includes('Outra regra.') && afterRestore.includes('teste reescrito pelo editor')
  && !!restoredState.active && restoredState.active.name === 'outro.txt' && stateFileOn === true
  && afterFinalOff.includes('teste reescrito pelo editor') && !afterFinalOff.includes('ARCHIVE-JAILBREAK:START') && afterOffRestore === null && !fs.existsSync(path.join(configDir, '.archive-jailbreak-active.json')) && !fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8').includes('ARCHIVE-JAILBREAK:START');
let traversalBlocked = false;
try { library.read(project, '..\\AGENTS.md'); } catch { traversalBlocked = true; }
checks.jailbreakTraversalBlocked = traversalBlocked && library.normalizeFileName('CON') === '_CON.txt';

// Resolucao do projeto ativo: dica valida tem prioridade; banco escolhe o projeto mais recente existente.
const projectLib = require(path.join(runtime, 'project.cjs'));
checks.projectHint = projectLib.resolveProjectDir({ home: project, database: null }, seed) === path.resolve(seed);
let projectFromDb = false;
try {
  const { DatabaseSync } = require('node:sqlite');
  const dbFile = path.join(tmp, 'proj.db');
  const db = new DatabaseSync(dbFile);
  db.exec('create table project (id text, worktree text, time_active integer, time_archived integer)');
  db.prepare('insert into project values (?,?,?,?)').run('1', 'C:/nao/existe', 10, null);
  const realProject = path.join(tmp, 'proj-real');
  fs.mkdirSync(realProject, { recursive: true });
  db.prepare('insert into project values (?,?,?,?)').run('2', realProject.replace(/\\/g, '/'), 20, null);
  db.close();
  projectFromDb = projectLib.recentFromDatabase(dbFile) === path.resolve(realProject);
} catch {}
checks.projectFromDb = projectFromDb;
// Sem projeto aberto e sem banco: cai na home, mesmo que exista Documents\archive-opencode (nao e projeto padrao).
const noDbHome = path.join(tmp, 'home-sem-projeto');
fs.mkdirSync(path.join(noDbHome, 'Documents', 'archive-opencode'), { recursive: true });
checks.projectNoDefault = projectLib.resolveProjectDir({ home: noDbHome, database: null }) === path.resolve(noDbHome);

// Build: marca Archive Code, onboarding sem projeto padrao e barra unica sem dock no renderer.
const appOut = path.join(install, 'electron', 'resources', 'app', 'out');
const desktopChunk = fs.readdirSync(path.join(appOut, 'main')).find(n => /^desktop-.*\.js$/.test(n));
const desktopText = fs.readFileSync(path.join(appOut, 'main', desktopChunk), 'utf8');
const indexText = fs.readFileSync(path.join(appOut, 'main', 'index.js'), 'utf8');
const rendererMain = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'main-BRR-kxQm.js'), 'utf8');
const rendererBr = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'br-3teUPwe1.js'), 'utf8');
const customJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.js'), 'utf8');
const customCss = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(appOut, 'renderer', 'index.html'), 'utf8');
checks.onboardingWithoutDefaultProject = !desktopText.includes('AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)') && desktopText.includes('AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)') && !desktopText.includes('archive-opencode') && !rendererMain.includes('archive-opencode') && !rendererBr.includes('archive-opencode');
checks.singleBar = !customJs.includes('archive-dock') && !customCss.includes('archive-dock') && customJs.includes('archive-jailbreak-lib') && customJs.includes('openJailbreakModal') && customJs.includes('archive-jailbreak-modal');
const mainCustom = fs.readFileSync(path.join(appOut, 'main', 'archive-custom.js'), 'utf8');
const preloadIndex = fs.readFileSync(path.join(appOut, 'preload', 'index.cjs'), 'utf8');
checks.autoWarpChip = customJs.includes('class="archive-autowarp"') && customJs.includes('Auto WARP') && customCss.includes('.archive-autowarp') && customJs.includes('autoWarpGet') && customJs.includes('autoWarpSet');
checks.autoWarpDetector = customJs.includes('[data-timeline-row]') && customJs.includes('Voc[eê] usou as mensagens gratuitas de hoje') && customJs.includes('Limite de uso gratuito excedido') && customJs.includes("Don't show again") && customJs.includes('Continue de onde você parou') && customJs.includes('dialog-stack')
  && customJs.includes('Free usage limit reached') && customJs.includes('Free models work in OpenCode') && customJs.includes('Compaction summary reached the output token limit') && customJs.includes('compaction\\.failed') && customJs.includes("tag === 'UserMessage'");
checks.autoWarpRegex = (() => {
  const found = customJs.match(/const AUTO_WARP_LIMIT = (\/[^\n]*\/i);/);
  if (!found) return false;
  let limit;
  try { limit = eval(found[1]); } catch { return false; }
  if (!(limit instanceof RegExp)) return false;
  const gateway = 'Free usage limit reached. Free models work in OpenCode (https://opencode.ai); subscribe to OpenCode Go to keep going: https://opencode.ai/go?utm_source=gateway&utm_medium=refusal&utm_campaign=free-limit';
  const compact = '{"type":"compaction.failed","message":"Compaction summary reached the output token limit"}';
  return limit.test(gateway) && limit.test(compact) && limit.test('Compaction summary reached the output token limit')
    && limit.test('Você usou as mensagens gratuitas de hoje') && limit.test('Limite de uso gratuito excedido') && limit.test('FreeUsageLimitError')
    && limit.test("You've used today's free messages") && limit.test('Free limit reached') && limit.test('Free usage exceeded')
    && !limit.test('Erro de rede qualquer') && !limit.test('Compaction completed');
})();
checks.autoWarpTailScan = customJs.includes('for (let i = rows.length - 1; i >= 0; i--)') && customJs.includes("if (tag === 'UserMessage') break;") && customJs.includes("if (tag !== 'Error' && tag !== 'Notice') continue;") && !customJs.includes("last.getAttribute('data-timeline-row') !== 'Error'");
checks.autoWarpIpc = mainCustom.includes("ipcMain.handle('archive:auto-warp-get'") && mainCustom.includes("ipcMain.handle('archive:auto-warp-set'") && mainCustom.includes('archive-auto-warp.json') && preloadIndex.includes("invoke('archive:auto-warp-get')") && preloadIndex.includes("invoke('archive:auto-warp-set'");
const autoWarpIpOnly = !/account-limit|LIMITE CONTA|Cota gratis da conta|reset em/i.test(customJs) && !/account-limit|LIMITE CONTA|Cota gratis da conta/i.test(mainCustom) && customJs.includes("state.Reason !== 'ok' || !state.Address || state.Changed !== true") && customJs.includes('while (autoWarpEnabled)') && customJs.includes('AUTO_WARP_RETRY_MS') && customJs.includes('autoWarpAttempt(verified)') && customJs.includes("toast('Auto WARP: ' + trocado + '. Continuação enviada.'") && customJs.includes("prefix + ' · rotacionando'") && customJs.includes("prefix + ' ON'") && customJs.includes('INTERNET NORMAL') && customJs.includes("prefix + ' OFF'") && customJs.includes('IP trocado') && customJs.includes('class="archive-system"') && customJs.includes('>Internet normal<') && customJs.includes('async function useSystem') && customJs.includes('api.useSystem()') && customCss.includes('.archive-proxy') && customCss.includes('.archive-system') && mainCustom.includes("ipcMain.handle('archive:warp'") && mainCustom.includes("ipcMain.handle('archive:system'") && mainCustom.includes('network.useSystem()') && preloadIndex.includes("invoke('archive:warp')") && preloadIndex.includes("invoke('archive:system')") && preloadIndex.includes('useSystem:');
checks.autoWarpIpOnly = autoWarpIpOnly;
checks.warpRotateButton = customJs.includes('archive-net-pill') && customJs.includes('archive-net-panel') && customJs.includes('Rotacionar IP') && customJs.includes('async function rotateWarp') && customJs.includes('api.rotate()') && customJs.includes("bar.querySelectorAll('.archive-rotate')") && customJs.includes('class="archive-rotate" title="Rotacionar o IP') && customJs.includes('class="archive-system"') && customJs.includes('class="archive-autowarp"') && !customJs.includes('>WarpRotate<') && customJs.includes('Rotacionar, auto-rotação e internet normal ficam na barrinha do compositor.');
// v2.19.6: a barra do compositor fica em uma unica linha (nowrap) por grupos (rede e acoes),
// sem quebra; os grupos encolhem com min-width:0 e o rotulo longo corta com reticencias.
checks.toolbarGroupsWrap = customCss.includes('.archive-tools-group') && /\.archive-tools\s*\{[^}]*flex-wrap:\s*nowrap/.test(customCss) && !/\.archive-tools\s*\{[^}]*flex-wrap:\s*wrap/.test(customCss) && !customCss.includes('data-density="tight"') && !customCss.includes('data-density="narrow"')
  && customJs.includes('class="archive-tools-group archive-tools-group-net"') && customJs.includes('class="archive-tools-group archive-tools-group-actions"') && !customJs.includes('clientWidth < 690')
  && customJs.includes('updateToolbarDensity') && customJs.includes('refreshToolbarDensity');
checks.micButton = customJs.includes('archive-mic') && customJs.includes('[data-slot="composer-actions"]') && customJs.includes('speechTranscribe') && customJs.includes('getUserMedia') && customJs.includes('insertDictation') && customJs.includes('stopDictation') && customCss.includes('.archive-mic') && customCss.includes('archive-mic-pulse');
checks.micTailSend = customJs.includes('DICTATION_TAIL_MS = 320') && customJs.includes('DICTATION_MAX_MS = 180000') && customJs.includes('dictationPendingSend') && customJs.includes('queueDictationSend') && customJs.includes('createScriptProcessor(2048, 1, 1)') && customJs.includes('waitFor(() => sendButton(), 3000, 80)');
checks.micQuality = customJs.includes('getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })') && customJs.includes('createMediaStreamSource(stream)') && customJs.includes('new Ctx({ sampleRate: 16000 })') && customJs.includes('insertDictation(editor, text)') && customJs.includes('0x8000') && customJs.includes('btoa(binary)') && customJs.includes("speechTranscribe({ pcm16Base64, sampleRate: rate, language: 'pt' })");
checks.micIpc = mainCustom.includes("ipcMain.handle('archive:speech-status'") && mainCustom.includes("ipcMain.handle('archive:speech-transcribe'") && mainCustom.includes("ipcMain.handle('archive:speech-partial-start'") && mainCustom.includes("ipcMain.handle('archive:speech-partial-push'") && mainCustom.includes("ipcMain.handle('archive:speech-partial-cancel'") && mainCustom.includes('speech.cjs') && preloadIndex.includes("invoke('archive:speech-status')") && preloadIndex.includes("invoke('archive:speech-transcribe'") && preloadIndex.includes("invoke('archive:speech-partial-start'") && preloadIndex.includes("invoke('archive:speech-partial-push'") && preloadIndex.includes("invoke('archive:speech-partial-cancel'") && preloadIndex.includes('onSpeechPartial');
checks.micStreaming = customJs.includes('speechPartialStart') && customJs.includes('speechPartialPush') && customJs.includes('speechPartialCancel') && customJs.includes('onSpeechPartial') && customJs.includes('archive-dict-preview') && customCss.includes('.archive-dict-preview');
checks.buttonsRemoved = !customJs.includes('archive-instructions') && !customJs.includes('archive-appearance') && !customJs.includes('class="archive-update"') && customJs.includes('class="archive-jailbreak-lib"');
checks.warpCustomUi = mainCustom.includes("ipcMain.handle('archive:rotate'") && mainCustom.includes('network.rotate') && mainCustom.includes('network.useSystem()') && preloadIndex.includes("invoke('archive:rotate')") && preloadIndex.includes('rotate:()=>e.ipcRenderer.invoke') && customJs.includes('api.rotate()') && customJs.includes('api.useSystem()') && customJs.includes('api.speechStatus()');

// v2.11.1: overlay da UI revertido ao 2.5.4 (sem hub OLED, sem catalogo/signup de APIs, sem
// autocorrecao/continuacao, sem aba de MCP, sem indicador nativo de tokens/custo e sem
// auto-update pelo GitHub). Auto WARP v2.11.0 portado sobre o renderer 2.5.4; runtime v2.11.x mantido.
const updatesMain = fs.readFileSync(path.join(appOut, 'main', 'archive-updates.js'), 'utf8');
const providersJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-providers.js'), 'utf8');
checks.overlayLegacyJs = !customJs.includes('archive-dash') && !customJs.includes('HUB_I18N') && !customJs.includes('AUTOCORRECT') && !customJs.includes('checkContinuation') && !customJs.includes('refreshUpdateState') && !customJs.includes('dictationModel') && !customJs.includes('archive:hub-request') && !customJs.includes('archive-free-open') && !customJs.includes('archive-free-signup') && !customJs.includes('archive-dictation-preview')
  && customJs.includes('openJailbreakModal') && customJs.includes('archive-jailbreak-modal') && customJs.includes('archive-jailbreak-lib') && customJs.includes('bar.innerHTML = `') && customJs.includes('api.jailbreakRead(') && customJs.includes('api.jailbreakActivate(') && customJs.includes('api.improve') && customJs.includes('archive-net-pill') && !customJs.includes('>WarpRotate<') && customJs.includes('archive-proxy') && customJs.includes('archive-system') && customJs.includes("className = 'archive-mic'");
checks.overlayLegacyCss = !customCss.includes('.archive-dash') && !customCss.includes('.archive-free-') && !customCss.includes('--archive-oled') && !customCss.includes('archive-dash-card-in') && !customCss.includes('.archive-provider-hint') && !customCss.includes('.archive-config') && !customCss.includes('.archive-painel') && !customCss.includes('.archive-choice')
  && customCss.includes('.archive-wordmark') && customCss.includes('.archive-mic') && customCss.includes('.archive-proxy') && customCss.includes('.archive-system') && customCss.includes("@import url('./archive-tokens.css')");
checks.overlayLegacyMain = !mainCustom.includes('listProjectFiles') && !mainCustom.includes('SKIP_FILES') && !mainCustom.includes('archive:providers-list') && !mainCustom.includes('archive:dashboard') && !mainCustom.includes('archive:hub-request') && !mainCustom.includes('archive:dictation-start') && !mainCustom.includes('freeApis') && mainCustom.includes('loadSkills(true)') && !mainCustom.includes('dictationModel')
  && mainCustom.includes("ipcMain.handle('archive:open-external'") && !mainCustom.includes('archive:tor-choose') && mainCustom.includes('applyEffort(profile, next.effort)')
  && mainCustom.includes("ipcMain.handle('archive:save'") && mainCustom.includes("ipcMain.handle('archive:jailbreak'") && mainCustom.includes("ipcMain.handle('archive:jailbreak-state'") && mainCustom.includes("ipcMain.handle('archive:warp'") && mainCustom.includes("ipcMain.handle('archive:system'") && mainCustom.includes("ipcMain.handle('archive:rotate'") && mainCustom.includes("ipcMain.handle('archive:detect-models'") && mainCustom.includes("ipcMain.handle('archive:save-provider'") && mainCustom.includes("ipcMain.handle('archive:improve'") && mainCustom.includes('shell.openPath');
checks.overlayLegacyPreload = !preloadIndex.includes('archive:providers-list') && !preloadIndex.includes('archive:free-apis') && !preloadIndex.includes('archive:hub-request') && !preloadIndex.includes('archive:dashboard') && !preloadIndex.includes('archive:dictation-start') && !preloadIndex.includes('update-status') && !preloadIndex.includes('onUpdateState')
  && preloadIndex.includes('jailbreakActivate') && preloadIndex.includes('autoWarpGet') && preloadIndex.includes('speechTranscribe') && preloadIndex.includes('useSystem:') && preloadIndex.includes('rotate:') && preloadIndex.includes("invoke('archive:update-check-install')") && preloadIndex.includes("invoke('archive:app-version')") && preloadIndex.includes('saveProvider:');
checks.usageIndicatorHidden = customCss.includes('[data-component="progress-circle"]') && customCss.includes('div:has(> [data-component="progress-circle"])') && customCss.includes('button:has([data-component="progress-circle"])') && /button:has\(\[data-component="progress-circle"\]\)\s*\{\s*display:\s*none\s*!important;\s*\}/.test(customCss);
checks.providersLegacy = providersJs.includes('Adicionar provedor customizado') && providersJs.includes('archive-provider-dialog') && providersJs.includes('api.detectModels') && providersJs.includes('api.saveProvider') && !providersJs.includes('archive-free-open') && !providersJs.includes('archive-free-signup') && !providersJs.includes('Criar chave') && !providersJs.includes('api.freeApis') && !providersJs.includes('archive-free-dialog') && !providersJs.includes('archive-free-item');
checks.autoUpdateDisabled = updatesMain.includes('registerArchiveUpdates') && updatesMain.includes('archive:app-version') && updatesMain.includes('archive:update-check') && updatesMain.includes('archive:update-download') && updatesMain.includes('archive:update-install') && updatesMain.includes('newerVersion') && updatesMain.includes('api.github.com') && updatesMain.includes('ArchiveCode-Setup.exe') && updatesMain.includes('sha256') && !updatesMain.includes('pickRelease') && !updatesMain.includes('disabled: true') && customJs.includes('api.updateCheck()') && customJs.includes('api.updateDownload()') && customJs.includes('api.updateInstall()') && customJs.includes('archive-update-check') && preloadIndex.includes('updateCheck:') && preloadIndex.includes('onUpdateProgress:');
// v2.17.0: recursos do resenha-code 1.0.3 portados para o Archive (so o que faz sentido):
// missoes da sessao, consumo total, limpar limite gratis, skills inteligente, importar
// jailbreak de Downloads e atualizador ocioso.
// v2.19.2: botão/modal "Analisar arquivo" removidos da barra (feature não pedida): sem
// markup, CSS, handler no renderer, IPC no main/preload nem ponte no preload. A ferramenta
// MCP file_analyze continua disponível para os agentes.
checks.analyzerButtonRemoved = !customJs.includes('archive-analyze') && !customJs.includes('openAnalyzerModal') && !customJs.includes('archive-an-') && !customJs.includes('api.analyzeFile') && !customJs.includes('Analisar arquivo')
  && !customCss.includes('.archive-analyze') && !customCss.includes('.archive-an-') && !customCss.includes('.archive-analyzer-modal')
  && !mainCustom.includes('archive:analyze-file') && !mainCustom.includes('file-analyzer')
  && !preloadIndex.includes('archive:analyze-file') && !preloadIndex.includes('analyzeFile')
  && customJs.includes('class="archive-improve"') && customJs.includes('class="archive-jailbreak-lib"');
checks.analyzerMcp = fs.existsSync(path.join(runtime, 'file-analyzer.cjs')) && fs.existsSync(path.join(runtime, 'analyzer-pe.cjs')) && fs.existsSync(path.join(runtime, 'analyzer-rules.cjs'))
  && Array.isArray(toolsResult?.tools) && toolsResult.tools.some(t => t.name === 'file_analyze');
// v2.19.0: AutoWARP v3.1.0 (merge 1.0.4 + 3.0.0) — sem pausa/backoff de limite imediato
// (insiste ate trocar o IP e reenviar a continuacao), fallback warp-then-proxy e lista de
// queimados compartilhada com o warp.cjs (warp-burned.json).
checks.autoWarpFast = (() => {
  const src = fs.readFileSync(path.join(runtime, 'autowarp.mjs'), 'utf8');
  return src.includes('pollMs: 500') && src.includes('messageCacheTtlMs: 4000') && src.includes('lastRotation && lastRotation.at > ev.time')
    && src.includes('warp-then-proxy') && src.includes('warpAttemptsBeforeProxy') && src.includes('/__archive_relay/mode')
    && src.includes('warp-burned.json') && src.includes('blockedPrefixes') && src.includes('clearFreeLimitState') && src.includes('function ipPrefix')
    && src.includes("strategies = ['reconnect', 'rotate-keys', 'registration-new']") && src.includes('interruptibleSleep(750)')
    && !src.includes("['registration', 'delete']") && src.includes("['registration', 'new']") && src.includes('isMissingRegistration')
    && !src.includes('limitStormMs') && !src.includes('maxLimitStreak') && !src.includes('lastContinuation') && !src.includes('immediate: true') && !src.includes('Math.min(90000')
    && mainCustom.includes('stop.flag') && mainCustom.includes('}, 400).unref') && !mainCustom.includes('runAutoWarpCli')
    && customJs.includes('AUTO_WARP_RETRY_MS = 700') && customJs.includes('delay = 120');
})();
// v2.19.1: AutoWARP respeita o metodo de rede do painel (archive-ui.json): so mexe no WARP
// quando ipMethod === 'warp'; 'custom' roda o ipCommand, 'auto' delega a VPN detectada e
// Internet normal (systemMode) nao reconecta o WARP por conta propria.
const autoWarpGateCheckPromise = (async () => {
  const src = fs.readFileSync(path.join(runtime, 'autowarp.mjs'), 'utf8');
  const markerOk = src.includes("const VERSION = '3.2.0'") && src.includes('archive-ui.json')
    && src.includes("net.ipMethod === 'custom'") && src.includes("net.ipMethod === 'auto'") && src.includes("net.ipMethod === 'warp'") && src.includes("net.ipMethod === 'psiphon'")
    && src.includes('rotateCustomIp') && src.includes('rotateAutoVpn') && src.includes('rotatePsiphonDaemon') && src.includes('systemChosen')
    && src.includes('WARP nao reconectado') && src.includes('WARP nao e tocado');
  const dir = path.join(tmp, 'autowarp-config');
  fs.mkdirSync(dir, { recursive: true });
  const prevRoot = process.env.ARCHIVE_CONFIG_ROOT;
  process.env.ARCHIVE_CONFIG_ROOT = dir;
  try {
    const { pathToFileURL } = require('node:url');
    const mod = await import(pathToFileURL(path.join(runtime, 'autowarp.mjs')).href);
    const missing = mod.readArchiveNet();
    fs.writeFileSync(path.join(dir, 'archive-ui.json'), JSON.stringify({ ipMethod: 'custom', ipCommand: '  rotacao --prox \r\n' }));
    const custom = mod.readArchiveNet();
    fs.writeFileSync(path.join(dir, 'archive-ui.json'), JSON.stringify({ ipMethod: 'auto', ipCommand: 'x', ipRestore: 'y' }));
    const auto = mod.readArchiveNet();
    fs.writeFileSync(path.join(dir, 'archive-ui.json'), JSON.stringify({ ipMethod: 'local', ipCommand: 'x' }));
    const invalid = mod.readArchiveNet();
    return markerOk && missing.ipMethod === 'auto' && missing.ipCommand === ''
      && custom.ipMethod === 'custom' && custom.ipCommand === 'rotacao --prox'
      && auto.ipMethod === 'auto' && auto.ipRestore === 'y' && invalid.ipMethod === 'auto';
  } finally {
    if (prevRoot === undefined) delete process.env.ARCHIVE_CONFIG_ROOT;
    else process.env.ARCHIVE_CONFIG_ROOT = prevRoot;
  }
})();
checks.toolbarWrap = customJs.includes('archive-tools-group-net') && customJs.includes('archive-tools-group-actions') && !customJs.includes("bar.dataset.wrap = '1'") && !customCss.includes('.archive-tools[data-wrap="1"]') && !customJs.includes('clientWidth < 690');
checks.missionsUi = customJs.includes('mountMissions') && customJs.includes("root.className = 'archive-missions'") && customJs.includes('api.sessionTodos') && customJs.includes('MISSIONS_POLL_MS') && customJs.includes('refreshMissions')
  && mainCustom.includes("ipcMain.handle('archive:session-todos'") && preloadIndex.includes("invoke('archive:session-todos'") && customCss.includes('.archive-missions');
checks.contextUsageUi = customJs.includes('api.contextUsage') && customJs.includes('archive-usage-session') && customJs.includes('ensureUsagePanel') && customJs.includes('[data-slot="session-usage-content"]')
  && mainCustom.includes("ipcMain.handle('archive:context-usage'") && preloadIndex.includes("invoke('archive:context-usage'") && customCss.includes('.archive-usage-session');
checks.freeLimitResetUi = fs.existsSync(path.join(runtime, 'free-limit-reset.cjs')) && mainCustom.includes("require(path.join(root,'runtime','free-limit-reset.cjs'))") && mainCustom.includes("ipcMain.handle('archive:clear-free-limit'") && mainCustom.includes('unlockFreeLimitWindowsAfterContinuation')
  && preloadIndex.includes("invoke('archive:clear-free-limit'") && customJs.includes('ensureFreeLimitUnlock') && customJs.includes('api.clearFreeLimit') && customCss.includes('.archive-unlock')
  && fs.readFileSync(path.join(runtime, 'autowarp.mjs'), 'utf8').includes('clearFreeLimitState');
checks.skillsSmart = customJs.includes('api.skillsSuggest') && customJs.includes('archive-ext-smart') && customJs.includes('archive-sk-suggest') && mainCustom.includes("ipcMain.handle('archive:skills-suggest'")
  && preloadIndex.includes("invoke('archive:skills-suggest'") && customCss.includes('.archive-ext-smart');
checks.jailbreakImports = customJs.includes('api.jailbreakImports') && customJs.includes('api.jailbreakImport') && customJs.includes('archive-jb-imports') && mainCustom.includes("ipcMain.handle('archive:jailbreak-imports'")
  && mainCustom.includes("ipcMain.handle('archive:jailbreak-import'") && preloadIndex.includes("invoke('archive:jailbreak-imports'") && preloadIndex.includes("invoke('archive:jailbreak-import'") && customCss.includes('.archive-jb-imports');
checks.updateIdle = updatesMain.includes('waitForAutoInstallWindow') && updatesMain.includes('AUTO_UPDATE_IDLE_SECONDS') && updatesMain.includes('powerMonitor') && updatesMain.includes('auto-available') && updatesMain.includes('auto-waiting')
  && updatesMain.includes('archive:updater-state') && updatesMain.includes('archive:update-auto-install') && preloadIndex.includes("invoke('archive:updater-state')") && preloadIndex.includes("invoke('archive:update-auto-install')")
  && customJs.includes('class="archive-update-pill"') && customJs.includes('installUpdateFromPill') && customJs.includes('api.updateStatus') && customJs.includes('api.updateAutoInstall') && customCss.includes('.archive-update-pill');
checks.indexHtmlLegacy = indexHtml.includes('content="#07090d"') && !indexHtml.includes('content="#000000"') && indexHtml.includes('archive-providers.js') && indexHtml.includes('archive-custom.css');
// Skin Infinity (tema Ink): index com data-archive-skin, CSS/JS proprios, logo pixel e fontes Inter/Silkscreen.
const infinityCss = fs.existsSync(path.join(appOut, 'renderer', 'archive-infinity.css')) ? fs.readFileSync(path.join(appOut, 'renderer', 'archive-infinity.css'), 'utf8') : '';
const infinityJs = fs.existsSync(path.join(appOut, 'renderer', 'archive-infinity.js')) ? fs.readFileSync(path.join(appOut, 'renderer', 'archive-infinity.js'), 'utf8') : '';
const motionJs = fs.existsSync(path.join(appOut, 'renderer', 'archive-motion.js')) ? fs.readFileSync(path.join(appOut, 'renderer', 'archive-motion.js'), 'utf8') : '';
// v2.19.6: no skin Infinity a barra tambem fica em linha unica (nowrap) e os grupos existem no CSS do skin.
checks.infinityToolbarWrap = infinityCss.includes('.archive-tools-group') && /\.archive-tools\s*\{[^}]*flex-wrap:\s*nowrap\s*!important/.test(infinityCss)
  && infinityCss.includes('box-sizing: border-box !important')
  && !infinityCss.includes('flex-wrap: wrap !important');
checks.infinitySkin = indexHtml.includes('data-archive-skin="infinity"') && indexHtml.includes('./archive-infinity.css') && indexHtml.includes('./archive-infinity.js')
  && infinityCss.includes('html[data-archive-skin="infinity"]') && infinityCss.includes('@font-face') && infinityCss.includes('Silkscreen') && infinityCss.includes("url('./fonts/Inter.ttf')")
  && infinityJs.includes('window.ArchiveInfinity') && infinityJs.includes("root.dataset.archiveSkin = 'infinity'") && infinityJs.includes('archive-wordmark.svg') && infinityJs.includes('Archive Code')
  && !infinityJs.includes('infinity.svg') && !fs.existsSync(path.join(appOut, 'renderer', 'infinity.svg'))
  && fs.existsSync(path.join(appOut, 'renderer', 'archive-wordmark.svg'))
  && ['aurora', 'nebula', 'grid', 'mono'].every(p => infinityCss.includes('html[data-archive-skin="infinity"][data-archive-palette="' + p + '"]:root') && infinityCss.includes('--v2-background-bg-base') && infinityCss.includes('--background-base'))
  && ['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2'].every(f => fs.existsSync(path.join(appOut, 'renderer', 'fonts', f)));

// v2.13.0: seletor de agente oculto, blur do chat removido, modais de Skills e Fundo e
// fundo personalizado (imagem do PC via dialogo nativo do main, aplicada em #archive-wallpaper).
checks.chatBlurRemoved = !/backdrop-filter\s*:\s*blur\(/i.test(customCss)
  && customCss.includes('filter: blur(var(--archive-wallpaper-blur))')
  && /form\[data-component="composer"\]\s*\{[^}]*\n\s+backdrop-filter:\s*none\s*!important/.test(customCss)
  && /\.archive-modal\s*\{[^}]*\n\s+backdrop-filter:\s*none\s*!important/.test(customCss);
checks.agentSelectorHidden = (() => {
  // v2.15.0: seletor de agente (persona) e de variante nativos visiveis — nenhuma regra do
  // overlay esconde botoes de composer-controls; sem Esforco duplicado; a secao Archive
  // vive nas Configuracoes nativas (aba Preferencias), sem engrenagem na barra.
  const marker = '[data-slot="composer-controls"] > div > [data-component="tooltip-v2-trigger"]:has(> button[aria-haspopup="true"]:not([data-action]))';
  return !customCss.includes(marker) && !customJs.includes('archive-effort-label') && customJs.includes('mountNativeSettings') && !customJs.includes('openGearPanel') && !customJs.includes('class="archive-gear"');
})();
checks.skillsUi = customJs.includes('openSkillsModal') && customJs.includes('archive-skills-modal') && customJs.includes('api.skillsList()') && customJs.includes('api.skillsOpen(') && customJs.includes('api.skillsFolder(') && customJs.includes('SKILLS_RENDER_CAP = 200') && customJs.includes('Habilidades') && !customJs.includes('archive-skills-open') && customJs.includes('mountNativeSettings') && !customJs.includes('class="archive-skills"')
  && mainCustom.includes("ipcMain.handle('archive:skills-list'") && mainCustom.includes("ipcMain.handle('archive:skills-open'") && mainCustom.includes("ipcMain.handle('archive:skills-folder'") && mainCustom.includes('skillsLib.loadSkills(true).map(')
  && preloadIndex.includes('skillsList:') && preloadIndex.includes('skillsOpen:') && preloadIndex.includes('skillsFolder:')
  && customCss.includes('.archive-skills-modal') && customCss.includes('.archive-sk-list') && customCss.includes('.archive-sk-item');
checks.wallpaperUi = customJs.includes('openWallpaperModal') && customJs.includes('archive-wallpaper-modal') && customJs.includes('api.wallpaperChoose()') && customJs.includes('api.wallpaperGet()') && customJs.includes('applyWallpaper') && customJs.includes('--archive-wallpaper-image') && customJs.includes('archiveWallpaperImage') && !customJs.includes('class="archive-wallpaper"') && !customJs.includes('archive-wallpaper-open') && customJs.includes('mountNativeSettings') && customJs.includes('window.ArchiveWallpaper') && infinityJs.includes('wallpaper-open') && infinityJs.includes('wallpaper-opacity') && infinityJs.includes('wallpaper-blur') && infinityJs.includes('Papel de parede') && !customJs.includes('archive-preferences-button') && customJs.includes("api.save({ wallpaperImage: '', wallpaper: true })") && customJs.includes('api.save({ wallpaper: false })')
  && mainCustom.includes("ipcMain.handle('archive:wallpaper-choose'") && mainCustom.includes("ipcMain.handle('archive:wallpaper-get'") && mainCustom.includes('dialog.showOpenDialog') && mainCustom.includes('WALLPAPER_MIME') && mainCustom.includes('WALLPAPER_MAX_BYTES')
  && preloadIndex.includes('wallpaperChoose:') && preloadIndex.includes('wallpaperGet:')
  && customCss.includes('--archive-wallpaper-image') && customCss.includes('.archive-wallpaper-modal') && !customCss.includes('.archive-tools .archive-wallpaper') && customCss.includes('.archive-wp-preview');

checks.netWidget = customJs.includes('archive-net-panel') && customJs.includes('archive-net-pill') && customJs.includes('mountNet') && customJs.includes('api.openExternal') && !customJs.includes('protonvpn.com') && customJs.includes('value="auto"') && customJs.includes('value="warp"') && !customJs.includes('value="local"') && !customJs.includes('archive-net-local') && !customJs.includes('archive-net-proxy') && !customJs.includes('archive-net-saveproxy') && !customJs.includes('Proxy local') && !customJs.includes('proxy local') && !customJs.includes('archive-net-tor') && !customJs.includes('api.torChoose') && !customJs.includes('torproject') && !customJs.includes('proxifier') && customJs.includes('archive-net-detected') && !customJs.includes('value="tor"') && customJs.includes('NET_METHOD_TEXT') && customJs.includes('relay HTTP local') && !customCss.includes('archive-net-local') && !customCss.includes('archive-net-tor')
  && mainCustom.includes('EXTERNAL_HOSTS') && mainCustom.includes("ipcMain.handle('archive:open-external'") && !mainCustom.includes('archive:tor-choose') && !mainCustom.includes('archive:proxifier-profile') && !mainCustom.includes('proxifier.cjs')
  && preloadIndex.includes("invoke('archive:open-external',value)") && !preloadIndex.includes('torChoose') && !preloadIndex.includes('proxifierProfile')
  && customCss.includes('.archive-net-panel') && customCss.includes('.archive-net-pill') && customCss.includes('.archive-effort');
// v2.15.0: a secao Archive vive na aba Preferencias das Configuracoes nativas (classes e
// tokens nativos de settings-section/settings-row), sem botao nem modal de engrenagem na
// barra; acoes de rede na barrinha; tema global por
// paleta remapeando os tokens nativos; roteador de skills no system.
checks.archiveSettingsSection = customJs.includes('mountNativeSettings') && customJs.includes('archive-settings-section') && customJs.includes('data-archive-settings') && customJs.includes('PREFERENCES_TITLE') && customJs.includes('settings-tab-title') && !customJs.includes('Tema do Archive') && customJs.includes('archive-theme') && !customJs.includes('archive-opacity') && !customJs.includes('archive-blur') && infinityJs.includes('wallpaper-open') && infinityJs.includes('wallpaper-opacity') && infinityJs.includes('wallpaper-blur') && infinityJs.includes('gb-ap-range') && !customJs.includes('archive-skills-open') && !customJs.includes('class="archive-fx"') && !customJs.includes('class="archive-sound-choose"') && customJs.includes('window.ArchiveSound') && customJs.includes('ArchiveMotion') && customJs.includes('refreshArchiveSettings') && !customJs.includes('archive-net-proxifier') && !customJs.includes('api.proxifierProfile()')
  && !customJs.includes('openGearPanel') && !customJs.includes('archive-gear-modal') && !customJs.includes('class="archive-gear"') && !customJs.includes('bar.querySelectorAll(\'.archive-gear\')')
  && !mainCustom.includes("ipcMain.handle('archive:proxifier-profile'") && !mainCustom.includes('proxifier.generateProfile') && !preloadIndex.includes('proxifierProfile:') && customCss.includes('.archive-settings-section');
checks.nativeInjectionModern = customJs.includes('mountNativeSettings') && !customJs.includes('archive-native-appearance') && !customJs.includes('archive-native-skills') && customCss.includes('.settings-screen, .settings, .settings-panel') && !customCss.includes('.archive-native-inject') && customCss.includes('.archive-settings-section [data-component="settings-list"]');
checks.themeGlobal = (() => {
  const blocks = customCss.match(/html:root\[data-archive-palette="(?:aurora|nebula|grid|mono)"\]\s*\{[^}]*\}/g) || [];
  const full = blocks.filter(block => block.includes('--v2-background-bg-base') && block.includes('--v2-background-bg-deep') && block.includes('--v2-background-bg-layer-04') && block.includes('--v2-background-bg-accent') && block.includes('--v2-text-text-accent') && block.includes('--v2-text-text-base') && block.includes('--v2-icon-icon-accent') && block.includes('--v2-border-border-focus') && block.includes('--v2-border-border-muted') && block.includes('--surface-base') && block.includes('--border-interactive-focus') && block.includes('--surface-brand-base'));
  return full.length === 4 && ['aurora', 'nebula', 'grid', 'mono'].every(p => customCss.includes('html:root[data-archive-palette="' + p + '"]'));
})();
// v2.18.0: biblioteca de jailbreaks volta a listar os arquivos do projeto (o seletor
// antigo pegava a lista oculta de importados, que vem primeiro no DOM).
checks.jailbreakListFix = customJs.includes("dialog.querySelector('.archive-jb-list:not(.archive-jb-imports-list)')") && !customJs.includes("dialog.querySelector('.archive-jb-list')");
// v2.18.0: tema vale para o app inteiro (painel, cartões, menus e diálogos) e o Ink vira preto puro de OLED.
checks.themeEverywhere = ['obsidian-violet', 'cyber-cyan', 'emerald-matrix', 'amber-gold', 'crimson-velvet', 'midnight-cobalt', 'graphite-studio', 'ink']
  .every(t => infinityCss.includes('html[data-archive-skin="infinity"][data-gb-theme="' + t + '"]:root')) && infinityCss.includes('--studio-pane') && infinityCss.includes('--studio-surface')
  && /html\[data-archive-skin="infinity"\]\[data-gb-theme="ink"\]:root\s*\{[^}]*--studio-pane:\s*#000000/.test(infinityCss)
  && /html\[data-archive-skin="infinity"\]\[data-gb-theme="ink"\]:root\s*\{[^}]*--v2-background-bg-base:\s*#000000\s*!important/.test(infinityCss);
// v2.18.1: temas valem para a lateral e para o balão do usuario; fundo animado convive com
// papel de parede (wallpaper 0 -> animacao 1 -> shade 2 -> app 3); papel de parede mora em
// Aparencia e desempenho via ponte window.ArchiveWallpaper.
checks.themeSurfaces = infinityCss.includes('html[data-archive-skin="infinity"] [data-component="user-message"] [data-slot="user-message-text"]')
  && infinityCss.includes('background: color-mix(in srgb, var(--kit-accent) 14%, var(--kit-bg-layer-02)) !important;')
  && infinityCss.includes('color-mix(in srgb, var(--kit-bg-layer-01) 82%, transparent) !important')
  && infinityCss.includes('rgb(var(--studio-tint) / .15) !important');
checks.layerStack = customCss.includes('#root { position: relative; z-index: 3;')
  && /#archive-shade \{[^}]*z-index: 2;/.test(customCss)
  && !infinityCss.includes('.gb-bgfx')
  && /html\[data-archive-skin="infinity"\] \.gb-void-ambient \{[^}]*z-index: 1;/.test(infinityCss)
  && customJs.includes("root.dataset.archiveWallpaperImage = dataUrl ? 'on' : 'off'")
  && infinityCss.includes('[data-archive-wallpaper-image="on"] .gb-void-canvas { opacity: .52; }');
// v2.18.0: Configurações clean — linhas inúteis podadas e abas secundárias escondidas.
checks.settingsClean = infinityJs.includes('pruneSettingsRows') && infinityJs.includes('PRUNED_ROW_ACTIONS') && infinityJs.includes('gbRowHidden') && !infinityJs.includes('Detalhes de Natal') && !infinityJs.includes('gb-ap-account')
  && infinityCss.includes('[data-gb-row-hidden="1"]') && infinityCss.includes('[data-value="notifications"]') && infinityCss.includes('[data-value="browser"]');
// v2.19.4: fundo animado só tem Matrix (canvas) e Liso; aurora/estrelas/grade/ondas saíram.
const agentsSettingsSrc = fs.readFileSync(path.join(runtime, 'agents-settings.cjs'), 'utf8');
checks.bgFx = infinityJs.includes('BG_FX') && infinityJs.includes('data-bgfx') && infinityCss.includes('data-bgfx="matrix"')
  && ['matrix', 'none'].every(fx => infinityJs.includes("'" + fx + "'"))
  && !infinityJs.includes('ensureBgFxLayer') && !infinityJs.includes("'aurora', 'Aurora'") && !infinityJs.includes("'stars', 'Estrelas'") && !infinityJs.includes("'grid', 'Grade'") && !infinityJs.includes("'waves', 'Ondas'")
  && agentsSettingsSrc.includes("BG_FX = ['matrix', 'none']");
// v2.19.2: fundo animado "Liso" apaga tambem o halo de matriz e o brilho sob o composer;
// save de tema/fundo nao reverte mais no reload (overlay de pendencias + sync de settings).
checks.bgFxLiso = infinityJs.includes('bgFxCurrent') && infinityJs.includes("bgFxCurrent() === 'none'") && infinityJs.includes("bgFxCurrent() !== 'matrix'") && infinityJs.includes("'data-gb-bgfx'")
  && infinityCss.includes('[data-gb-bgfx="none"] :is(.gb-composer-halo-canvas, [data-slot="new-session-composer"]::after)');
checks.settingsSync = infinityJs.includes('let pendingPatch') && infinityJs.includes('function withPending') && infinityJs.includes('function clearPending') && infinityJs.includes('archive:settings-sync')
  && !infinityJs.includes('themeSaveTimer = setTimeout')
  && customJs.includes("addEventListener('archive:settings-sync'") && customJs.includes('if (result?.settings) apply(result.settings);');
// v2.19.4: Lite Mode removido; fundo animado só Matrix/Liso (sem camadas CSS .gb-bgfx);
// blur do papel de parede consertado; barra do composer sem o chip de proxy; scroll do
// chat mais leve (canvas pausam durante a rolagem, linhas fora da viewport não são pintadas,
// animação de mensagem não segura camada depois de terminar); update-check usa a rede do
// Chromium (proxy/certificados do Windows) com retry e mensagem com a causa real do erro.
const motionCss = fs.readFileSync(path.join(appOut, 'renderer', 'archive-motion.css'), 'utf8');
checks.liteModeRemoved = !customJs.includes('liteMode') && !infinityJs.includes('gbLite') && !infinityJs.includes('liteMode') && !infinityJs.includes('Lite Mode') && !infinityJs.includes('data-gb-lite')
  && !infinityCss.includes('data-gb-lite') && !agentsSettingsSrc.includes('liteMode');
checks.bgFxOnlyMatrixLiso = !infinityCss.includes('.gb-bgfx') && !infinityCss.includes('gb-bgfx-aurora') && !infinityCss.includes('gb-bgfx-stars') && !infinityCss.includes('gb-bgfx-grid') && !infinityCss.includes('gb-bgfx-wave')
  && !infinityCss.includes('data-bgfx="aurora"') && !infinityCss.includes('data-bgfx="stars"') && !infinityCss.includes('data-bgfx="grid"') && !infinityCss.includes('data-bgfx="waves"')
  && !infinityCss.includes('radial-gradient(ellipse 92% 72% at 50% 38%') && !infinityCss.includes('repeat(6, minmax(0, 1fr))');
checks.wallpaperBlurFix = customJs.includes("root.dataset.archiveWallpaperBlur = wallpaperBlur > 0 ? 'on' : 'off'")
  && customCss.includes('--archive-wallpaper-filter: saturate(1)')
  && customCss.includes('html[data-archive-wallpaper-blur="on"] #archive-wallpaper { filter: blur(var(--archive-wallpaper-blur)) var(--archive-wallpaper-filter, saturate(1)); }')
  && !customCss.includes('--archive-wallpaper-filter: none');
checks.toolbarClean = !customJs.includes('class="archive-proxy"')
  && customCss.includes('flex-wrap: nowrap; justify-content: space-between; gap: 6px;')
  && customCss.includes('.archive-tools-group-net { flex: 1 1 auto; justify-content: flex-start; }') && customCss.includes('.archive-tools-group-actions { flex: 0 1 auto; justify-content: flex-end; }')
  && infinityCss.includes('justify-content: space-between !important;') && infinityCss.includes('padding: 4px 8px !important;')
  && !infinityCss.includes('margin-right: auto !important;') && !infinityCss.includes('margin-left: auto !important;');
checks.scrollPerf = (infinityJs.match(/document\.addEventListener\('scroll', onScroll, \{ capture: true, passive: true \}\)/g) || []).length >= 2
  && infinityJs.includes('scrollTimer = setTimeout(() => { scrollTimer = 0; start(); }, 150)')
  && infinityJs.includes('scrollTimer = setTimeout(() => { scrollTimer = 0; resume(); }, 150)')
  && customCss.includes('[data-component="session-turn"] [data-timeline-row]') && customCss.includes('content-visibility: auto;') && customCss.includes('contain-intrinsic-size: auto 140px;')
  && motionCss.includes('animation: am-msg-in .28s var(--am-ease) backwards;')
  && customJs.includes('root.dataset.archiveWallpaperBlur');
checks.updaterNetworkFallback = updatesMain.includes('net.fetch') && updatesMain.includes('function describeFetchError') && updatesMain.includes('function networkFetch')
  && updatesMain.includes('UPDATE_RETRY_DELAY_MS') && updatesMain.includes('Falha de rede ao consultar ')
  && !updatesMain.includes('signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS)')
  && customJs.includes('Error invoking remote method') && customJs.includes("status.textContent = 'Falha ao verificar: ' + clean");
// v2.18.0: visualizador de tokens do chat — contexto/limite sempre visível (inclusive depois
// da compactação), último passo, sessão atual e histórico somado do PC via IPC.
checks.tokenViewer = customJs.includes('archive-token-pill') && customJs.includes('archive-token-panel') && customJs.includes('syncTokenViewer') && customJs.includes('api.usageHistory') && customJs.includes('archive-tk-ctx') && customJs.includes('Contexto na janela') && customJs.includes('Histórico do PC') && customJs.includes('Contexto compactado')
  && mainCustom.includes("ipcMain.handle('archive:usage-history'") && mainCustom.includes('readUsageHistory') && mainCustom.includes('DatabaseSync') && mainCustom.includes("ipcMain.handle('archive:context-usage'")
  && preloadIndex.includes('usageHistory:') && preloadIndex.includes("invoke('archive:usage-history'")
  && customCss.includes('.archive-token-panel') && customCss.includes('.archive-token-pill') && customCss.includes('.archive-tv-break')
  && infinityCss.includes('.archive-token-panel') && infinityCss.includes('.gb-v6-sb-footer > .archive-token-pill') && infinityCss.includes('.archive-token-pill[data-dock="sidebar"]')
  && !customJs.includes('bar.append(tokenPill)') && customJs.includes('vertical-tabs-footer') && customJs.includes('gb-v6-sb-footer') && customJs.includes('dockTokenPill()') && customJs.includes("pill.dataset.dock") && customCss.includes('.archive-token-pill[data-dock="sidebar"]') && customCss.includes('.archive-token-pill[data-dock="floating"]');
// v2.18.2: pilula acima de Configuracoes, efeitos/som em Aparencia, Sobre com marca
// Archive, ultimo acesso da visita anterior, force do fundo animado, update nativo podado
// e bolha do usuario preta pura no tema Ink.
checks.octoberPolish = customJs.includes("querySelector('[data-slot=\"vertical-tabs-mount\"] .gb-v6-sb-footer')")
  && infinityJs.includes('apRow(\'fx\',') && infinityJs.includes('data-gb-ap="sound-choose"') && infinityJs.includes('data-gb-ap-sound-name') && infinityJs.includes("key === 'fx'")
  && infinityJs.includes('window.ArchiveSound') && infinityJs.includes('ensureAboutPanel') && infinityJs.includes('gb-about-panel') && infinityJs.includes('appVersion')
  && !infinityJs.slice(infinityJs.indexOf('function aboutPanelHtml'), infinityJs.indexOf('async function fillAboutVersion')).toLowerCase().includes('opencode')
  && infinityJs.includes('LS_LAST_VISIT') && infinityJs.includes('previousVisit') && infinityJs.includes('formatLastLogin')
  && infinityJs.includes('syncFxForce') && infinityJs.includes('data-am') && infinityJs.includes("root.dataset.am = 'force'") && infinityJs.includes("addEventListener('archive:fx'")
  && infinityJs.includes("'settings-release-notes'") && infinityJs.includes("'settings-auto-check'") && infinityJs.includes("'settings-install-on-quit'") && infinityJs.includes("'settings-check-updates'") && infinityJs.includes("'settings-reload-from-server'")
  && /html\[data-archive-skin="infinity"\]\[data-gb-theme="ink"\] \[data-component="user-message"\] \[data-slot="user-message-text"\]\s*\{\s*background:\s*#000000\s*!important/.test(infinityCss)
  && infinityCss.includes('.settings-about-content') && infinityCss.includes('.gb-about-panel') && infinityCss.includes('.gb-about-logo')
  && customJs.includes('syncFxForce') === false && infinityJs.includes('window.addEventListener(\'archive:fx\'');
checks.octoberPolish = checks.octoberPolish && motionJs.includes("CustomEvent('archive:fx'");
checks.skillRouterPlugin = (() => {
  const { createFilter } = require(path.join(runtime, 'agents-filter.cjs'));
  const profile = path.join(tmp, 'router-profile');
  fs.mkdirSync(profile, { recursive: true });
  const input1 = { system: [{ type: 'text', text: 'base' }], messages: [] };
  createFilter(profile).filterRequest(input1);
  const injected = input1.system.length === 1 && input1.system[0].text.includes('[ARCHIVE-SKILL-ROUTER]') && input1.system[0].text.includes('skill_router_suggest') && input1.system[0].text.includes('skill_get');
  createFilter(profile).filterRequest(input1);
  const once = (input1.system[0].text.match(/\[ARCHIVE-SKILL-ROUTER\]/g) || []).length === 1;
  fs.writeFileSync(path.join(profile, 'archive-ui.json'), JSON.stringify({ instructionsEnabled: false }));
  const input2 = { system: [{ type: 'text', text: 'base' }], messages: [] };
  createFilter(profile).filterRequest(input2);
  const off = input2.system.length === 1 && input2.system[0].text === 'base';
  const empty = { system: [], messages: [] };
  createFilter(profile).filterRequest(empty);
  return injected && once && off && Array.isArray(empty.system) && empty.system.length === 0;
})();
checks.warpDefaultMethod = freshSettings.read().ipMethod === 'auto' && fs.readFileSync(path.join(runtime, 'agents-settings.cjs'), 'utf8').includes("IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'auto'") && fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8').includes("ipMethod: 'auto'") && !fs.readFileSync(path.join(runtime, 'agents-settings.cjs'), 'utf8').includes('torPath') && !fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8').includes('tor.cjs') && !fs.existsSync(path.join(runtime, 'tor.cjs')) && !fs.existsSync(path.join(runtime, 'proxifier.cjs'));
// v2.19.6: 22 agentes de etapa (devops, qa-testes, documentador novos) e seed de queima
// de tokens no opencode.json do perfil (tool_output/compaction), so quando a chave nao existe.
checks.stageAgents22 = (() => {
  const p = require(path.join(runtime, 'paths.cjs'));
  return Array.isArray(p.STAGE_AGENTS) && p.STAGE_AGENTS.length === 22 && ['devops', 'qa-testes', 'documentador'].every(n => p.STAGE_AGENTS.includes(n));
})();
checks.tokenBurnSeed = (() => {
  if (!cleanConfig.tool_output || cleanConfig.tool_output.max_lines !== 400 || cleanConfig.tool_output.max_bytes !== 16384) return false;
  if (!cleanConfig.compaction || cleanConfig.compaction.buffer !== '30%' || cleanConfig.compaction.auto !== true || cleanConfig.compaction.background !== true) return false;
  const root = path.join(tmp, 'token-burn-override');
  const p = resolvePaths({ home: root, appData: path.join(root, 'Roaming'), install, profile: path.join(root, 'profile'), config: path.join(root, 'config'), seedConfig: path.join(root, 'sem-seed') });
  fs.mkdirSync(p.config, { recursive: true });
  fs.writeFileSync(path.join(p.config, 'opencode.json'), JSON.stringify({ tool_output: { max_lines: 77 }, compaction: { buffer: '10%' } }, null, 2));
  initialize(p);
  const cfg = JSON.parse(fs.readFileSync(path.join(p.config, 'opencode.json'), 'utf8'));
  return cfg.tool_output.max_lines === 77 && cfg.tool_output.max_bytes === undefined && cfg.compaction.buffer === '10%' && cfg.compaction.background === undefined;
})();
checks.skillsIndex = (() => {
  const indexFile = path.join(runtime, 'defaults', 'skills-index.json');
  if (!fs.existsSync(indexFile)) return false;
  const indexData = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const listed = skillsLib.loadSkills();
  const sample = listed.find(s => s.id === 'frontend-design');
  return indexData.version === 1 && Array.isArray(indexData.skills) && indexData.skills.length >= 140
    && skillsLib.skillsIndexFile() === indexFile
    && Array.isArray(listed) && listed.length >= indexData.skills.length
    && !!sample && typeof sample.name === 'string' && sample.name.length > 0 && typeof sample.description === 'string' && sample.description.length > 0
    && typeof sample.text === 'string' && sample.text.length > 100;
})();
const jailbreakAssets = fs.existsSync(path.join(runtime, 'defaults', 'jailbreaks')) ? fs.readdirSync(path.join(runtime, 'defaults', 'jailbreaks')).filter(n => n.endsWith('.txt')) : [];
checks.jailbreakAssets = jailbreakAssets.length >= 2 && jailbreakAssets.every(name => fs.statSync(path.join(runtime, 'defaults', 'jailbreaks', name)).size > 100);
checks.brandTitle = indexText.includes('prod:`Archive Code`') && indexText.includes('title:`Archive Code`') && !OLD_BRAND_RE.test(indexHtml) && indexHtml.includes('Archive Code');
checks.brandRenderer = customJs.includes('ARCHIVE') && customJs.includes('Archive Code') && !OLD_BRAND_RE.test(customJs);
checks.brandI18n = rendererMain.includes('Archive') && rendererBr.includes('Archive') && !OLD_BRAND_RE.test(rendererMain) && !OLD_BRAND_RE.test(rendererBr);

// WARP v2: rotacao real por IP com estrategias, blacklist de IP queimado e sonda diagnostica (nunca bloqueia).
const warpSource = fs.readFileSync(path.join(runtime, 'warp.cjs'), 'utf8');
checks.warpIpOnly = !/account-limit|ResetAt|formatDuration|Cota gratis da conta/.test(warpSource) && warpSource.includes('rotate-keys') && warpSource.includes('warp-burned.json') && warpSource.includes("reason: 'rate-limit'") && warpSource.includes("Message: 'IP novo verificado'") && warpSource.includes('async function status') && warpSource.includes('function useSystem') && warpSource.includes('Internet normal ativada') && warpSource.includes("{ name: 'registration' }") && !warpSource.includes("['registration', 'delete']") && warpSource.includes("['registration', 'new']") && warpSource.includes('createRegistration') && warpSource.includes('isMissingRegistration') && warpSource.includes('registrationError');
// v2.19.0: Internet normal em modo proxy mantem o WARP conectado (o relay local sai direto),
// registro de IPs bons (seen 6h, burned 12h) e sonda sempre diagnostica.
checks.warpGoodIps = warpSource.includes('fora do WARP.') && warpSource.includes('warpProxyPort') && warpSource.includes('traceViaProxy') && warpSource.includes('parseTraceFields')
  && warpSource.includes('RECENT_MS') && warpSource.includes('BURN_MS') && warpSource.includes('state.burned.push') && warpSource.includes('rememberSeen(state, probedIp');
const warpLib = require(path.join(runtime, 'warp.cjs'));
function makeWarpEnv({ initialIp = '104.28.197.1', pool = ['104.28.197.2', '104.28.197.3', '104.28.197.4'], endpointIp = '104.28.197.99', probe = null, proxyPort = 0 } = {}) {
  let connected = true;
  let ip = initialIp;
  let mode = 'none';
  let poolIndex = 0;
  let endpointCount = 0;
  let clock = Date.parse('2026-12-21T23:00:00Z');
  const calls = [];
  const probes = [];
  let callsAtProbe = null;
  const command = async list => {
    const key = list.join(' ');
    calls.push(key);
    if (key === 'status') return connected ? 'Status update: Connected' : 'Status update: Disconnected';
    if (key === 'disconnect') { connected = false; return ''; }
    if (key === 'connect') {
      connected = true;
      if (mode === 'endpoint') { endpointCount++; ip = endpointIp; }
      else if (mode === 'hold') { /* mantem o IP atual */ }
      else { ip = pool[Math.min(poolIndex, pool.length - 1)]; poolIndex++; }
      return '';
    }
    if (key === 'tunnel rotate-keys') { mode = 'none'; return 'Success'; }
    if (key.startsWith('tunnel endpoint set ')) { mode = 'endpoint'; return 'Success'; }
    if (key === 'tunnel endpoint reset') { mode = 'none'; return 'Success'; }
    if (key === 'settings') return proxyPort ? 'Mode: WarpProxy on port ' + proxyPort : 'Mode: Warp';
    return '';
  };
  const request = async (url) => {
    if (String(url).includes('cloudflare.com')) {
      return { ok: true, status: 200, text: async () => 'fl=1\nwarp=on\nip=' + ip + '\n' };
    }
    throw new Error('request inesperado: ' + url);
  };
  const probeFn = async ({ ip: probedIp }) => {
    probes.push(probedIp);
    callsAtProbe = calls.slice();
    return probe ? probe(probedIp, probes.length) : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 };
  };
  return {
    command, request, probeFn, calls, probes,
    now: () => clock,
    advance: ms => { clock += ms; },
    setIp: value => { ip = value; },
    get ip() { return ip; },
    get connected() { return connected; },
    get callsAtProbe() { return callsAtProbe; }
  };
}

async function warpTests() {
  const warpChecks = {};
  const mk = name => path.join(tmp, 'warp-' + name);
  const sleep = async () => {};

  // 1) Rotaciona de verdade: reconnect devolve o mesmo IP, rotate-keys entrega IP novo e a sonda aprova.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.10', '104.28.197.11'] });
    const profile = mk('ok');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, credential: { access: 'tok', org: 'org' }, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.rotateOk = r.Reason === 'ok' && r.Address === '104.28.197.10' && r.Changed === true && r.PreviousAddress === '104.28.197.1' && r.Strategy === 'rotate-keys' && r.Attempts === 2 && env.probes.length === 1 && env.probes[0] === '104.28.197.10' && saved.lastAddress === '104.28.197.10' && env.connected === true && r.Message === 'IP novo verificado';
  }
  // 2) 429 (inclusive FreeUsageLimitError) na sonda e so diagnostico: o IP novo e entregue, a troca nao para,
  //    o motivo fica registrado em seen e a proxima rotacao entrega outro IP sem cache de conta nem reset.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.20', '104.28.197.21'],
      probe: async (ip, n) => n === 1
        ? { ok: false, status: 429, reason: 'rate-limit', type: 'FreeUsageLimitError', message: 'free usage limit', retryAfter: 4200 }
        : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 }
    });
    const profile = mk('limit');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r1 = await ctrl.rotate();
    const saved1 = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    const st = await ctrl.status();
    env.advance(60000);
    const r2 = await ctrl.rotate();
    warpChecks.rateLimitDoesNotBlock = r1.Reason === 'ok' && r1.Address === '104.28.197.20' && r1.Changed === true && r1.Attempts === 1
      && r1.Probe?.Reason === 'rate-limit' && r1.Probe?.Type === 'FreeUsageLimitError' && r1.Probe?.RetryAfter === 4200
      && saved1.seen.some(s => s.ip === '104.28.197.20' && s.reason === 'rate-limit') && saved1.lastAddress === '104.28.197.20' && !('account' in saved1) && !('ResetAt' in saved1) && !('ResetAt' in r1)
      && st.Address === '104.28.197.20' && st.Reason === '' && st.Mode === 'warp' && st.Connected === true && !('ResetAt' in st)
      && r2.Reason === 'ok' && r2.Address === '104.28.197.21' && r2.PreviousAddress === '104.28.197.20' && r2.Changed === true && r2.Attempts === 1
      && env.probes.join(',') === '104.28.197.20,104.28.197.21';
  }
  // 3) Prefixo marcado como queimado no estado e pulado: o primeiro IP novo (.30) cai no
  //    prefixo queimado e a estrategia seguinte entrega .31; a sonda so ve o IP entregue.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.30', '104.28.197.31'] });
    const profile = mk('burn');
    fs.mkdirSync(profile, { recursive: true });
    const at = new Date(env.now()).toISOString();
    fs.writeFileSync(path.join(profile, 'warp-burned.json'), JSON.stringify({ seen: [], burned: [{ ip: '104.28.197.30', at }], lastAddress: '104.28.197.1', updatedAt: at }));
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.burnedPrefixSkipped = r.Reason === 'ok' && r.Address === '104.28.197.31' && r.PreviousAddress === '104.28.197.1' && r.Changed === true && r.Attempts === 2 && r.Strategy === 'rotate-keys' && r.Message === 'IP novo verificado'
      && env.probes.length === 1 && env.probes[0] === '104.28.197.31' && env.connected === true
      && saved.lastAddress === '104.28.197.31' && saved.seen.some(s => s.ip === '104.28.197.31');
  }
  // 4) Endpoint alternativo: seta o endpoint, reconecta uma vez, sonda o IP novo e reseta o
  //    endpoint antes de entregar; o endpoint seguinte nunca e tocado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.40' });
    const profile = mk('endpoint');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn, credential: { access: 'tok', org: 'org' } });
    const r = await ctrl.rotate();
    const atProbe = env.callsAtProbe || [];
    const lastEndpointCall = atProbe.filter(c => c.startsWith('tunnel endpoint')).pop();
    warpChecks.endpointFresh = r.Reason === 'ok' && r.Address === '104.28.197.40' && r.Strategy === 'endpoint:162.159.198.3:443' && r.Attempts === 4
      && lastEndpointCall === 'tunnel endpoint reset' && env.probes[0] === '104.28.197.40' && env.calls.filter(c => c === 'tunnel endpoint reset').length === 1
      && env.connected === true && !env.calls.includes('tunnel endpoint set 162.159.198.4:443');
  }
  // 5) Todos os IPs no mesmo prefixo do atual: nenhuma estrategia muda o prefixo, as duas
  //    rodadas rodam, endpoints sao resetados e o retorno e 'unchanged' (nunca 'ok') com
  //    Changed false — o chamador insiste em vez de mandar a continuacao pelo IP queimado.
  //    Chamar de novo roda outra vez (sem cooldown) e continua 'unchanged'.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.1' });
    const profile = mk('allsame');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn });
    const r = await ctrl.rotate();
    const sets = env.calls.filter(c => c.startsWith('tunnel endpoint set ')).length;
    const resets = env.calls.filter(c => c === 'tunnel endpoint reset').length;
    warpChecks.allSameUnchanged = r.Reason === 'unchanged' && r.Connected === true && r.Changed === false && r.Address === '104.28.197.1' && r.PreviousAddress === '104.28.197.1'
      && r.Attempts === 10 && r.Probe === null && env.probes.length === 0 && sets === 4 && resets === 4
      && env.calls[env.calls.length - 1] !== 'tunnel endpoint set 162.159.198.4:443' && env.connected === true
      && /^WARP reconectou; IP atual: 104\.28\.197\.1$/.test(r.Message) && !/Nenhum IP novo|não foi possível|ip-burned/i.test(r.Message);
    const callsBefore = env.calls.length;
    const again = await ctrl.rotate();
    warpChecks.noCooldownOnUnchanged = again.Cooldown === undefined && again.Reason === 'unchanged' && again.Changed === false && again.Attempts === 10 && env.calls.length > callsBefore;
  }
  // 6) Credencial recusada: o IP novo e entregue e a sonda fica registrada como auth no diagnostico.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.50'],
      probe: async () => ({ ok: false, status: 401, reason: 'auth', type: 'authentication_error', message: 'invalid token', retryAfter: 0 })
    });
    const profile = mk('auth');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.authDiagnostic = r.Reason === 'ok' && r.Address === '104.28.197.50' && r.Attempts === 1 && env.probes.length === 1
      && r.Probe?.Reason === 'auth' && r.Probe?.Status === 401 && saved.seen.some(s => s.ip === '104.28.197.50' && s.reason === 'auth');
  }
  // 7) defaultProbe: classifica 200/429 FreeUsage/429 comum/401/rede/sem credencial.
  {
    const mkResp = (status, body, retry = '') => ({ ok: status >= 200 && status < 300, status, headers: { get: name => name === 'retry-after' ? retry : null }, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
    const cred = { access: 'tok', org: 'org' };
    const ok = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(200, { id: 'x' }) });
    const limit = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'FreeUsageLimitError', message: 'free limit' } }, '4321') });
    const rate = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'rate_limit_exceeded', message: 'too many' } }, '30') });
    const auth = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(401, { error: { type: 'authentication_error', message: 'bad' } }) });
    const net = await warpLib.defaultProbe({ credential: cred, request: async () => { throw new Error('ECONNRESET'); } });
    const none = await warpLib.defaultProbe({ credential: null, request: async () => mkResp(200, {}) });
    warpChecks.probeClassify = ok.reason === 'ok' && ok.ok === true && limit.reason === 'rate-limit' && limit.ok === false && limit.type === 'FreeUsageLimitError' && limit.retryAfter === 4321 && rate.reason === 'rate-limit' && rate.retryAfter === 30 && auth.reason === 'auth' && auth.ok === false && net.reason === 'network' && net.ok === false && none.reason === 'no-credential' && none.ok === false;
  }
  // 8) Leitura da credencial OAuth na tabela credential do opencode.db (sem revelar o token).
  {
    let credOk = false;
    try {
      const profile = mk('cred');
      const dir = path.join(profile, 'xdg', 'data', 'opencode');
      fs.mkdirSync(dir, { recursive: true });
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(path.join(dir, 'opencode.db'));
      db.exec('create table credential (id text, integration_id text, active integer, value text)');
      const ins = db.prepare('insert into credential values (?,?,?,?)');
      ins.run('old', 'opencode', 0, JSON.stringify({ access: 'velho', orgID: 'org-old' }));
      ins.run('new', 'opencode', 1, JSON.stringify({ access: 'tok-teste', orgID: 'org-teste', email: 'a@b.c' }));
      db.close();
      const cred = warpLib.readCredential(profile);
      credOk = !!cred && cred.access === 'tok-teste' && cred.org === 'org-teste';
    } catch (error) { credOk = false; }
    warpChecks.readCredential = credOk;
  }
  // 9) Internet normal: desconecta o WARP de verdade em modo tunel E em modo proxy
  //    (WarpProxy on port N) para o cliente nao disputar a rota com Kaspersky/outras VPNs;
  //    clearSystemMode tira o systemMode quando o operador volta a escolher o metodo WARP.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1' });
    const profile = mk('system');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.useSystem();
    warpChecks.useSystem = r.Mode === 'system' && r.Connected === false && r.Busy === false && r.Message === 'Internet normal ativada. O tráfego sai direto, fora do WARP.' && env.connected === false && env.calls.includes('disconnect') && ctrl.systemMode() === true;
    const proxyEnv = makeWarpEnv({ initialIp: '104.28.197.2', proxyPort: 40000 });
    const proxyProfile = mk('system-proxy');
    const proxyCtrl = warpLib.createController({ command: proxyEnv.command, sleep, request: proxyEnv.request, now: proxyEnv.now, profile: proxyProfile, probe: proxyEnv.probeFn });
    const rp = await proxyCtrl.useSystem();
    const stp = await proxyCtrl.status();
    warpChecks.useSystemProxy = rp.Mode === 'system' && rp.Method === 'warp' && rp.Connected === false && rp.Busy === false && rp.Address === '104.28.197.2'
      && /fora do WARP\.$/.test(rp.Message) && proxyEnv.connected === false && proxyEnv.calls.includes('disconnect') && proxyCtrl.systemMode() === true
      && stp.Mode === 'system' && stp.Connected === false && stp.Address === '104.28.197.2' && /fora do WARP\.$/.test(stp.Message);
    const cleared = proxyCtrl.clearSystemMode();
    warpChecks.clearSystemMode = cleared === true && proxyCtrl.systemMode() === false && proxyCtrl.clearSystemMode() === false
      && ctrl.systemMode() === true;
  }
  // 10) Metodo por comando proprio: roda ipCommand, confirma o IP novo pela sonda, roda
  //     ipRestore e registra o IP no estado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.60' });
    const ran = [];
    const profile = mk('custom');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'meu-rotador --next', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); if (line === 'meu-rotador --next') env.setIp('104.28.197.61'); return ''; }
    });
    const st = await ctrl.status();
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.customOk = st.Mode === 'custom' && st.Method === 'custom'
      && r.Reason === 'ok' && r.Method === 'custom' && r.Mode === 'custom' && r.Strategy === 'custom' && r.Address === '104.28.197.61' && r.PreviousAddress === '104.28.197.60' && r.Changed === true && r.Message === 'IP novo verificado'
      && ran.length === 2 && ran[0][0] === 'meu-rotador --next' && ran[0][1] === 120000 && ran[1][0] === 'restaurar-rede' && ran[1][1] === 60000
      && saved.lastAddress === '104.28.197.61' && saved.seen.some(s => s.ip === '104.28.197.61' && s.reason === 'ok');
  }
  // 11) Comando proprio: sem comando, comando que falha, comando que nao muda o IP e sem rede.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.70' });
    const profile = mk('custom-err');
    const base = { command: env.command, sleep, request: env.request, now: env.now, profile };
    const none = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: '', ipRestore: '' } }).rotate();
    const failed = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: 'falha' }, runCommand: async () => { throw Error('saiu 1'); } }).rotate();
    const unchanged = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => ''
    }).rotate();
    const offline = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => '',
      request: async () => { throw Error('offline'); }
    }).rotate();
    warpChecks.customErrors = none.Reason === 'no-command' && none.Attempts === 0 && none.Changed === false && /Nenhum comando/.test(none.Message)
      && failed.Reason === 'command-failed' && failed.Attempts === 1 && /saiu 1/.test(failed.Message)
      && unchanged.Reason === 'unchanged' && unchanged.Attempts === 1 && unchanged.Changed === false && unchanged.Address === '104.28.197.70' && /mesmo/.test(unchanged.Message)
      && offline.Reason === 'network' && offline.Address === '' && /não confirmou/.test(offline.Message);
  }
  // 12) Internet normal no metodo por comando: roda ipRestore; sem ipRestore, explica o que falta.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.80' });
    const ran = [];
    const profile = mk('custom-sys');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); }
    });
    const r = await ctrl.useSystem();
    const noRestore = await warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile: mk('custom-sys2'), ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: '' } }).useSystem();
    warpChecks.customSystem = r.Mode === 'system' && r.Method === 'custom' && r.Connected === false && r.Reason === 'ok' && r.Message === 'Internet normal restaurada pelo comando configurado.'
      && ran.length === 1 && ran[0][0] === 'restaurar-rede' && ran[0][1] === 120000
      && noRestore.Reason === 'no-command' && noRestore.Mode === 'system' && /restauração/.test(noRestore.Message);
  }
  const networkLib = require(path.join(runtime, 'network.cjs'));
  // 13) leaveWarp: derruba o cliente WARP (mesmo conectado em proxy), espera desconectar
  //     e deixa o relay local em 'direct' para a VPN/comando proprio sair sem o tunel.
  {
    const calls = [];
    let connected = true;
    const originalRun = warpLib.run;
    warpLib.run = async args => {
      const key = args.join(' ');
      calls.push(key);
      if (key === 'status') return connected ? 'Status update: Connected' : 'Status update: Disconnected';
      if (key === 'disconnect') { connected = false; return ''; }
      return '';
    };
    let left;
    let already;
    try {
      left = await networkLib.leaveWarp();
      already = await networkLib.leaveWarp();
    } finally {
      warpLib.run = originalRun;
    }
    const relay = networkLib.relayInfo();
    const disconnectCalls = calls.filter(c => c === 'disconnect').length;
    warpChecks.leaveWarp = left.disconnected === true && left.relay === 'direct' && connected === false && disconnectCalls === 1
      && already.disconnected === true && calls.filter(c => c === 'status').length >= 3 && relay.mode === 'direct';
  }
  // 14) v2.19.2 Internet normal vence ordem atrasada de WARP: durante a troca e depois dela
  //     o relay fica em 'direct' (nunca 502), ensureWarpProxyMode aborta sem tocar no relay.
  {
    const profile = mk('net-system');
    fs.mkdirSync(profile, { recursive: true });
    const cfgDir = path.join(tmp, 'net-system-config');
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(path.join(cfgDir, 'archive-ui.json'), JSON.stringify({ ipMethod: 'warp' }));
    const stateFile = path.join(profile, 'warp-burned.json');
    const writeState = systemMode => fs.writeFileSync(stateFile, JSON.stringify({ seen: [], burned: [], lastAddress: '', systemMode, updatedAt: new Date().toISOString() }));
    writeState(false);
    const originalCreate = warpLib.createController;
    let relaySeenDuringDisconnect = '';
    let fakeConnected = true;
    warpLib.createController = () => ({
      systemMode: () => { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')).systemMode === true; } catch { return false; } },
      useSystem: async () => {
        fakeConnected = false;
        // Ordem atrasada de outro processo (boot/daemon) chega no meio da troca.
        networkLib.setRelayMode('warp', 40000);
        relaySeenDuringDisconnect = networkLib.relayInfo().mode;
        writeState(true);
        return { Mode: 'system', Method: 'warp', Connected: false, Busy: false, Address: '', PreviousAddress: '', Changed: false, Reason: '', Message: 'Internet normal ativada. O tráfego sai direto, fora do WARP.' };
      },
      clearSystemMode: () => { writeState(false); return true; },
      status: async () => ({ Mode: 'system', Method: 'warp', Connected: false, Busy: false, Message: '' })
    });
    try {
      networkLib.configure(profile, { config: cfgDir });
      networkLib.setRelayMode('warp', 40000);
      const before = networkLib.relayInfo().mode;
      const r = await networkLib.useSystem();
      const after = networkLib.relayInfo();
      networkLib.setRelayMode('warp', 40000);
      const late = networkLib.relayInfo();
      const blockedCalls = [];
      const port = await networkLib.ensureWarpProxyMode({
        run: async args => { blockedCalls.push(args.join(' ')); return ''; },
        connected: async () => true, waitConnected: async () => true, waitPort: async () => true
      });
      const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      warpChecks.internetNormalWins = before === 'warp' && r.Mode === 'system' && r.Connected === false
        && relaySeenDuringDisconnect === 'direct' && after.mode === 'direct' && late.mode === 'direct'
        && port === 0 && blockedCalls.length === 0 && saved.systemMode === true && fakeConnected === false;
    } finally {
      warpLib.createController = originalCreate;
    }
  }
  warpChecks.exports = !('formatDuration' in warpLib) && typeof warpLib.createController === 'function' && typeof warpLib.defaultProbe === 'function' && typeof warpLib.readCredential === 'function' && typeof warpLib.rotate === 'function' && typeof warpLib.status === 'function' && typeof warpLib.useSystem === 'function' && typeof warpLib.trace === 'function'
    && typeof warpLib.traceViaProxy === 'function' && typeof warpLib.parseTraceFields === 'function' && typeof warpLib.systemMode === 'function' && typeof warpLib.setSystemMode === 'function' && typeof warpLib.clearSystemMode === 'function' && typeof networkLib.isSystemMode === 'function'
    && typeof networkLib.leaveWarp === 'function' && typeof networkLib.ensureWarpDisconnected === 'function' && typeof networkLib.clearSystemMode === 'function' && typeof networkLib.leavePsiphon === 'function' && typeof networkLib.ensurePsiphonProxyMode === 'function'
    && typeof warpLib.ipPrefix === 'function' && typeof warpLib.isFreshIp === 'function'
    && warpLib.ipPrefix('2a09:bac5:f88:3cd::61:28b') === '2a09:bac5:f88:3cd'
    && warpLib.isFreshIp('2a09:bac5:f8b:274b::3ea:20', '2a09:bac5:f88:3cd::61:28b') === true
    && warpLib.isFreshIp('2a09:bac5:f88:3cd::9999', '2a09:bac5:f88:3cd::61:28b') === false
    && warpLib.isFreshIp('104.28.197.10', '104.28.197.1') === true
    && warpLib.isFreshIp('104.28.197.1', '104.28.197.1') === false
    && typeof warpLib.runShell === 'function' && Array.isArray(warpLib.IP_METHODS) && warpLib.IP_METHODS.join(',') === 'auto,warp,psiphon,custom'
    && typeof networkLib.prepare === 'function' && typeof networkLib.rotate === 'function' && typeof networkLib.status === 'function' && typeof networkLib.useSystem === 'function' && typeof networkLib.configure === 'function' && typeof networkLib.readIpOptions === 'function'
    && warpLib.PROBE_MODEL === 'deepseek-v4.1-flash-free' && warpLib.GATEWAY_URL === 'https://opencode.ai/inference/openai/v1/chat/completions' && Array.isArray(warpLib.ROTATION_ENDPOINTS) && warpLib.ROTATION_ENDPOINTS.length >= 7;
  return warpChecks;
}

async function gatewayTests() {
  const out = {};
  const gateway = require(path.join(runtime, 'gateway.cjs'));
  const http = require('node:http');
  out.configDefault = JSON.stringify(gateway.normalizeConfig(null)) === JSON.stringify({ enabled: false, port: 4199 });
  out.configInvalid = gateway.normalizeConfig({ enabled: true, port: 80 }).port === 4199
    && gateway.normalizeConfig({ enabled: 'yes', port: 5000 }).enabled === false
    && gateway.normalizeConfig({ enabled: true, port: 65535 }).enabled === true;
  const catalog = [
    { id: 'deepseek-x', modelID: 'deepseek-x', providerID: 'opencode', type: 'chat', enabled: true, name: 'DeepSeek X', variants: [{ id: 'low' }, { id: 'high' }] },
    { id: 'alpha', modelID: 'alpha', providerID: 'vendor', type: 'chat', variants: [] },
    { id: 'off', modelID: 'off', providerID: 'opencode', type: 'chat', enabled: false },
    { id: 'embed', modelID: 'embed', providerID: 'opencode', type: 'embedding' }
  ];
  const chats = gateway.chatModels(catalog);
  out.chatModels = chats.length === 2 && chats[0].id === 'deepseek-x' && chats[1].id === 'alpha';
  const resolved = gateway.resolveModel(chats, 'opencode/deepseek-x');
  out.resolveDefaultVariant = resolved.ref.id === 'deepseek-x' && resolved.ref.providerID === 'opencode' && resolved.ref.variant === 'low' && resolved.id === 'opencode/deepseek-x';
  const explicit = gateway.resolveModel(chats, 'opencode/deepseek-x:high');
  out.resolveExplicitVariant = explicit.ref.variant === 'high' && explicit.variant === 'high';
  const bare = gateway.resolveModel(chats, 'deepseek-x');
  out.resolveBare = bare.id === 'opencode/deepseek-x' && bare.ref.variant === 'low';
  let unknown = false;
  try { gateway.resolveModel(chats, 'nope/model'); } catch (error) { unknown = error.status === 404 && error.code === 'model_not_found'; }
  out.resolveUnknown = unknown;
  let badVariant = false;
  try { gateway.resolveModel(chats, 'opencode/deepseek-x:ultra'); } catch (error) { badVariant = error.status === 404 && error.code === 'model_not_found'; }
  out.resolveBadVariant = badVariant;
  out.buildPromptSingle = gateway.buildPrompt([{ role: 'user', content: 'oi' }]) === 'oi';
  const multi = gateway.buildPrompt([{ role: 'system', content: 'seja breve' }, { role: 'user', content: 'oi' }, { role: 'assistant', content: 'olá' }, { role: 'user', content: 'tudo bem?' }]);
  out.buildPromptMulti = multi === 'System: seja breve\n\nUser: oi\n\nAssistant: olá\n\nUser: tudo bem?\n\nAssistant:';
  const parsed = gateway.parseMessages({ messages: [{ role: 'developer', content: 'x' }, { role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'image_url', image_url: {} }, { type: 'text', text: 'b' }] }] });
  out.parseMessages = parsed.length === 2 && parsed[0].role === 'system' && parsed[1].content === 'ab';
  let emptyMessages = false;
  try { gateway.parseMessages({ messages: [] }); } catch (error) { emptyMessages = error.status === 400 && error.code === 'invalid_messages'; }
  out.parseMessagesEmpty = emptyMessages;
  const freePort = () => new Promise((resolve, reject) => {
    const probe = http.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => { const p = probe.address().port; probe.close(() => resolve(p)); });
  });
  const port = await freePort();
  const calls = [];
  let mode = 'ok';
  const fakeRequest = async (method, route, body) => {
    calls.push({ method, route, body });
    if (route === '/api/model') return { status: 200, data: { location: {}, data: catalog } };
    if (route === '/api/experimental/generate/text') {
      if (mode === 'rate') return { status: 502, data: { _tag: 'ProviderRequestError', providerID: 'opencode', reason: 'rate_limit', message: 'Free usage limit reached', status: 429 } };
      if (mode === 'model') return { status: 404, data: { _tag: 'ModelNotFoundError', message: 'Model not found' } };
      if (mode === 'offline') return { status: 0, data: { message: 'serviço fora' } };
      return { status: 200, data: { data: { text: 'resposta: ' + body.prompt.slice(0, 24) } } };
    }
    return { status: 404, data: { message: 'sem rota' } };
  };
  let stored = null;
  const gw = gateway.createGateway({ request: fakeRequest, loadConfig: () => ({ enabled: false, port }), storeConfig: value => { stored = value; } });
  const base = 'http://127.0.0.1:' + port;
  const API = 'Bearer archive-local';
  // v2.19.0: gateway local exige Authorization: Bearer archive-local e Host loopback.
  out.authDirect = gateway.authorized({ headers: { authorization: 'Bearer archive-local' } }) === true
    && gateway.authorized({ headers: { authorization: 'Bearer outro' } }) === false
    && gateway.authorized({ headers: { authorization: 'Bearer archive-loca' } }) === false
    && gateway.authorized({ headers: { authorization: 'Basic archive-local' } }) === false
    && gateway.authorized({ headers: {} }) === false;
  out.hostDirect = gateway.hostAllowed({ headers: { host: '127.0.0.1:' + port } }, port) === true
    && gateway.hostAllowed({ headers: { host: 'localhost:' + port } }, port) === true
    && gateway.hostAllowed({ headers: { host: '127.0.0.1:1' } }, port) === false
    && gateway.hostAllowed({ headers: { host: 'evil.example' } }, port) === false
    && gateway.hostAllowed({ headers: {} }, port) === false;
  const call = async (method, route, body, headers) => {
    const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', Authorization: API, ...(headers || {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: response.status, text, json, contentType: response.headers.get('content-type') || '' };
  };
  try {
    await gw.configure({ enabled: true });
    out.configureStart = stored && stored.enabled === true && stored.port === port && gw.status().running === true && gw.status().baseURL === 'http://127.0.0.1:' + port + '/v1' && gw.status().apiKey === 'archive-local';
    const health = await call('GET', '/health');
    out.health = health.status === 200 && health.json && health.json.ok === true;
    const options = await fetch(base + '/v1/models', { method: 'OPTIONS' });
    out.cors = options.status === 204 && options.headers.get('access-control-allow-origin') === '*';
    const noAuth = await fetch(base + '/v1/models');
    const noAuthJson = await noAuth.json();
    out.authRequired = noAuth.status === 401 && noAuthJson.error && noAuthJson.error.code === 'invalid_api_key';
    const wrongAuth = await fetch(base + '/v1/models', { headers: { Authorization: 'Bearer errado' } });
    const wrongAuthJson = await wrongAuth.json();
    out.authWrong = wrongAuth.status === 401 && wrongAuthJson.error && wrongAuthJson.error.code === 'invalid_api_key';
    const badHost = await new Promise(resolve => {
      const req = http.request({ host: '127.0.0.1', port, path: '/health', method: 'GET', headers: { Host: 'evil.example' } }, res => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { text += chunk; });
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(text); } catch {}
          resolve({ status: res.statusCode, json });
        });
      });
      req.on('error', () => resolve({ status: 0, json: null }));
      req.end();
    });
    out.hostRejected = badHost.status === 403 && badHost.json && badHost.json.error && badHost.json.error.code === 'forbidden_host';
    const models = await call('GET', '/v1/models');
    out.models = models.status === 200 && models.json && models.json.object === 'list' && models.json.data.length === 2
      && models.json.data[0].id === 'opencode/deepseek-x' && models.json.data[0].owned_by === 'opencode' && models.json.data[0].object === 'model'
      && models.json.data[1].id === 'vendor/alpha';
    const chat = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'diga oi' }] });
    const lastGenerate = calls.filter(item => item.route === '/api/experimental/generate/text').pop();
    out.chat = chat.status === 200 && chat.json && chat.json.object === 'chat.completion' && chat.json.model === 'opencode/deepseek-x'
      && chat.json.choices[0].message.role === 'assistant' && chat.json.choices[0].message.content === 'resposta: diga oi' && chat.json.choices[0].finish_reason === 'stop'
      && chat.json.id.startsWith('chatcmpl-') && lastGenerate && lastGenerate.body.prompt === 'diga oi'
      && lastGenerate.body.model.id === 'deepseek-x' && lastGenerate.body.model.providerID === 'opencode' && lastGenerate.body.model.variant === 'low';
    const chatMulti = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x:high', messages: [{ role: 'system', content: 'seja breve' }, { role: 'user', content: 'oi' }] });
    const multiGenerate = calls.filter(item => item.route === '/api/experimental/generate/text').pop();
    out.chatMulti = chatMulti.status === 200 && multiGenerate.body.prompt === 'System: seja breve\n\nUser: oi\n\nAssistant:' && multiGenerate.body.model.variant === 'high';
    const streamed = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', stream: true, messages: [{ role: 'user', content: 'diga oi' }] });
    out.chatStream = streamed.status === 200 && streamed.contentType.startsWith('text/event-stream')
      && streamed.text.includes('"object":"chat.completion.chunk"') && streamed.text.includes('"content":"resposta: diga oi"')
      && streamed.text.includes('"finish_reason":"stop"') && streamed.text.includes('data: [DONE]');
    const legacy = await call('POST', '/v1/completions', { model: 'alpha', prompt: 'abc' });
    out.completion = legacy.status === 200 && legacy.json && legacy.json.object === 'text_completion' && legacy.json.model === 'vendor/alpha'
      && legacy.json.choices[0].text === 'resposta: abc' && legacy.json.choices[0].finish_reason === 'stop';
    const missing = await call('POST', '/v1/chat/completions', { model: 'nope/model', messages: [{ role: 'user', content: 'oi' }] });
    out.unknownModel = missing.status === 404 && missing.json && missing.json.error.code === 'model_not_found' && missing.json.error.type === 'invalid_request_error';
    const noMessages = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [] });
    out.invalidMessages = noMessages.status === 400 && noMessages.json.error.code === 'invalid_messages';
    const rawBad = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: API }, body: '{' });
    const rawBadJson = await rawBad.json();
    out.invalidJson = rawBad.status === 400 && rawBadJson.error.code === 'invalid_json';
    const wrongMethod = await call('GET', '/v1/chat/completions');
    out.method = wrongMethod.status === 405 && wrongMethod.json.error.code === 'method_not_allowed';
    const notFound = await call('GET', '/v1/nada');
    out.notFound = notFound.status === 404 && notFound.json.error.code === 'not_found';
    mode = 'rate';
    const limited = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.rateLimit = limited.status === 429 && limited.json.error.code === 'rate_limit_exceeded' && limited.json.error.type === 'rate_limit_error' && /Free usage limit/.test(limited.json.error.message);
    mode = 'model';
    const gone = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.providerModelGone = gone.status === 404 && gone.json.error.code === 'model_not_found';
    mode = 'offline';
    const offline = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.offline = offline.status === 503 && offline.json.error.code === 'service_unavailable';
    mode = 'ok';
    let badPort = false;
    try { await gw.configure({ port: 80 }); } catch (error) { badPort = error.status === 400 && error.code === 'invalid_port'; }
    out.invalidPort = badPort && gw.status().port === port;
    const disabled = await gw.configure({ enabled: false });
    out.configureStop = disabled.running === false && stored.enabled === false && disabled.enabled === false;
    let refused = false;
    try { await fetch(base + '/health'); } catch { refused = true; }
    out.stopped = refused;
  } finally {
    try { await gw.stop(); } catch {}
  }
  // v2.19.6: rotacionador free — servico local respondendo 429/limite gratis cai para a rota
  // keyless do freeRouter; sem rota disponivel (all-resting), o 429 original continua.
  const fbPort = await freePort();
  const fbBase = 'http://127.0.0.1:' + fbPort;
  const fbRequest = async (method, route) => {
    if (route === '/api/model') return { status: 200, data: { location: {}, data: catalog } };
    if (route === '/api/experimental/generate/text') return { status: 502, data: { _tag: 'ProviderRequestError', providerID: 'opencode', reason: 'rate_limit', message: 'Free usage limit reached', status: 429 } };
    return { status: 404, data: {} };
  };
  let fbMode = 'ok';
  const fbGw = gateway.createGateway({
    request: fbRequest,
    loadConfig: () => ({ enabled: false, port: fbPort }),
    storeConfig: () => {},
    freeRouter: {
      complete: async input => fbMode === 'ok'
        ? { ok: true, text: 'rotacao free: ' + input.messages[0].content, route: { id: 'kilo/auto-free', provider: 'kilo', model: 'kilo-auto/free' } }
        : { ok: false, error: 'all-resting', message: 'todas em descanso', attempts: 2 }
    }
  });
  try {
    await fbGw.configure({ enabled: true });
    const fbCall = async body => {
      const res = await fetch(fbBase + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: API }, body: JSON.stringify(body) });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}
      return { status: res.status, json };
    };
    const fbOk = await fbCall({ model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi limite' }] });
    out.freeFallback = fbOk.status === 200 && fbOk.json?.choices?.[0]?.message?.content === 'rotacao free: oi limite';
    fbMode = 'resting';
    const fbRest = await fbCall({ model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi limite' }] });
    out.freeFallbackResting = fbRest.status === 429 && fbRest.json?.error?.code === 'rate_limit_exceeded';
    const fbLegacy = await fetch(fbBase + '/v1/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: API }, body: JSON.stringify({ model: 'alpha', prompt: 'abc' }) });
    fbMode = 'ok';
    const fbLegacyJson = await fbLegacy.json();
    const fbLegacyOk = await fetch(fbBase + '/v1/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: API }, body: JSON.stringify({ model: 'alpha', prompt: 'abc' }) });
    const fbLegacyText = await fbLegacyOk.json();
    out.freeFallbackCompletions = fbLegacy.status === 429 && fbLegacyOk.status === 200 && fbLegacyText?.choices?.[0]?.text === 'rotacao free: abc';
  } finally {
    try { await fbGw.stop(); } catch {}
  }
  const busy = http.createServer((req, res) => { res.writeHead(200); res.end('busy'); });
  const busyPort = await new Promise((resolve, reject) => { busy.once('error', reject); busy.listen(0, '127.0.0.1', () => resolve(busy.address().port)); });
  try {
    const gw2 = gateway.createGateway({ request: fakeRequest, loadConfig: () => ({ enabled: false, port: busyPort }), storeConfig: () => {} });
    const status = await gw2.configure({ enabled: true });
    out.portInUse = status.running === false && /já está em uso/.test(status.listenError) && status.enabled === true;
    await gw2.configure({ enabled: false });
  } finally {
    await new Promise(resolve => busy.close(() => resolve()));
  }
  return out;
}

// v2.19.6: rotacionador free (Kilo/OVHcloud/Pollinations) — rodizio por uso, cooldown com
// backoff em 429, espera do menor cooldown quando todas descansam e rotacao manual.
async function freeRouterCheck() {
  const { createFreeRouter, FREE_ROUTES, parseRetryAfter, extractText } = require(path.join(runtime, 'free-router.cjs'));
  if (!Array.isArray(FREE_ROUTES) || FREE_ROUTES.length < 10) return false;
  if (parseRetryAfter('30') !== 30000 || extractText({ choices: [{ message: { content: ' ok ' } }] }) !== 'ok') return false;
  let clock = 1700000000000;
  const profile = path.join(tmp, 'free-router-check');
  fs.mkdirSync(profile, { recursive: true });
  const calls = [];
  let rateFirst = true;
  const router = createFreeRouter({
    profile,
    now: () => clock,
    sleep: async ms => { clock += ms; },
    routes: [
      { id: 'a', provider: 'p', baseURL: 'https://a.test/v1', model: 'm-a', cooldownMs: 1000, maxCooldownMs: 8000 },
      { id: 'b', provider: 'p', baseURL: 'https://b.test/v1', model: 'm-b', cooldownMs: 1000, maxCooldownMs: 8000 }
    ],
    fetch: async url => {
      calls.push(url);
      if (/a\.test/.test(url) && rateFirst) {
        rateFirst = false;
        return { ok: false, status: 429, headers: { get: () => '30' }, text: async () => JSON.stringify({ error: { message: 'rate limit' } }) };
      }
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ choices: [{ message: { content: 'ok:' + url } }] }) };
    }
  });
  const first = await router.complete({ prompt: 'oi' });
  const afterFirst = router.status();
  const okFirst = first.ok === true && first.attempts === 2 && first.route.id === 'b' && /b\.test/.test(first.text)
    && afterFirst.resting === 1 && afterFirst.routes.find(r => r.id === 'a').lastStatus === 429
    && fs.existsSync(path.join(profile, 'free-router-state.json'));
  router.report('b', { ok: false, status: 429, retryAfterMs: 2000 });
  const waitStart = clock;
  const second = await router.complete({ prompt: 'de novo' });
  const okWait = second.ok === true && second.route.id === 'b' && clock - waitStart >= 2000 && calls.length === 3;
  const rotated = router.rotate();
  return okFirst && okWait && rotated.rotatedFrom === 'b' && rotated.resting >= 1;
}

(async () => {
  try { checks.warpProxyMode = await warpProxyCheckPromise; } catch { checks.warpProxyMode = false; }
  try { checks.freeRouter = await freeRouterCheck(); } catch { checks.freeRouter = false; }
  try { checks.updaterFallback = await updaterFallbackCheckPromise; } catch { checks.updaterFallback = false; }
  try { checks.autoWarpMethodGate = await autoWarpGateCheckPromise; } catch { checks.autoWarpMethodGate = false; }
  let warpChecks = {};
  let warpError = null;
  try { warpChecks = await warpTests(); }
  catch (error) { warpError = String(error?.stack || error); }
  for (const [name, value] of Object.entries(warpChecks)) checks['warp.' + name] = !!value;
  if (warpError) checks.warpRuntime = false;
  let gatewayChecks = {};
  let gatewayError = null;
  try { gatewayChecks = await gatewayTests(); }
  catch (error) { gatewayError = String(error?.stack || error); }
  for (const [name, value] of Object.entries(gatewayChecks)) checks['gateway.' + name] = !!value;
  if (gatewayError) checks.gatewayRuntime = false;
  console.log(JSON.stringify({ tmp, checks, warpError, gatewayError, speechSample: speechResult.text ? String(speechResult.text).slice(0, 120) : null, speechMs: speechResult.ms || null, routerSample: routerText.split(/\r?\n/).slice(0, 4), crackRouterSample: crackRouterText.split(/\r?\n/).slice(0, 4), mcpStderr: (mcpRun.stderr || '').trim().slice(0, 200), skwStderr: (skwRun.stderr || '').trim().slice(0, 300), speechStderr: (speechRun.stderr || '').trim().slice(0, 200) }, null, 2));
  let failed = 0;
  for (const [name, value] of Object.entries(checks)) {
    if (value === false || value === 0) { console.error('FALHOU: ' + name); failed++; }
  }
  if (failed) process.exitCode = 1;
  fs.rmSync(tmp, { recursive: true, force: true });
})();
