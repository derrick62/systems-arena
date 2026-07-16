const db = require("../config/database");

const mapDocument = (row) => ({
  documentKey: row.document_key,
  title: row.title,
  version: row.version,
  effectiveDate: row.effective_date,
  publicPath: row.public_path,
  summary: row.summary,
  requiredForRegistration: Boolean(row.required_for_registration),
});

const getCurrentDocuments = async (queryRunner = db) => {
  const [rows] = await queryRunner.query(
    `SELECT document_key, title, version, effective_date, public_path,
            summary, required_for_registration
       FROM legal_documents
      WHERE is_public = TRUE
        AND effective_date <= CURRENT_DATE()
      ORDER BY required_for_registration DESC, document_key`,
  );
  return rows.map(mapDocument);
};

const getRequiredDocuments = async (queryRunner = db) => {
  const [rows] = await queryRunner.query(
    `SELECT document_key, title, version, effective_date, public_path,
            summary, required_for_registration
       FROM legal_documents
      WHERE required_for_registration = TRUE
        AND effective_date <= CURRENT_DATE()
      ORDER BY document_key`,
  );
  return rows.map(mapDocument);
};

const getAcceptanceStatus = async (userId, queryRunner = db) => {
  const [rows] = await queryRunner.query(
    `SELECT ld.document_key, ld.version
       FROM legal_documents ld
       LEFT JOIN user_legal_acceptances ula
         ON ula.user_id = ?
        AND ula.document_key = ld.document_key
        AND ula.document_version = ld.version
      WHERE ld.required_for_registration = TRUE
        AND ld.effective_date <= CURRENT_DATE()
        AND ula.acceptance_id IS NULL
      ORDER BY ld.document_key`,
    [userId],
  );
  return {
    current: rows.length === 0,
    missingDocuments: rows.map((row) => ({
      documentKey: row.document_key,
      version: row.version,
    })),
  };
};

const getClientIp = (req) => {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 45);
  }
  return String(req.ip || req.socket?.remoteAddress || "").slice(0, 45) || null;
};

const recordCurrentAcceptance = async ({ req, userId, queryRunner = db }) => {
  const ipAddress = getClientIp(req);
  const userAgent = String(req.headers?.["user-agent"] || "").slice(0, 255) || null;
  const requiredDocuments = await getRequiredDocuments(queryRunner);

  if (requiredDocuments.length === 0) return [];

  const values = requiredDocuments.map((document) => [
    userId,
    document.documentKey,
    document.version,
    ipAddress,
    userAgent,
  ]);

  await queryRunner.query(
    `INSERT IGNORE INTO user_legal_acceptances
      (user_id, document_key, document_version, ip_address, user_agent)
     VALUES ?`,
    [values],
  );
  await queryRunner.query(
    "UPDATE users SET terms_accepted_at = NOW() WHERE user_id = ?",
    [userId],
  );
  return requiredDocuments;
};

module.exports = {
  getAcceptanceStatus,
  getCurrentDocuments,
  getRequiredDocuments,
  recordCurrentAcceptance,
};
