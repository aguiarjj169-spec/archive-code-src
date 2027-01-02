'use strict';
// Rotacao infinita de provedores/modelos free: quando o provedor conectado responde 429 ou
// limite gratis, o gateway tenta as rotas keyless abaixo, em ordem de uso menos recente,
// colocando cada rota que tomou limite em descanso (cooldown) e esperando a proxima liberar
// quando todas estao em descanso. Catalogo keyless verificado em 2027-01-01 em fontes
// publicas (docs Kilo Gateway, OVHcloud AI Endpoints, freellmpool providers.toml).
// Quotas mudam sem aviso: falha de uma rota so a poe em descanso; a proxima assume.
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_COOLDOWN_MS = 60 * 1000;
const ERROR_COOLDOWN_MS = 15 * 1000;
const MAX_ERROR_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_COOLDOWN_MS = 60 * 60 * 1000;
const DEFAULT_WAIT_MS = 12 * 1000;
const REQUEST_TIMEOUT_MS = 90 * 1000;
const MAX_ATTEMPTS = 24;
const MAX_PROMPT_CHARS = 24000;

// Ordem: Kilo (200 req/h por IP, janela longa) -> OVHcloud (2 req/min por IP e por modelo)
// -> Pollinations (classico anonimo, respostas curtas). O rodizio e por uso menos recente:
// cada chamada pega a rota pronta com lastUsedAt mais antigo.
const FREE_ROUTES = Object.freeze([
  { id: 'kilo/auto-free', provider: 'kilo', label: 'Kilo Auto Free', baseURL: 'https://api.kilo.ai/api/gateway', model: 'kilo-auto/free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/nemotron-3.5-lightning', provider: 'kilo', label: 'Nemotron 3.5 Lightning', baseURL: 'https://api.kilo.ai/api/gateway', model: 'nvidia/nemotron-3.5-lightning:free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/nemotron-3.5-super-vl', provider: 'kilo', label: 'Nemotron 3.5 Super VL', baseURL: 'https://api.kilo.ai/api/gateway', model: 'nvidia/nemotron-3.5-super-vl:free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/glm-5.3', provider: 'kilo', label: 'GLM 5.3', baseURL: 'https://api.kilo.ai/api/gateway', model: 'z-ai/glm-5.3:free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/solar-mini-4-5', provider: 'kilo', label: 'Solar Mini 4.5', baseURL: 'https://api.kilo.ai/api/gateway', model: 'upstage/solar-mini-4-5-free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/nemotron-3-ultra', provider: 'kilo', label: 'Nemotron 3 Ultra', baseURL: 'https://api.kilo.ai/api/gateway', model: 'nvidia/nemotron-3-ultra-550b-a55b:free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'kilo/openrouter-free', provider: 'kilo', label: 'OpenRouter Free (via Kilo)', baseURL: 'https://api.kilo.ai/api/gateway', model: 'openrouter/free', cooldownMs: 60000, maxCooldownMs: 3600000 },
  { id: 'ovh/gpt-oss-120b', provider: 'ovh', label: 'OVH GPT-OSS 120B', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'gpt-oss-120b', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'ovh/gpt-oss-20b', provider: 'ovh', label: 'OVH GPT-OSS 20B', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'gpt-oss-20b', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'ovh/qwen3.6-27b', provider: 'ovh', label: 'OVH Qwen3.6 27B', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'Qwen3.6-27B', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'ovh/qwen3.8-27b', provider: 'ovh', label: 'OVH Qwen3.8 27B', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'Qwen3.8-27B', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'ovh/llama-3.3-70b', provider: 'ovh', label: 'OVH Llama 3.3 70B', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'Meta-Llama-3_3-70B-Instruct', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'ovh/mistral-small-3.2', provider: 'ovh', label: 'OVH Mistral Small 3.2', baseURL: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'Mistral-Small-3.2-24B-Instruct-2506', cooldownMs: 31000, maxCooldownMs: 300000 },
  { id: 'pollinations/openai', provider: 'pollinations', label: 'Pollinations OpenAI', baseURL: 'https://text.pollinations.ai/openai', model: 'openai', cooldownMs: 60000, maxCooldownMs: 600000 },
  { id: 'pollinations/openai-fast', provider: 'pollinations', label: 'Pollinations OpenAI Fast', baseURL: 'https://text.pollinations.ai/openai', model: 'openai-fast', cooldownMs: 60000, maxCooldownMs: 600000 }
]);

function parseRetryAfter(value) {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(MAX_COOLDOWN_MS, Math.round(seconds * 1000));
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, Math.min(MAX_COOLDOWN_MS, date - Date.now()));
  return 0;
}

