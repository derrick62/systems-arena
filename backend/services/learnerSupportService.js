/**
 * learnerSupportService.js
 * ------------------------
 * Turns learner activity and progress evidence into an admin support surface.
 */

const db = require("../config/database");
const practiceRecoveryService = require("./practiceRecoveryService");
const recommendationService = require("./recommendationService");

const SUPPORT_STATUSES = new Set(["open", "watching", "resolved"]);

const toNumber = (value) => Number(value || 0);

const parseJson = (value) => {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return {};
  }
};

const buildRiskLabels = (signals = {}) => {
  const labels = [];
  const inactiveDays = signals.inactiveDays == null ? null : toNumber(signals.inactiveDays);
  const skipped = toNumber(signals.skipEvents);
  const failed = toNumber(signals.failedAttempts);
  const arenaAttempted = toNumber(signals.arenaAttempted);
  const arenaCorrect = toNumber(signals.arenaCorrect);
  const arenaSuccessRate = arenaAttempted > 0 ? Math.round((arenaCorrect / arenaAttempted) * 100) : null;

  if (inactiveDays !== null && inactiveDays >= 7) {
    labels.push({
      key: "inactive",
      label: "Inactive",
      severity: inactiveDays >= 14 ? "high" : "medium",
      detail: `No activity for ${inactiveDays} day${inactiveDays === 1 ? "" : "s"}.`,
    });
  }

  if (skipped >= 2) {
    labels.push({
      key: "repeated_skips",
      label: "Repeated skips",
      severity: skipped >= 4 ? "high" : "medium",
      detail: `${skipped} skipped practice item${skipped === 1 ? "" : "s"}.`,
    });
  }

  if (failed >= 4) {
    labels.push({
      key: "repeated_failures",
      label: "Repeated failures",
      severity: failed >= 8 ? "high" : "medium",
      detail: `${failed} unsolved practice attempt${failed === 1 ? "" : "s"}.`,
    });
  }

  if (arenaAttempted >= 2 && arenaSuccessRate < 30) {
    labels.push({
      key: "low_arena_transfer",
      label: "Low arena transfer",
      severity: "medium",
      detail: `${arenaSuccessRate}% correct across ${arenaAttempted} arena submission${arenaAttempted === 1 ? "" : "s"}.`,
    });
  }

  return labels;
};

const scoreRisk = (labels = []) =>
  labels.reduce((score, label) => score + (label.severity === "high" ? 3 : 2), 0);

const mapSupportRow = (row) => {
  const signals = {
    inactiveDays: row.inactive_days == null ? null : toNumber(row.inactive_days),
    skipEvents: toNumber(row.skip_events),
    failedAttempts: toNumber(row.failed_attempts),
    practiceSeconds: toNumber(row.practice_seconds),
    arenaAttempted: toNumber(row.arena_attempted),
    arenaCorrect: toNumber(row.arena_correct),
    lastActivityAt: row.last_activity_at,
  };
  const riskLabels = buildRiskLabels(signals);

  return {
    userId: row.user_id,
    username: row.username,
    email: row.email,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    activeSecondsTotal: toNumber(row.active_seconds_total),
    supportStatus: row.support_status || "open",
    latestNote: row.latest_note || null,
    latestNoteAt: row.latest_note_at || null,
    signals,
    riskLabels,
    riskScore: scoreRisk(riskLabels),
  };
};

const getLearnerSignals = async (userId) => {
  const [rows] = await db.query(
    `SELECT
       u.user_id,
       u.username,
       u.email,
       u.created_at,
       uact.last_seen_at,
       COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
       DATEDIFF(NOW(), COALESCE(uact.last_seen_at, MAX(upp.last_attempted_at), u.created_at)) AS inactive_days,
       COALESCE(SUM(upp.skip_count), 0) AS skip_events,
       COALESCE(SUM(CASE WHEN upp.status <> 'solved' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
       COALESCE(SUM(upp.time_spent_seconds), 0) AS practice_seconds,
       MAX(upp.last_attempted_at) AS last_practice_at,
       GREATEST(
         COALESCE(uact.last_seen_at, u.created_at),
         COALESCE(MAX(upp.last_attempted_at), u.created_at)
       ) AS last_activity_at,
       COUNT(DISTINCT s.problem_id) AS arena_attempted,
       COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.problem_id END) AS arena_correct,
       lsn.status AS support_status,
       lsn.note AS latest_note,
       lsn.created_at AS latest_note_at
     FROM users u
     LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
     LEFT JOIN user_activity_summary uact ON uact.user_id = u.user_id
     LEFT JOIN user_practice_progress upp ON upp.user_id = u.user_id
     LEFT JOIN submissions s ON s.user_id = u.user_id
     LEFT JOIN learner_support_notes lsn
       ON lsn.note_id = (
         SELECT note_id
         FROM learner_support_notes latest
         WHERE latest.user_id = u.user_id
         ORDER BY latest.created_at DESC, latest.note_id DESC
         LIMIT 1
       )
     WHERE u.user_id = ?
     GROUP BY u.user_id, u.username, u.email, u.created_at,
              uact.last_seen_at,
              COALESCE(uact.active_seconds_total, 0),
              lsn.status, lsn.note, lsn.created_at`,
    [userId],
  );

  return rows[0] ? mapSupportRow(rows[0]) : null;
};

