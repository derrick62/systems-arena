const config = require("../config/env");

const parseTtlMs = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(5_000, parsed) : 60_000;
};

const ttlMs = parseTtlMs(config.cache.referenceDataTtlMs);
const entries = new Map();
const inFlight = new Map();

const now = () => Date.now();

const get = (key) => {
  const entry = entries.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= now()) {
    entries.delete(key);
    return null;
  }

  return entry.value;
};

const set = (key, value) => {
  entries.set(key, {
    value,
    expiresAt: now() + ttlMs,
  });
  return value;
};

const getOrSet = async (key, loader) => {
  const cached = get(key);
  if (cached) return cached;

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = Promise.resolve()
    .then(loader)
    .then((value) => set(key, value))
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
};

const invalidate = (...keys) => {
  keys.flat().filter(Boolean).forEach((key) => {
    entries.delete(key);
    inFlight.delete(key);
  });
};

const invalidatePrefix = (prefix) => {
  for (const key of [...entries.keys(), ...inFlight.keys()]) {
    if (key.startsWith(prefix)) invalidate(key);
  }
};

const clear = () => {
  entries.clear();
  inFlight.clear();
};

module.exports = {
  getOrSet,
  invalidate,
  invalidatePrefix,
  clear,
};
