const db = require("../../config/database");
const sessionService = require("../../services/sessionService");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");

const parsePaging = (query = {}) => ({
  limit: Math.min(parseInt(query.limit || "25", 10) || 25, 100),
  offset: Math.max(parseInt(query.offset || "0", 10) || 0, 0),
});

const pagingMeta = ({ limit, offset, rowCount }) => ({
  limit,
  offset,
  count: Math.min(rowCount, limit),
  hasMore: rowCount > limit,
});

const getSessions = async (req, res, next) => {
  try {
    const { status } = req.query;
    const paging = parsePaging(req.query);

    let query = `
            SELECT s.session_id, s.status, s.winner_id, s.created_at,
                   s.player1_lives, s.player2_lives,
                   p1.username AS player1_name, p2.username AS player2_name,
                   c.name AS concept_name,
                   COALESCE(rc.total_rounds, 0) AS total_rounds,
                   COALESCE(rc.completed_rounds, 0) AS completed_rounds
            FROM sessions s
            JOIN users p1 ON s.player1_id = p1.user_id
            JOIN users p2 ON s.player2_id = p2.user_id
            LEFT JOIN concepts c ON s.selected_concept_id = c.concept_id
            LEFT JOIN (
              SELECT session_id,
                     COUNT(*) AS total_rounds,
                     SUM(status = 'ended') AS completed_rounds
                FROM rounds
               GROUP BY session_id
            ) rc ON rc.session_id = s.session_id
        `;

    const params = [];
    const filters = [];

    if (status === "active") {
      filters.push("s.status = 'active'");
    } else if (status === "completed") {
      filters.push("s.status = 'completed'");
    }

    if (String(req.query.concept || "").trim() && req.query.concept !== "all") {
      filters.push("c.name = ?");
      params.push(req.query.concept);
    }

    if (String(req.query.search || "").trim()) {
      const rawSearch = String(req.query.search).trim().replace(/^#/, "");
      const search = `%${rawSearch}%`;
      filters.push(`(
        CAST(s.session_id AS CHAR) LIKE ?
        OR p1.username LIKE ?
        OR p2.username LIKE ?
        OR c.name LIKE ?
      )`);
      params.push(search, search, search, search);
    }

    if (filters.length) query += ` WHERE ${filters.join(" AND ")}`;

    const sortSql = {
      oldest: "s.created_at ASC",
      rounds: "completed_rounds DESC",
      damaged: "(s.player1_lives + s.player2_lives) ASC",
      newest: "s.created_at DESC",
    }[req.query.sort] || "s.created_at DESC";

    query += ` ORDER BY ${sortSql} LIMIT ? OFFSET ?`;
    params.push(paging.limit + 1, paging.offset);

    const [sessions] = await db.query(query, params);

    return res.json({
      success: true,
      data: sessions.slice(0, paging.limit),
      meta: pagingMeta({ ...paging, rowCount: sessions.length }),
    });
  } catch (error) {
    console.error("Get sessions error:", error);
    return next(new AppError("Failed to fetch sessions", 500, "SESSIONS_FAILED"));
  }
};

const getSessionDetail = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [sessions] = await db.query(
      `SELECT s.*, 
                    p1.username AS player1_name, p2.username AS player2_name,
                    c.name AS concept_name
             FROM sessions s
             JOIN users p1 ON s.player1_id = p1.user_id
             JOIN users p2 ON s.player2_id = p2.user_id
             LEFT JOIN concepts c ON s.selected_concept_id = c.concept_id
             WHERE s.session_id = ?`,
      [id],
    );

    if (sessions.length === 0) {
      throw new AppError("Session not found", 404, "NOT_FOUND");
    }

    const session = sessions[0];

    const [rounds] = await db.query(
      `SELECT r.*, p.title AS problem_title, p.difficulty,
                    w.username AS winner_name
             FROM rounds r
             JOIN problems p ON r.problem_id = p.problem_id
             LEFT JOIN users w ON r.winner_id = w.user_id
             WHERE r.session_id = ?
             ORDER BY r.round_number ASC`,
      [id],
    );

    let submissions = [];
    if (rounds.length > 0) {
      const roundIds = rounds.map((round) => round.round_id);
      const placeholders = roundIds.map(() => "?").join(", ");
      [submissions] = await db.query(
        `SELECT s.*, u.username
         FROM submissions s
         JOIN users u ON s.user_id = u.user_id
         WHERE s.round_id IN (${placeholders})
         ORDER BY s.round_id ASC, s.submitted_at ASC, s.submission_id ASC`,
        roundIds,
      );
    }

    const submissionsByRound = new Map();
    for (const submission of submissions) {
      const list = submissionsByRound.get(submission.round_id) || [];
      list.push(submission);
      submissionsByRound.set(submission.round_id, list);
    }
    for (const round of rounds) {
      round.submissions = submissionsByRound.get(round.round_id) || [];
    }

    return res.json({
      success: true,
      data: {
        ...session,
        rounds,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to fetch session details", 500, "SESSION_DETAIL_FAILED"));
  }
};

const forceEndSession = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const { id } = req.params;

    const [sessions] = await db.query("SELECT * FROM sessions WHERE session_id = ?", [id]);

    if (sessions.length === 0) {
      throw new AppError("Session not found", 404, "NOT_FOUND");
    }

    const session = sessions[0];

    if (session.status === "completed") {
      throw new AppError("Session is already completed", 400, "ALREADY_COMPLETED");
    }

    let winnerId = null;
    if (session.player1_lives > session.player2_lives) {
      winnerId = session.player1_id;
    } else if (session.player2_lives > session.player1_lives) {
      winnerId = session.player2_id;
    }

    await sessionService.endSession(id, winnerId);

    const io = req.app.get("io");
    if (io) {
      io.to(`session:${id}`).emit("match:forfeited", {
        forfeitedBy: null,
        winnerId,
        message: "Match ended by admin",
      });
    }

    console.log(`Admin force-ended session ${id}. Winner: ${winnerId || "Draw"}`);
    await recordAudit(req, {
      action: "session.force_end",
      entityType: "session",
      entityId: id,
      summary: `Force-ended session ${id}`,
      metadata: { winnerId },
    });

    return res.json({
      success: true,
      message: "Session force-ended successfully",
      data: { session_id: id, winner_id: winnerId },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to end session", 500, "FORCE_END_FAILED"));
  }
};

module.exports = {
  getSessions,
  getSessionDetail,
  forceEndSession,
};
