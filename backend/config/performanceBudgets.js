const DEFAULT_ROUTE_WARN_MS = 500;

const routeBudgets = [
  { method: "GET", pattern: /^\/api\/dashboard\/summary(?:\?|$)/, warnMs: 200, name: "dashboard.summary" },
  { method: "GET", pattern: /^\/api\/admin\/(?:users|sessions|problems)(?:\?|$)/, warnMs: 350, name: "admin.table" },
  { method: "GET", pattern: /^\/api\/notifications(?:\/|$|\?)/, warnMs: 250, name: "notifications" },
  { method: "GET", pattern: /^\/api\/practice(?:\/|$|\?)/, warnMs: 350, name: "practice.read" },
  { method: "POST", pattern: /^\/api\/practice\/submit(?:\?|$)/, warnMs: 1500, name: "practice.submit" },
  { method: "POST", pattern: /^\/api\/execution\/run(?:\?|$)/, warnMs: 1200, name: "execution.preview" },
  { method: "POST", pattern: /^\/api\/submissions\/submit(?:\?|$)/, warnMs: 300, name: "submission.enqueue" },
];

const findRouteBudget = (method, originalUrl = "") =>
  routeBudgets.find(
    (budget) =>
      budget.method === String(method || "").toUpperCase() &&
      budget.pattern.test(originalUrl),
  ) || null;

module.exports = {
  DEFAULT_ROUTE_WARN_MS,
  routeBudgets,
  findRouteBudget,
  adminTableMaxRows: 100,
};