function extractText(data) {
  if (!data || typeof data !== 'object') return '';
  const choice = Array.isArray(data.choices) ? data.choices[0] : null;
  if (!choice) return '';
  const content = choice.message && choice.message.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content.map(part => {
      if (typeof part === 'string') return part;
      if (part && typeof part.text === 'string') return part.text;
      return '';
    }).join('').trim();
  }
  if (typeof choice.text === 'string') return choice.text.trim();
  return '';
}

function cleanError(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 240);
}

function createFreeRouter(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const profile = typeof opts.profile === 'string' && opts.profile ? opts.profile : process.cwd();
  const stateFile = typeof opts.stateFile === 'string' && opts.stateFile
    ? opts.stateFile
    : path.join(profile, 'free-router-state.json');
  const routes = (Array.isArray(opts.routes) && opts.routes.length ? opts.routes : FREE_ROUTES)
    .filter(route => route && route.id && route.baseURL && route.model)
    .map(route => ({ ...route }));
  const byId = new Map(routes.map(route => [route.id, route]));
  const nowFn = typeof opts.now === 'function' ? opts.now : Date.now;
  const sleepFn = typeof opts.sleep === 'function' ? opts.sleep : ms => new Promise(resolve => setTimeout(resolve, ms));
  const fetchFn = opts.fetch || globalThis.fetch;
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : REQUEST_TIMEOUT_MS;

  function freshState() {
    return { version: 1, routes: {} };
  }

  function readState() {
    let raw;
    try { raw = JSON.parse(fs.readFileSync(stateFile, 'utf8')); }
    catch { return freshState(); }
    if (!raw || typeof raw !== 'object' || raw.routes === null || typeof raw.routes !== 'object') return freshState();
    const state = freshState();
    for (const route of routes) {
      const entry = raw.routes[route.id];
      if (!entry || typeof entry !== 'object') continue;
      state.routes[route.id] = {
        until: Number.isFinite(Number(entry.until)) ? Number(entry.until) : 0,
        failures: Math.max(0, Math.min(50, Number(entry.failures) || 0)),
        limits: Math.max(0, Math.min(50, Number(entry.limits) || 0)),
        successes: Math.max(0, Number(entry.successes) || 0),
        lastUsedAt: Math.max(0, Number(entry.lastUsedAt) || 0),
        lastStatus: Number(entry.lastStatus) || 0,
        lastError: typeof entry.lastError === 'string' ? entry.lastError.slice(0, 240) : ''
      };
    }
    return state;
  }

  function writeState(state) {
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      const tmp = stateFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n');
      fs.renameSync(tmp, stateFile);
      return true;
    } catch (error) {
      log('[free-router] falha ao salvar estado: ' + cleanError(error && error.message));
      return false;
    }
  }

  function entryOf(state, id) {
    if (!state.routes[id]) {
      state.routes[id] = { until: 0, failures: 0, limits: 0, successes: 0, lastUsedAt: 0, lastStatus: 0, lastError: '' };
    }
    return state.routes[id];
  }

  function status() {
    const state = readState();
    const now = nowFn();
    const list = routes.map(route => {
      const entry = state.routes[route.id] || { until: 0, failures: 0, limits: 0, successes: 0, lastUsedAt: 0, lastStatus: 0, lastError: '' };
      const left = Math.max(0, entry.until - now);
      return {
        id: route.id,
        provider: route.provider || '',
        label: route.label || route.model,
        model: route.model,
        baseURL: route.baseURL,
        state: left > 0 ? 'resting' : 'ready',
        cooldownLeftMs: left,
        failures: entry.failures,
        limits: entry.limits,
        successes: entry.successes,
        lastUsedAt: entry.lastUsedAt,
        lastStatus: entry.lastStatus,
        lastError: entry.lastError
      };
    });
    const ready = list.filter(item => item.state === 'ready');
    const resting = list.filter(item => item.state === 'resting');
    const nextReadyInMs = ready.length ? 0 : (resting.length ? Math.min(...resting.map(item => item.cooldownLeftMs)) : 0);
    return {
      ok: resting.length === 0 || ready.length > 0,
      total: list.length,
      ready: ready.length,
      resting: resting.length,
      nextReadyInMs,
      allResting: ready.length === 0 && resting.length > 0,
      updatedAt: new Date(now).toISOString(),
      routes: list
    };
  }

  // Escolhe a rota pronta menos usada recentemente; `exclude` evita repetir rota na mesma chamada.
  // Se todas estiverem em descanso, devolve waitMs (menor cooldown restante) em vez de falhar.
  function pick(exclude) {
    const state = readState();
    const now = nowFn();
    const skip = exclude instanceof Set ? exclude : new Set(Array.isArray(exclude) ? exclude : []);
    const candidates = routes
      .filter(route => !skip.has(route.id))
      .map(route => ({ route, entry: state.routes[route.id] || { until: 0, lastUsedAt: 0 } }))
      .filter(item => item.entry.until <= now)
      .sort((a, b) => (a.entry.lastUsedAt || 0) - (b.entry.lastUsedAt || 0));
    if (candidates.length) return { route: candidates[0].route, waitMs: 0 };
    const offsets = routes
      .map(route => ({ route, entry: state.routes[route.id] }))
      .filter(item => !skip.has(item.route.id) && item.entry && item.entry.until > now)
      .map(item => item.entry.until - now);
    return { route: null, waitMs: offsets.length ? Math.min(...offsets) : 0 };
  }

  function report(routeId, result = {}) {
    const route = byId.get(routeId);
    if (!route) return null;
    const state = readState();
    const entry = entryOf(state, routeId);
    const now = nowFn();
    const httpStatus = Number(result.status) || 0;
    entry.lastUsedAt = now;
    if (result.ok) {
      entry.failures = 0;
      entry.limits = 0;
      entry.until = 0;
      entry.successes += 1;
      entry.lastStatus = 200;
      entry.lastError = '';
    } else {
      entry.failures += 1;
      entry.lastStatus = httpStatus;
      entry.lastError = cleanError(result.error || ('HTTP ' + httpStatus));
      const base = route.cooldownMs || DEFAULT_COOLDOWN_MS;
      const cap = route.maxCooldownMs || MAX_COOLDOWN_MS;
      if (httpStatus === 429 || httpStatus === 402) {
        entry.limits += 1;
        const backoff = base * Math.min(8, 2 ** Math.min(3, entry.limits - 1));
        const wait = Math.min(cap, Math.max(base, Number(result.retryAfterMs) || 0, backoff));
        entry.until = now + wait;
      } else {
        const wait = Math.min(MAX_ERROR_COOLDOWN_MS, ERROR_COOLDOWN_MS * (2 ** Math.min(4, entry.failures - 1)));
        entry.until = now + (Number(result.retryAfterMs) > 0 ? Math.min(cap, Number(result.retryAfterMs)) : wait);
      }
    }
    writeState(state);
    return status();
  }

  async function callRoute(route, payload) {
    if (typeof fetchFn !== 'function') return { ok: false, status: 0, error: 'fetch indisponivel no runtime' };
    const url = String(route.baseURL).replace(/\/+$/, '') + '/chat/completions';
    const body = {
      model: route.model,
      messages: payload.messages,
      max_tokens: payload.maxTokens || 1024,
      temperature: typeof payload.temperature === 'number' ? payload.temperature : 0.4
    };
    let response;
    let raw = '';
    try {
      response = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs)
      });
      raw = await response.text();
    } catch (error) {
      const timeout = error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      return { ok: false, status: 0, error: timeout ? 'tempo esgotado' : cleanError(error && error.message || error) };
    }
    let data = null;
    try { data = JSON.parse(raw); } catch {}
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        retryAfterMs: parseRetryAfter(response.headers.get('retry-after')),
        error: cleanError((data && data.error && (data.error.message || data.error)) || raw || ('HTTP ' + response.status))
      };
    }
    const text = extractText(data);
    if (!text) return { ok: false, status: response.status || 502, error: 'resposta sem texto' };
    return { ok: true, status: response.ok ? 200 : response.status, text };
  }

  function normalizeMessages(input) {
    if (Array.isArray(input.messages) && input.messages.length) {
      const messages = input.messages
        .filter(item => item && typeof item === 'object' && typeof item.content === 'string' && item.content.trim())
        .slice(-40)
        .map(item => ({ role: ['system', 'assistant', 'user'].includes(item.role) ? item.role : 'user', content: item.content }));
      if (messages.length) return messages;
    }
    const prompt = String(input.prompt || '').trim().slice(0, MAX_PROMPT_CHARS);
    if (!prompt) return [];
    return [{ role: 'user', content: prompt }];
  }

  // Tenta as rotas em rodizio ate uma responder. Quando todas estao em descanso, espera o
  // menor cooldown ate `maxWaitMs` (padrao 12 s) antes de devolver all-resting; nunca dorme
  // alem do teto. Resultado e valor: { ok, text, route, attempts } ou { ok:false, error, ... }.
  async function complete(input = {}) {
    const messages = normalizeMessages(input);
    if (!messages.length) return { ok: false, error: 'empty', message: 'Pedido vazio.', attempts: 0 };
    const exclude = new Set(Array.isArray(input.exclude) ? input.exclude : []);
    const maxWaitMs = Number.isFinite(Number(input.maxWaitMs)) ? Math.max(0, Math.min(120000, Number(input.maxWaitMs))) : DEFAULT_WAIT_MS;
    const tried = new Set();
    let waited = 0;
    let attempts = 0;
    let lastError = '';
    while (attempts < MAX_ATTEMPTS) {
      const choice = pick(new Set([...exclude, ...tried]));
      if (!choice.route) {
        if (choice.waitMs > 0 && waited < maxWaitMs) {
          const pause = Math.min(choice.waitMs + 50, maxWaitMs - waited);
          await sleepFn(pause);
          waited += pause;
          continue;
        }
        // Rodada completa: se alguma rota ja saiu do descanso, comeca outra rodada.
        if (choice.waitMs === 0 && tried.size > 0) {
          const again = pick(new Set(exclude));
          if (again.route) { tried.clear(); continue; }
        }
        break;
      }
      attempts += 1;
      tried.add(choice.route.id);
      const result = await callRoute(choice.route, { messages, maxTokens: input.maxTokens, temperature: input.temperature });
      report(choice.route.id, result);
      if (result.ok) {
        log('[free-router] resposta de ' + choice.route.id + ' (' + choice.route.model + ')');
        return { ok: true, text: result.text, route: { id: choice.route.id, provider: choice.route.provider || '', model: choice.route.model }, attempts };
      }
      lastError = choice.route.id + ': ' + (result.error || ('HTTP ' + result.status));
      log('[free-router] ' + lastError);
    }
    const snapshot = status();
    if (attempts >= MAX_ATTEMPTS) return { ok: false, error: 'exhausted', message: lastError || 'Todas as rotas free falharam.', attempts };
    if (snapshot.allResting) {
      return { ok: false, error: 'all-resting', message: 'Todas as rotas free estao em descanso por limite.', waitMs: snapshot.nextReadyInMs, attempts, lastError };
    }
    return { ok: false, error: 'failed', message: lastError || 'Nenhuma rota free respondeu.', attempts, lastError };
  }

  // Forca a troca: poe a rota mais usada recentemente em descanso por um minuto e zera os
  // cooldowns vencidos, para a proxima chamada sair por outra rota imediatamente.
  function rotate() {
    const state = readState();
    const now = nowFn();
    let current = null;
    for (const route of routes) {
      const entry = state.routes[route.id];
      if (!entry) continue;
      if (entry.until > 0 && entry.until <= now) entry.until = 0;
      if (!current || (entry.lastUsedAt || 0) > (state.routes[current].lastUsedAt || 0)) current = route.id;
    }
    if (current) {
      const entry = entryOf(state, current);
      entry.until = now + 60000;
      entry.lastError = 'rotacao manual';
    }
    writeState(state);
    return { rotatedFrom: current, ...status() };
  }

  function reset() {
    writeState(freshState());
    return status();
  }

  return { status, pick, report, complete, rotate, reset, stateFile, routes };
}

module.exports = {
  FREE_ROUTES,
  DEFAULT_COOLDOWN_MS,
  parseRetryAfter,
  extractText,
  createFreeRouter
};
