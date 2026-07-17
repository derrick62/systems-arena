const evidenceModel = require("../models/scenarioEvidenceModel");

let ioInstance = null;
const setIO = (io) => { ioInstance = io; };

const append = async ({ userId, publicId, ...evidence }, connection) => {
  const item = await evidenceModel.append(evidence, connection);
  if (ioInstance && userId) ioInstance.to(`user:${userId}`).emit("scenario:evidence", { publicId, evidence: item });
  return item;
};

const list = ({ publicId, userId, query = {} }) => evidenceModel.listForOwnedSession({
  publicId, userId, afterId: query.afterId, category: query.category,
  source: query.source, severity: query.severity,
  search: String(query.search || "").trim().slice(0, 100), limit: query.limit,
});

module.exports = { setIO, append, list };
