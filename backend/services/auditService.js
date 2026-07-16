/**
 * auditService.js
 * ---------------
 * Durable audit trail for sensitive admin mutations.
 *
 * Audit logging should never contain secrets or full source payloads. Store the
 * actor, action, target, and small metadata that helps operators understand
 * what changed during an incident or review.
 */

const db = require("../config/database");
const logger = require("../config/logger");

const MAX_USER_AGENT_LENGTH = 255;

const safeJson = (value) => {
  if (!value || typeof value !== "object") return null;
  return JSON.stringify(value);
};

const getIpAddress = (req) =>
  req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
  req.ip ||
  req.socket?.remoteAddress ||
  null;

const inferCategory = (action = "") => {
  if (action.startsWith("user.")) return "security";
  if (action.startsWith("problem.bulk_import")) return "import";
  if (action.startsWith("problem.") || action.startsWith("concept.") || action.startsWith("level.")) return "content";
  if (action.startsWith("settings.")) return "settings";
  if (action.startsWith("session.")) return "session";
  return "system";
};

const inferSeverity = (action = "") => {
  if (action.includes("role") || action.includes("toggle_disable")) return "warning";
  if (action.includes("delete") || action.includes("archive") || action.includes("force_end")) return "warning";
  return "info";
};

const normalizeAuditField = (value, allowed, fallback) => {
  const normalized = String(value || "").trim().toLowerCase();
  return allowed.has(normalized) ? normalized : fallback;
};

/**
 * Record a sensitive admin action.
 *
 * The helper logs failures but does not throw. Admin actions should not appear
 * successful solely because audit logging failed, but in controlled beta we
 * prefer preserving the user workflow and surfacing the audit failure in logs.
 * Production deployments should alert on these failures.
 */
const recordAdminAction = async (req, entry) => {
  const adminUserId = req.user?.userId || null;
  const userAgent = String(req.headers["user-agent"] || "").slice(
    0,
    MAX_USER_AGENT_LENGTH,
  );
  const category = normalizeAuditField(
    entry.category || inferCategory(entry.action),
    new Set(["security", "content", "settings", "session", "import", "system"]),
    "system",
  );
  const severity = normalizeAuditField(
    entry.severity || inferSeverity(entry.action),
    new Set(["info", "warning", "critical"]),
    "info",
  );
  const status = normalizeAuditField(
    entry.status || "success",
    new Set(["success", "failed", "denied"]),
    "success",
  );

  try {
    await db.query(
      `INSERT INTO admin_audit_logs
       (admin_user_id, action, category, severity, status, entity_type, entity_id, summary, metadata, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        adminUserId,
        entry.action,
        category,
        severity,
        status,
        entry.entityType,
        entry.entityId ? String(entry.entityId) : null,
        entry.summary,
        safeJson(entry.metadata),
        getIpAddress(req),
        userAgent || null,
      ],
    );
  } catch (error) {
    logger.error(
      {
        err: error,
        adminUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
      },
      "Failed to write admin audit log",
    );
  }
};

const listAdminActions = async ({
  limit = 50,
  offset = 0,
  action,
  entityType,
  adminUserId,
  dateFrom,
  dateTo,
  category,
  severity,
  status,
}) => {
  const filters = [];
  const params = [];

  if (action) {
    filters.push("aal.action = ?");
    params.push(action);
  }

  if (entityType) {
    filters.push("aal.entity_type = ?");
    params.push(entityType);
  }

  if (adminUserId) {
    filters.push("aal.admin_user_id = ?");
    params.push(adminUserId);
  }

  if (dateFrom) {
    filters.push("aal.created_at >= ?");
    params.push(dateFrom);
  }

  if (dateTo) {
    filters.push("aal.created_at <= ?");
    params.push(dateTo);
  }

  if (category) {
    filters.push("aal.category = ?");
    params.push(category);
  }

  if (severity) {
    filters.push("aal.severity = ?");
    params.push(severity);
  }

  if (status) {
    filters.push("aal.status = ?");
    params.push(status);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

  const [rows] = await db.query(
    `SELECT aal.audit_id, aal.admin_user_id, u.username AS admin_username,
            aal.action, aal.category, aal.severity, aal.status, aal.entity_type, aal.entity_id, aal.summary,
            aal.metadata, aal.ip_address, aal.user_agent, aal.created_at
     FROM admin_audit_logs aal
     LEFT JOIN users u ON aal.admin_user_id = u.user_id
     ${where}
     ORDER BY aal.created_at DESC, aal.audit_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return rows.map((row) => ({
    ...row,
    metadata:
      typeof row.metadata === "string" && row.metadata
        ? JSON.parse(row.metadata)
        : row.metadata,
  }));
};

module.exports = {
  recordAdminAction,
  listAdminActions,
};
