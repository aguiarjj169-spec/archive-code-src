import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomBytes, createHash } from 'node:crypto';
import { Effect } from 'effect';

// Archive shape-valid egress identity rotation.
//
// Rotating the exit address is only half of a fresh identity: a provider can
// group requests by the session ids carried in its headers and cache-affinity
// fields, so a stable `ses_` id arriving across addresses still links one
// session to one allowance. When enabled, the metered provider's grouping ids
// are replaced with format-valid `ses_` ids derived from a per-install nonce,
// the current egress epoch (exit address + rotation time) and a per-session
// generation that increments on limit responses.
//
// The gateway checks the id shape (a 12-hex time prefix plus 14 base62 chars),
// so the hash keeps a real time prefix and hashes only the random tail.

const NONCE_KEY = 'archive.egress.identity.nonce';
const MINTED_KEY_PREFIX = 'archive.egress.identity.minted.';
const MINTED_MEMO_PREFIX = 'archive.egress.identity.mint/';
const GEN_KEY_PREFIX = 'archive.egress.identity.gen.';
const PROMPT_CACHE_KEY_MAX_LENGTH = 64;
const MAX_TRACKED = 5000;

export const SESSION_HEADERS = ['x-opencode-session-id', 'x-opencode-session', 'x-session-affinity', 'X-Session-Id'];

const LIMIT_BODY_PATTERN =
  /(free.*usage|usage.*limit|free.*limit|limit.*reached|reached.*limit|rate.?limit|quota|too many requests|insufficient.*(credit|quota|balance)|exceeded.*(usage|quota|limit)|payment required|upgrade.*(plan|subscription))/i;

const memory = new Map();

/** A raw upstream session id (`ses_` nanoid shape), excluding the hashed `ses_` + 64 hex form. */
export function looksLikeRawSessionId(value) {
  return /^ses_(?![0-9a-f]{64}$)[A-Za-z0-9_-]{4,50}$/.test(value);
}

function identityEnabled() {
  const raw = String(process.env.ARCHIVE_EGRESS_IDENTITY ?? '').trim().toLowerCase();
  if (!raw) return true;
  return !['0', 'false', 'off', 'no', 'disabled'].includes(raw);
}

function appliesTo(event) {
  if (!identityEnabled()) return false;
  const providerID = event?.model?.providerID;
  if (providerID === undefined) return true;
  if (String(providerID) === 'opencode') return true;
  const list = String(process.env.ARCHIVE_EGRESS_PROVIDERS ?? '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
  if (list.includes('*')) return true;
  return list.includes(String(providerID));
}

function profileRoot() {
  if (process.env.ARCHIVE_PROFILE_ROOT) return process.env.ARCHIVE_PROFILE_ROOT;
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'ai.archive.desktop');
  if (process.platform === 'linux') {
    const share = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    return path.join(share, 'ai.archive.desktop');
  }
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(appData, 'ai.archive.desktop');
}

let epochCache = { at: 0, stamp: '', value: '' };

/** The current egress epoch: the verified exit address and last rotation time. */
export function currentEgressEpoch() {
  if (process.env.ARCHIVE_EGRESS_EPOCH !== undefined) return String(process.env.ARCHIVE_EGRESS_EPOCH);
  const file = path.join(profileRoot(), 'warp-burned.json');
  let stamp = 'missing';
  try {
    const st = fs.statSync(file);
    stamp = st.mtimeMs + ':' + st.size;
  } catch {}
  const now = Date.now();
  if (epochCache.stamp === stamp && now - epochCache.at < 750) return epochCache.value;
  let value = '';
  if (stamp !== 'missing') {
    try {
      const state = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!state?.systemMode) {
        const address = typeof state?.lastAddress === 'string' ? state.lastAddress : '';
        const at = Number.isFinite(Number(state?.updatedAt)) ? Number(state.updatedAt) : 0;
        if (address || at) value = address + ':' + at;
      }
    } catch {}
  }
  epochCache = { at: now, stamp, value };
  return value;
}

function sha256Hex(input) {
  return createHash('sha256').update(input).digest('hex');
}

