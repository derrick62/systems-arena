const legalDocumentService = require("../services/legalDocumentService");

const acceptanceCache = new Map();
const CACHE_TTL_MS = 30000;

const clearLegalAcceptanceCache = (userId) => {
  acceptanceCache.delete(String(userId));
};

const getStatus = async (userId) => {
  const key = String(userId);
  const cached = acceptanceCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.status;
  const status = await legalDocumentService.getAcceptanceStatus(userId);
  acceptanceCache.set(key, { status, expiresAt: Date.now() + CACHE_TTL_MS });
  return status;
};

const requireCurrentLegalAcceptance = async (req, res, next) => {
  try {
    const status = await getStatus(req.user?.userId);
    if (!status.current) {
      return res.status(428).json({
        success: false,
        message: "Accept the current required policies before continuing.",
        error: "LEGAL_REACCEPTANCE_REQUIRED",
        missingDocuments: status.missingDocuments,
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  clearLegalAcceptanceCache,
  requireCurrentLegalAcceptance,
};