const getInterventionQueue = async ({ limit = 50, status = "all" } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100));
  const [rows] = await db.query(
    `SELECT
       u.user_id,
       u.username,
       u.email,
       u.created_at,
       uact.last_seen_at,
       COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
       DATEDIFF(NOW(), COALESCE(uact.last_seen_at, MAX(upp.last_attempted_at), u.created_at)) AS inactive_days,
       COALESCE(SUM(upp.skip_count), 0) AS skip_events,
       COALESCE(SUM(CASE WHEN upp.status <> 'solved' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
       COALESCE(SUM(upp.time_spent_seconds), 0) AS practice_seconds,
       GREATEST(
         COALESCE(uact.last_seen_at, u.created_at),
         COALESCE(MAX(upp.last_attempted_at), u.created_at)
       ) AS last_activity_at,
       COUNT(DISTINCT s.problem_id) AS arena_attempted,
       COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.problem_id END) AS arena_correct,
       lsn.status AS support_status,
       lsn.note AS latest_note,
       lsn.created_at AS latest_note_at
     FROM users u
     LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
     LEFT JOIN user_activity_summary uact ON uact.user_id = u.user_id
     LEFT JOIN user_practice_progress upp ON upp.user_id = u.user_id
     LEFT JOIN submissions s ON s.user_id = u.user_id
     LEFT JOIN learner_support_notes lsn
       ON lsn.note_id = (
         SELECT note_id
         FROM learner_support_notes latest
         WHERE latest.user_id = u.user_id
         ORDER BY latest.created_at DESC, latest.note_id DESC
         LIMIT 1
       )
     WHERE u.disabled_at IS NULL
       AND ul.anonymized_at IS NULL
     GROUP BY u.user_id, u.username, u.email, u.created_at,
              uact.last_seen_at,
              COALESCE(uact.active_seconds_total, 0),
              lsn.status, lsn.note, lsn.created_at
     LIMIT ?`,
    [safeLimit * 4],
  );

  return rows
    .map(mapSupportRow)
    .filter((item) => item.riskLabels.length > 0)
    .filter((item) => status === "all" || item.supportStatus === status)
    .sort((a, b) => b.riskScore - a.riskScore || toNumber(b.signals.inactiveDays) - toNumber(a.signals.inactiveDays))
    .slice(0, safeLimit);
};

const getLearnerSupportDetail = async (userId) => {
  const learner = await getLearnerSignals(userId);
  if (!learner) return null;

  const [activityEvents] = await db.query(
    `SELECT event_id, event_type, context, entity_type, entity_id,
            duration_seconds, metadata, created_at
       FROM user_activity_events
      WHERE user_id = ?
      ORDER BY created_at DESC, event_id DESC
      LIMIT 40`,
    [userId],
  );

  const [practiceTimeline] = await db.query(
    `SELECT upp.progress_id, upp.status, upp.attempts, upp.skip_count,
            upp.time_spent_seconds, upp.last_skip_reason, upp.last_attempted_at,
            upp.solved_at, p.problem_id, p.title AS problem_title,
            p.difficulty, c.concept_id, c.name AS concept_name
       FROM user_practice_progress upp
       JOIN problems p ON p.problem_id = upp.problem_id
       JOIN concepts c ON c.concept_id = p.concept_id
      WHERE upp.user_id = ?
      ORDER BY upp.last_attempted_at DESC, upp.progress_id DESC
      LIMIT 25`,
    [userId],
  );

  const [notes] = await db.query(
    `SELECT lsn.note_id, lsn.user_id, lsn.admin_user_id, admin.username AS admin_username,
            lsn.status, lsn.note, lsn.created_at
       FROM learner_support_notes lsn
       LEFT JOIN users admin ON admin.user_id = lsn.admin_user_id
      WHERE lsn.user_id = ?
      ORDER BY lsn.created_at DESC, lsn.note_id DESC
      LIMIT 20`,
    [userId],
  );

  const recoveryQueue = await practiceRecoveryService.getRecoveryQueue({ userId, limit: 3 });
  const recommendation = await recommendationService.getUserNextAction({ userId });

  return {
    ...learner,
    recommendation,
    recoveryQueue,
    activityTimeline: activityEvents.map((event) => ({
      eventId: event.event_id,
      eventType: event.event_type,
      context: event.context,
      entityType: event.entity_type,
      entityId: event.entity_id,
      durationSeconds: toNumber(event.duration_seconds),
      metadata: parseJson(event.metadata),
      createdAt: event.created_at,
    })),
    practiceTimeline: practiceTimeline.map((item) => ({
      progressId: item.progress_id,
      status: item.status,
      attempts: toNumber(item.attempts),
      skipCount: toNumber(item.skip_count),
      timeSpentSeconds: toNumber(item.time_spent_seconds),
      lastSkipReason: item.last_skip_reason,
      lastAttemptedAt: item.last_attempted_at,
      solvedAt: item.solved_at,
      problemId: item.problem_id,
      problemTitle: item.problem_title,
      difficulty: item.difficulty,
      conceptId: item.concept_id,
      conceptName: item.concept_name,
    })),
    supportNotes: notes.map((note) => ({
      noteId: note.note_id,
      userId: note.user_id,
      adminUserId: note.admin_user_id,
      adminUsername: note.admin_username,
      status: note.status,
      note: note.note,
      createdAt: note.created_at,
    })),
  };
};

const addSupportNote = async ({ userId, adminUserId, status = "open", note = "" } = {}) => {
  const cleanStatus = SUPPORT_STATUSES.has(status) ? status : "open";
  const cleanNote = String(note || "").trim().slice(0, 2000);

  const [result] = await db.query(
    `INSERT INTO learner_support_notes (user_id, admin_user_id, status, note)
     VALUES (?, ?, ?, ?)`,
    [userId, adminUserId || null, cleanStatus, cleanNote],
  );

  return {
    noteId: result.insertId,
    userId,
    adminUserId: adminUserId || null,
    status: cleanStatus,
    note: cleanNote,
  };
};

module.exports = {
  SUPPORT_STATUSES,
  buildRiskLabels,
  getInterventionQueue,
  getLearnerSupportDetail,
  addSupportNote,
};