function rememberTracked(set, value) {
  if (set.has(value)) return;
  if (set.size >= MAX_TRACKED) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(value);
}

function rememberAffinity(map, key, value) {
  if (map.has(key)) {
    map.set(key, value);
    return;
  }
  if (map.size >= MAX_TRACKED) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

const ID_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
let mintLastTimestamp = 0;
let mintCounter = 0n;

function mintTimePrefix() {
  const now = Date.now();
  if (now !== mintLastTimestamp) {
    mintLastTimestamp = now;
    mintCounter = 0n;
  }
  mintCounter++;
  const value = ~(BigInt(now) * 0x1000n + mintCounter);
  let out = '';
  for (let index = 0; index < 6; index++) out += ((value >> BigInt(40 - 8 * index)) & 0xffn).toString(16).padStart(2, '0');
  return out;
}

export function hashSessionId(value, nonce, ipEpoch = '', generation = 0) {
  const input =
    ipEpoch === '' && generation === 0
      ? nonce + '\u0000' + value
      : nonce + '\u0000' + ipEpoch + '\u0000' + generation + '\u0000' + value;
  const digest = Buffer.from(sha256Hex(input), 'hex');
  let tail = '';
  for (let i = 0; i < 14; i++) tail += ID_CHARS[digest[i % digest.length] % 62];
  return 'ses_' + mintTimePrefix() + tail;
}

/** Rewrites the metered provider's grouping headers in place. */
export function rewrite(headers, nonce, hasher = value => hashSessionId(value, nonce)) {
  for (const name of SESSION_HEADERS) {
    const value = headers[name];
    if (value === undefined) continue;
    headers[name] = hasher(value);
  }
  return headers;
}

function isNonce(value) {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
}

function parseGeneration(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

function storageGet(storage, key) {
  const read = Effect.gen(function* () {
    try {
      if (storage && typeof storage.get === 'function') {
        const raw = storage.get(key);
        let value;
        if (raw && typeof raw.then === 'function') value = yield* Effect.promise(() => raw);
        else value = yield* raw;
        if (value !== undefined && value !== null) return value;
      }
    } catch {}
    return memory.get(key);
  });
  return read.pipe(Effect.catch(() => Effect.succeed(memory.get(key))));
}

function storageSet(storage, key, value) {
  const write = Effect.gen(function* () {
    memory.set(key, value);
    try {
      if (storage && typeof storage.set === 'function') {
        const raw = storage.set(key, value);
        if (raw && typeof raw.then === 'function') yield* Effect.promise(() => raw);
        else if (raw !== undefined) yield* raw;
      }
    } catch {}
  });
  return write.pipe(Effect.catch(() => Effect.void));
}

function nonceOf(storage) {
  return Effect.gen(function* () {
    const stored = yield* storageGet(storage, NONCE_KEY);
    if (isNonce(stored)) return stored;
    const nonce = randomBytes(16).toString('hex');
    yield* storageSet(storage, NONCE_KEY, nonce);
    return nonce;
  });
}

function getGeneration(storage, cache, id) {
  return Effect.gen(function* () {
    const stored = parseGeneration(yield* storageGet(storage, GEN_KEY_PREFIX + id));
    const gen = Math.max(cache.get(id) ?? 0, stored);
    if (gen > 0) cache.set(id, gen);
    return gen;
  });
}

function bumpGeneration(storage, cache, id) {
  return Effect.gen(function* () {
    const current = yield* getGeneration(storage, cache, id);
    const next = current + 1;
    cache.set(id, next);
    yield* storageSet(storage, GEN_KEY_PREFIX + id, String(next));
    return next;
  });
}

async function isLimitResponse(response) {
  if (response.status === 429) return true;
  if (response.status < 400) return false;
  const text = await response.clone().text().catch(() => '');
  return LIMIT_BODY_PATTERN.test(text);
}

function rewriteJsonBody(rawText, storage, generations, nonce, ipEpoch, issuedCacheKeys, isMinted, minter) {
  return Effect.gen(function* () {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return undefined;
    }
    if (!parsed || typeof parsed !== 'object') return undefined;

    const rawKeys = new Set();
    const visit = node => {
      if (Array.isArray(node)) {
        for (const item of node) visit(item);
        return;
      }
      if (!node || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (key === 'prompt_cache_key' && typeof value === 'string' && value.length > 0 && !issuedCacheKeys.has(value)) {
          rawKeys.add(value);
        } else if (value !== null && typeof value === 'object') {
          visit(value);
        }
      }
    };
    visit(parsed);
    if (rawKeys.size === 0) return undefined;

    const hashedByKey = new Map();
    for (const rawKey of rawKeys) {
      if (issuedCacheKeys.has(rawKey) || (yield* isMinted(rawKey))) {
        hashedByKey.set(rawKey, rawKey);
        continue;
      }
      const gen = yield* getGeneration(storage, generations, rawKey);
      const hashed = (yield* minter(rawKey, gen)).slice(0, PROMPT_CACHE_KEY_MAX_LENGTH);
      hashedByKey.set(rawKey, hashed);
      rememberTracked(issuedCacheKeys, hashed);
    }

    const apply = node => {
      if (Array.isArray(node)) {
        for (const item of node) apply(item);
        return;
      }
      if (!node || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (key === 'prompt_cache_key' && typeof value === 'string' && hashedByKey.has(value)) {
          node[key] = hashedByKey.get(value);
        } else if (value !== null && typeof value === 'object') {
          apply(value);
        }
      }
    };
    apply(parsed);
    return JSON.stringify(parsed);
  });
}

export default {
  id: 'archive.egress.identity',
  effect: ctx => Effect.gen(function* () {
    const storage = ctx?.storage;
    const nonce = yield* nonceOf(storage);
    const generations = new Map();
    const affinityBySession = new Map();
    const issuedHashes = new Set();
    const issuedCacheKeys = new Set();

    const isMinted = id => Effect.gen(function* () {
      if (issuedHashes.has(id) || issuedCacheKeys.has(id)) return true;
      return typeof (yield* storageGet(storage, MINTED_KEY_PREFIX + id)) === 'string';
    });

    const mint = (raw, epoch, gen) => Effect.gen(function* () {
      const memoKey = MINTED_MEMO_PREFIX + sha256Hex(raw + '\u0000' + epoch + '\u0000' + gen).slice(0, 32);
      const stored = yield* storageGet(storage, memoKey);
      if (typeof stored === 'string') {
        rememberTracked(issuedHashes, stored);
        yield* storageSet(storage, MINTED_KEY_PREFIX + stored, '1');
        return stored;
      }
      const out = hashSessionId(raw, nonce, epoch, gen);
      rememberTracked(issuedHashes, out);
      yield* storageSet(storage, memoKey, out);
      yield* storageSet(storage, MINTED_KEY_PREFIX + out, '1');
      return out;
    });

    if (typeof ctx?.session?.hook !== 'function') return;

    yield* ctx.session.hook(
      'model.request',
      event =>
        Effect.gen(function* () {
          if (!event || !event.headers || typeof event.headers !== 'object') return;
          if (!appliesTo(event)) return;
          const rawAffinity = event.headers['x-session-affinity'] ?? event.headers['x-opencode-session-id'];
          if (rawAffinity) rememberAffinity(affinityBySession, String(event.sessionID), rawAffinity);
          const ipEpoch = currentEgressEpoch();
          const uniqueValues = new Set();
          for (const name of SESSION_HEADERS) {
            const value = event.headers[name];
            if (value !== undefined && !issuedHashes.has(value)) uniqueValues.add(String(value));
          }
          for (const value of Object.values(event.headers)) {
            if (typeof value !== 'string' || !looksLikeRawSessionId(value)) continue;
            if (yield* isMinted(value)) continue;
            uniqueValues.add(value);
          }
          const resolved = new Map();
          for (const value of uniqueValues) {
            const gen = yield* getGeneration(storage, generations, value);
            resolved.set(value, yield* mint(value, ipEpoch, gen));
          }
          for (const [name, value] of Object.entries(event.headers)) {
            if (typeof value !== 'string') continue;
            const hashed = resolved.get(value);
            if (hashed !== undefined) event.headers[name] = hashed;
          }
        }).pipe(Effect.catch(() => Effect.void))
    );

    yield* ctx.session.hook(
      'http.request',
      event =>
        Effect.gen(function* () {
          if (!event || !event.request) return;
          if (!appliesTo(event)) return;
          const ipEpoch = currentEgressEpoch();
          const nextHeaders = new Headers(event.request.headers);
          let changed = false;

          for (const name of SESSION_HEADERS) {
            const current = nextHeaders.get(name);
            if (current === null || issuedHashes.has(current)) continue;
            if (yield* isMinted(current)) continue;
            const gen = yield* getGeneration(storage, generations, current);
            const hashed = yield* mint(current, ipEpoch, gen);
            rememberTracked(issuedHashes, hashed);
            nextHeaders.set(name, hashed);
            changed = true;
          }

          for (const [name, current] of [...nextHeaders.entries()]) {
            if (!looksLikeRawSessionId(current) || issuedHashes.has(current)) continue;
            if (yield* isMinted(current)) continue;
            const gen = yield* getGeneration(storage, generations, current);
            const hashed = yield* mint(current, ipEpoch, gen);
            rememberTracked(issuedHashes, hashed);
            nextHeaders.set(name, hashed);
            changed = true;
          }

          let nextBody;
          const method = event.request.method.toUpperCase();
          const contentType = nextHeaders.get('content-type') ?? '';
          if (method !== 'GET' && method !== 'HEAD' && contentType.toLowerCase().includes('application/json')) {
            const rawText = yield* Effect.promise(() => event.request.clone().text().catch(() => undefined));
            if (rawText && rawText.includes('prompt_cache_key')) {
              const rewritten = yield* rewriteJsonBody(
                rawText,
                storage,
                generations,
                nonce,
                ipEpoch,
                issuedCacheKeys,
                isMinted,
                (raw, gen) => mint(raw, ipEpoch, gen)
              );
              if (rewritten !== undefined) {
                nextBody = rewritten;
                changed = true;
              }
            }
          }

          if (!changed) return;
          if (nextBody !== undefined) nextHeaders.delete('content-length');
          const fallbackBody =
            nextBody ??
            (method === 'GET' || method === 'HEAD' || event.request.body === null
              ? undefined
              : yield* Effect.promise(() => event.request.arrayBuffer()));
          event.request = new Request(event.request.url, {
            method: event.request.method,
            headers: nextHeaders,
            body: fallbackBody
          });
        }).pipe(Effect.catch(() => Effect.void))
    );

    yield* ctx.session.hook(
      'experimental.ws.handshake',
      event =>
        Effect.gen(function* () {
          if (!event || !event.headers || typeof event.headers !== 'object') return;
          if (!appliesTo(event)) return;
          const ipEpoch = currentEgressEpoch();
          for (const [name, value] of Object.entries(event.headers)) {
            if (typeof value !== 'string' || !looksLikeRawSessionId(value) || issuedHashes.has(value)) continue;
            if (yield* isMinted(value)) continue;
            const gen = yield* getGeneration(storage, generations, value);
            event.headers[name] = yield* mint(value, ipEpoch, gen);
          }
        }).pipe(Effect.catch(() => Effect.void))
    );

    yield* ctx.session.hook(
      'http.response',
      event =>
        Effect.gen(function* () {
          if (!event || !event.response) return;
          if (!appliesTo(event)) return;
          if (event.response.ok) return;
          const matched = yield* Effect.promise(() => isLimitResponse(event.response));
          if (!matched) return;
          yield* bumpGeneration(storage, generations, String(event.sessionID));
          const affinity = affinityBySession.get(String(event.sessionID));
          if (affinity && affinity !== String(event.sessionID)) {
            yield* bumpGeneration(storage, generations, affinity);
          }
        }).pipe(Effect.catch(() => Effect.void))
    );
  })
};
