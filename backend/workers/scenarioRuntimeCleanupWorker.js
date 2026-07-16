const logger = require("../config/logger");
const scenarioRuntimeService = require("../services/scenarioRuntimeService");

let timer = null;

const start = ({ intervalMs = 60000 } = {}) => {
  if (timer) return;
  const sweep = async () => {
    try {
      const cleaned = await scenarioRuntimeService.cleanupExpired();
      if (cleaned) logger.info({ cleaned }, "Expired scenario runtimes cleaned");
    } catch (error) {
      logger.error({ err: error }, "Scenario runtime cleanup failed");
    }
  };
  timer = setInterval(sweep, intervalMs);
  timer.unref();
  sweep();
};

const stop = () => {
  if (timer) clearInterval(timer);
  timer = null;
};

module.exports = { start, stop };
