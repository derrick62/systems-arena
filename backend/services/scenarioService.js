const crypto = require("crypto");
const scenarioModel = require("../models/scenarioModel");
const { AppError } = require("../middleware/errorHandler");

const listScenarios = () => scenarioModel.listPublished();

const getScenario = async (slug) => {
  const scenario = await scenarioModel.findPublishedBySlug(String(slug || "").trim());
  if (!scenario) throw new AppError("Scenario not found.", 404, "SCENARIO_NOT_FOUND");
  return scenario;
};

const startSession = async ({ slug, userId }) => {
  const scenario = await getScenario(slug);
  return scenarioModel.createSession({
    publicId: crypto.randomUUID(),
    userId,
    scenarioId: scenario.scenarioId,
    versionId: scenario.versionId,
  });
};

const getSession = async ({ publicId, userId }) => {
  const session = await scenarioModel.findSessionForUser({ publicId, userId });
  if (!session) throw new AppError("Incident session not found.", 404, "INCIDENT_SESSION_NOT_FOUND");
  return session;
};

module.exports = { listScenarios, getScenario, startSession, getSession };
