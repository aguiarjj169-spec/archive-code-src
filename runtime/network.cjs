const { initialize, resolvePaths, environment } = require('./paths.cjs');
const createSettings = require('./agents-settings.cjs');
const warpLib = require('./warp.cjs');
const torLib = require('./tor.cjs');
const vpnLib = require('./vpn.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
let warpController = null;
let torController = null;
let vpnController = null;
let configDir = '';
let ipOptions = { ipMethod: 'warp', ipCommand: '', ipRestore: '', torPath: '', effort: 'auto' };

// Le a escolha de rede salva pelo overlay (archive-ui.json no config do Archive).
function readIpOptions() {
  if (!configDir) return ipOptions;
  try {
    const saved = createSettings(configDir).read();
    ipOptions = {
      ipMethod: saved.ipMethod,
      ipCommand: saved.ipCommand,
      ipRestore: saved.ipRestore,
      torPath: saved.torPath,
      effort: saved.effort,
      autoUpdate: saved.autoUpdate
    };
  } catch {}
  return ipOptions;
}

function warp() {
  if (!warpController) warpController = warpLib.createController({ ipOptions: { ...ipOptions } });
  return warpController;
}

function tor() {
  if (!torController) torController = torLib.createTorController({ settings: () => readIpOptions() });
  return torController;
}

function vpn() {
  if (!vpnController) vpnController = vpnLib.createVpnController({ warp: warp() });
  return vpnController;
}

function active(options) {
  const method = (options && options.ipMethod) || readIpOptions().ipMethod;
  if (method === 'tor') return tor();
  if (method === 'auto') return vpn();
  return warp();
}

function configure(profile, options = {}) {
  configDir = options.config || configDir;
  if (options.ipOptions) Object.assign(ipOptions, options.ipOptions);
  warpController = warpLib.createController({ profile, ipOptions: () => readIpOptions() });
  torController = torLib.createTorController({ profile, settings: () => readIpOptions() });
  vpnController = vpnLib.createVpnController({ warp: warpController });
  return warpController;
}

function removeLegacyProxy(env) {
  for (const name of proxyKeys) {
    if (/^http:\/\/127\.0\.0\.1:17890\/?$/.test(env[name] || '')) delete env[name];
  }
  return env;
}

async function prepare(options = {}) {
  const paths = initialize(resolvePaths(options));
  configure(paths.profile, { config: paths.config });
  const env = removeLegacyProxy(environment(paths));
  // Metodo Tor: o servico local nasce ja com o proxy SOCKS do tor.exe gerenciado pelo app.
  // Vale para processos novos; trocar o metodo com o app aberto pede reiniciar o Archive Code.
  try {
    if (readIpOptions().ipMethod === 'tor') {
      const proxy = 'socks5h://127.0.0.1:9050';
      for (const name of proxyKeys) env[name] = proxy;
    }
  } catch {}
  return { paths, env };
}

module.exports = {
  prepare,
  removeLegacyProxy,
  configure,
  readIpOptions,
  status: overrides => active(overrides).status(),
  rotate: overrides => active({ ...readIpOptions(), ...(overrides || {}) }).rotate(),
  useSystem: overrides => active(overrides).useSystem()
};
