const { AsyncLocalStorage } = require("node:async_hooks");

const storage = new AsyncLocalStorage();

const normalizeSql = (sql = "") => String(sql)
  .replace(/\s+/g, " ")
  .trim()
  .replace(/\b\d+\b/g, "?")
  .replace(/'(?:''|[^'])*'/g, "?");

const runWithQueryMetrics = (callback) => storage.run({ queries: [] }, callback);

const recordQuery = ({ sql, durationMs }) => {
  const context = storage.getStore();
  if (!context) return;

  context.queries.push({
    sql: normalizeSql(sql),
    durationMs: Number(durationMs),
  });
};

const getQueryMetrics = () => {
  const queries = storage.getStore()?.queries || [];
  const grouped = new Map();

  for (const query of queries) {
    const current = grouped.get(query.sql) || { sql: query.sql, count: 0, durationMs: 0 };
    current.count += 1;
    current.durationMs += query.durationMs;
    grouped.set(query.sql, current);
  }

  return {
    count: queries.length,
    durationMs: queries.reduce((total, query) => total + query.durationMs, 0),
    duplicateGroups: [...grouped.values()]
      .filter((query) => query.count > 1)
      .sort((a, b) => b.durationMs - a.durationMs),
  };
};

module.exports = {
  getQueryMetrics,
  normalizeSql,
  recordQuery,
  runWithQueryMetrics,
};
