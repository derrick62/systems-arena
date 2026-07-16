const logger = require("../config/logger");
const { DEFAULT_ROUTE_WARN_MS, findRouteBudget } = require("../config/performanceBudgets");
const {
  getQueryMetrics,
  runWithQueryMetrics,
} = require("../services/queryPerformanceService");

const shouldMeasureRoute = (url = "") =>
  /^\/api\/(?:dashboard|admin|notifications|practice|execution|submissions)(?:\/|$|\?)/.test(url);

const performanceMiddleware = (req, res, next) => {
  if (!shouldMeasureRoute(req.originalUrl)) {
    return next();
  }

  return runWithQueryMetrics(() => {
    const startedAt = process.hrtime.bigint();
    const budget = findRouteBudget(req.method, req.originalUrl);

    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const warnMs = budget?.warnMs || DEFAULT_ROUTE_WARN_MS;
      const queryMetrics = getQueryMetrics();
      const payload = {
      method: req.method,
      path: req.originalUrl,
      routeBudget: budget?.name || "api.measured",
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs),
      warnMs,
      contentLength: Number(res.getHeader("content-length") || 0),
      requestId: req.id,
        userId: req.user?.userId || null,
        databaseQueryCount: queryMetrics.count,
        databaseDurationMs: Math.round(queryMetrics.durationMs),
        duplicateDatabaseQueryGroups: queryMetrics.duplicateGroups.length,
      };

      if (queryMetrics.duplicateGroups.length) {
        payload.duplicateQueries = queryMetrics.duplicateGroups.slice(0, 5);
      }

      if (durationMs > warnMs) {
        logger.warn(payload, "API route exceeded performance budget");
      } else {
        logger.info(payload, "API route timing");
      }
    });

    return next();
  });
};

module.exports = performanceMiddleware;
