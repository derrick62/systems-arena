const problemModel = require("../models/problemModel");
const config = require("../config/env");

const parseTtlMs = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(5_000, parsed) : 60_000;
};

const ttlMs = parseTtlMs(config.cache.problemExecutionTtlMs);

const cache = new Map();

const now = () => Date.now();

const getCached = (key) => {
  const entry = cache.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= now()) {
    cache.delete(key);
    return null;
  }

  return entry.value;
};

const setCached = (key, value) => {
  cache.set(key, {
    value,
    expiresAt: now() + ttlMs,
  });
  return value;
};

const getProblem = async (problemId) => {
  const key = `problem:${problemId}`;
  const cached = getCached(key);
  if (cached) return cached;

  return setCached(key, await problemModel.getById(problemId));
};

const getTestCases = async (problemId) => {
  const key = `test-cases:${problemId}`;
  const cached = getCached(key);
  if (cached) return cached;

  return setCached(key, await problemModel.getTestCases(problemId));
};

const getProblemWithTestCases = async (problemId) => {
  const [problem, testCases] = await Promise.all([
    getProblem(problemId),
    getTestCases(problemId),
  ]);

  return { problem, testCases };
};

const clear = () => {
  cache.clear();
};

const invalidateProblem = (problemId) => {
  cache.delete(`problem:${problemId}`);
  cache.delete(`test-cases:${problemId}`);
};

module.exports = {
  getProblem,
  getTestCases,
  getProblemWithTestCases,
  invalidateProblem,
  clear,
};
