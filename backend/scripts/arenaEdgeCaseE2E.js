/**
 * Arena edge-case end-to-end logic test.
 *
 * This intentionally drives the same route/controller/service stack the Arena
 * uses, while keeping the data isolated to generated e2e users that are cleaned
 * up at the end of the run.
 */

process.env.ARENA_E2E_DISABLE_ROUND_TIMERS = "1";

const express = require("express");
const request = require("supertest");
const bcrypt = require("bcryptjs");

const db = require("../config/database");
const jwt = require("../config/jwt");
const matchRoutes = require("../routes/matchRoutes");
const submissionRoutes = require("../routes/submissionRoutes");
const { errorHandler } = require("../middleware/errorHandler");
const roundModel = require("../models/roundModel");
const roundService = require("../services/roundService");
const sessionService = require("../services/sessionService");
const submissionService = require("../services/submissionService");
const problemService = require("../services/problemService");
const problemModel = require("../models/problemModel");
const {
  submissionQueue,
  connection: redisConnection,
  isInline: inlineSubmissionQueue,
} = require("../queues/submissionQueue");

const assert = (condition, message, details = {}) => {
  if (!condition) {
    const error = new Error(message);
    error.details = details;
    throw error;
  }
};

const pass = (name, details = "") => {
  console.log(`PASS ${name}${details ? `: ${details}` : ""}`);
};

const fail = (name, error) => {
  console.error(`FAIL ${name}: ${error.message}`);
  if (error.details && Object.keys(error.details).length > 0) {
    console.error(JSON.stringify(error.details, null, 2));
  }
};

const app = express();
app.use(express.json());
app.set("io", { to: () => ({ emit: () => {} }) });
app.use("/api/match", matchRoutes);
app.use("/api/submissions", submissionRoutes);
app.use(errorHandler);

const runId = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
const createdUserIds = [];
const createdSessionIds = [];

const tokenFor = (userId) => jwt.signToken({ userId, is_admin: false });
const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createUser(label) {
  const username = `e2e_arena_${label}_${runId}`.slice(0, 60);
  const email = `${username}@example.test`;
  const password = await bcrypt.hash("ArenaE2Epass!123", 12);

  const [result] = await db.query(
    "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
    [username, email, password],
  );

  const userId = result.insertId;
  createdUserIds.push(userId);
  await db.query(
    "INSERT IGNORE INTO user_stats (user_id, total_matches, wins, losses, elo) VALUES (?, 0, 0, 0, 1200)",
    [userId],
  );

  return { userId, username, token: tokenFor(userId) };
}

async function findReadyConceptId() {
  const concepts = await problemModel.getAllConcepts();

  for (const concept of concepts) {
    const problems = await problemService.getProblemsForMatch(concept.concept_id);
    if (problems.length >= 5) {
      return concept.concept_id;
    }
  }

  throw new Error("No concept has at least five competition-ready problems for arena e2e.");
}

async function createCompetitiveMatch(player1, player2, conceptId) {
  const response = await request(app)
    .post("/api/match/create")
    .set(auth(player1.token))
    .send({
      mode: "competitive",
      opponentId: player2.userId,
      conceptId,
    });

  assert(response.status === 200, "Match creation failed", {
    status: response.status,
    body: response.body,
  });

  const sessionId = response.body.data.session.session_id;
  createdSessionIds.push(sessionId);
  return {
    sessionId,
    roundId: response.body.data.currentRound.round_id,
  };
}

async function forceCodingRound(roundId) {
  await db.query(
    `UPDATE rounds
     SET status = 'coding',
         start_time = DATE_SUB(NOW(), INTERVAL 1 DAY),
         reading_end_time = DATE_SUB(NOW(), INTERVAL 12 HOUR),
         end_time = DATE_ADD(NOW(), INTERVAL 1 DAY)
     WHERE round_id = ?`,
    [roundId],
  );
}

async function submitOfficial({ user, roundId, key, code = "int main(){return 0;}" }) {
  const response = await request(app)
    .post("/api/submissions/submit")
    .set(auth(user.token))
    .send({
      roundId,
      language: "cpp",
      code,
      idempotencyKey: key,
    });

  assert(response.status === 200, "Official submit request failed", {
    status: response.status,
    body: response.body,
  });

  return response.body;
}

async function processQueuedSubmission(jobId) {
  const job = await submissionQueue.getJob(jobId);
  assert(job, "Queued submission job was not found", { jobId });
  if (inlineSubmissionQueue) {
    const deadline = Date.now() + 30000;
    while (!["completed", "failed"].includes(job.status) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    assert(job.status === "completed", "Inline submission job did not complete", {
      jobId,
      status: job.status,
      failedReason: job.failedReason,
    });
    return job.returnvalue;
  }
  return submissionService.processSubmissionJob(job.data);
}

async function cleanup() {
  if (createdSessionIds.length > 0) {
    const [rounds] = await db.query(
      `SELECT round_id FROM rounds WHERE session_id IN (${createdSessionIds.map(() => "?").join(",")})`,
      createdSessionIds,
    );
    const roundIds = rounds.map((round) => round.round_id);

    if (roundIds.length > 0) {
      roundIds.forEach((roundId) => roundService.cancelRoundTimers(roundId));
      await db.query(
        `DELETE FROM submissions WHERE round_id IN (${roundIds.map(() => "?").join(",")})`,
        roundIds,
      );
      await db.query(
        `DELETE FROM rounds WHERE round_id IN (${roundIds.map(() => "?").join(",")})`,
        roundIds,
      );
    }

    await db.query(
      `DELETE FROM session_problems WHERE session_id IN (${createdSessionIds.map(() => "?").join(",")})`,
      createdSessionIds,
    );
    await db.query(
      `DELETE FROM sessions WHERE session_id IN (${createdSessionIds.map(() => "?").join(",")})`,
      createdSessionIds,
    );
  }

  if (createdUserIds.length > 0) {
    await db.query(
      `DELETE FROM user_stats WHERE user_id IN (${createdUserIds.map(() => "?").join(",")})`,
      createdUserIds,
    );
    await db.query(
      `DELETE FROM users WHERE user_id IN (${createdUserIds.map(() => "?").join(",")})`,
      createdUserIds,
    );
  }
}

async function runCase(name, fn) {
  try {
    await fn();
    pass(name);
  } catch (error) {
    fail(name, error);
    throw error;
  }
}

async function waitFor(description, predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function run() {
  console.log("\nLiveCode Arena edge-case e2e\n");

  const player1 = await createUser("p1");
  const player2 = await createUser("p2");
  const readyConceptId = await findReadyConceptId();

  await runCase("active match recovery and dynamic match metadata", async () => {
    const match = await createCompetitiveMatch(player1, player2, readyConceptId);

    const state = await request(app)
      .get(`/api/match/${match.sessionId}/state`)
      .set(auth(player1.token));

    assert(state.status === 200, "Match state failed", {
      status: state.status,
      body: state.body,
    });
    assert(state.body.data.serverNow, "Match state does not include serverNow");
    assert(state.body.data.session.maxLives > 0, "Match state does not include maxLives");
    assert(state.body.data.session.totalRounds > 0, "Match state does not include totalRounds");
    assert(state.body.data.round.roundId === match.roundId, "Match state returned the wrong round");

    const active = await request(app)
      .get("/api/match/active")
      .set(auth(player1.token));

    assert(active.status === 200, "Active match recovery request failed", {
      status: active.status,
      body: active.body,
    });
    assert(active.body.data.active === true, "Active match recovery did not find the match");
    assert(
      Number(active.body.data.sessionId) === Number(match.sessionId),
      "Active recovery returned the wrong session",
    );

    await forceCodingRound(match.roundId);

    const firstKey = `arena:e2e:${runId}:p1:r${match.roundId}`;
    const first = await submitOfficial({ user: player1, roundId: match.roundId, key: firstKey });
    assert(first.status === "queued", "First official submit was not queued", first);
    assert(first.submissionId, "First submit did not return a submission id", first);
    assert(!String(first.jobId).includes(":"), "Queue job id was not made BullMQ-safe", first);

    const retry = await submitOfficial({ user: player1, roundId: match.roundId, key: firstKey });
    assert(retry.recovered === true, "Same idempotency key did not recover original attempt", retry);
    assert(
      Number(retry.submissionId) === Number(first.submissionId),
      "Idempotent retry returned a different submission",
      { first, retry },
    );

    const secondAttempt = await submitOfficial({
      user: player1,
      roundId: match.roundId,
      key: `${firstKey}:different`,
    });
    assert(secondAttempt.status === "blocked", "Different second submit was not blocked", secondAttempt);

    const queuedStatus = await request(app)
      .get(`/api/submissions/${first.submissionId}/status`)
      .set(auth(player1.token));
    assert(queuedStatus.body.data.status === "queued", "Queued status recovery failed", queuedStatus.body);

    const processed = await processQueuedSubmission(first.jobId);
    assert(processed.userId === player1.userId, "Processed payload lost user identity", processed);
    assert(processed.roundId === match.roundId, "Processed payload lost round identity", processed);
    assert(processed.submissionId === first.submissionId, "Processed payload lost submission identity", processed);

    const completedStatus = await request(app)
      .get(`/api/submissions/${first.submissionId}/status`)
      .set(auth(player1.token));
    assert(
      completedStatus.body.data.status === "completed",
      "Completed status recovery failed after processing",
      completedStatus.body,
    );

    const player2Submit = await submitOfficial({
      user: player2,
      roundId: match.roundId,
      key: `arena:e2e:${runId}:p2:r${match.roundId}`,
    });
    await processQueuedSubmission(player2Submit.jobId);

    const endedRound = await roundModel.getById(match.roundId);
    assert(endedRound.status === "ended", "Round did not end after both players used failed attempts", endedRound);

    const staleSubmit = await submitOfficial({
      user: player2,
      roundId: match.roundId,
      key: `arena:e2e:${runId}:p2:r${match.roundId}:stale`,
    });
    assert(staleSubmit.status === "blocked", "Ended-round stale submit was not blocked", staleSubmit);

    const duplicateMatch = await request(app)
      .post("/api/match/create")
      .set(auth(player1.token))
      .send({ mode: "competitive", opponentId: player2.userId });
    assert(
      duplicateMatch.status === 409,
      "Active-session guard allowed a second match for active players",
      { status: duplicateMatch.status, body: duplicateMatch.body },
    );
    assert(
      duplicateMatch.body.error === "ACTIVE_SESSION_EXISTS",
      "Active-session guard returned the wrong conflict reason",
      duplicateMatch.body,
    );

    const forfeit = await request(app)
      .post(`/api/match/${match.sessionId}/forfeit`)
      .set(auth(player1.token))
      .send();
    assert(forfeit.status === 200, "Confirmed forfeit failed", {
      status: forfeit.status,
      body: forfeit.body,
    });
    assert(forfeit.body.data.winnerId === player2.userId, "Forfeit winner was not the opponent", forfeit.body);
  });

  await runCase("winner resolution stores match winner before completion", async () => {
    const match = await createCompetitiveMatch(player1, player2, readyConceptId);
    await forceCodingRound(match.roundId);

    await db.query(
      "UPDATE sessions SET player1_lives = 3, player2_lives = 1 WHERE session_id = ?",
      [match.sessionId],
    );

    const result = await roundService.endRound(match.roundId, player1.userId, "e2e_correct");
    assert(result.matchOver === true, "Final winning round did not mark match over", result);
    assert(result.matchWinner === player1.userId, "Round result did not expose the match winner", result);

    const session = await sessionService.getById(match.sessionId);
    assert(session.status === "completed", "Session was not completed after final life loss", session);
    assert(session.winner_id === player1.userId, "Completed session stored the wrong winner", session);

    const activeAfterWin = await request(app)
      .get("/api/match/active")
      .set(auth(player1.token));
    assert(activeAfterWin.body.data.active === false, "Winner still has an active match after completion", activeAfterWin.body);
  });

  await runCase("simultaneous official submits create one durable attempt", async () => {
    const match = await createCompetitiveMatch(player1, player2, readyConceptId);
    await forceCodingRound(match.roundId);

    const [first, second] = await Promise.all([
      submitOfficial({ user: player1, roundId: match.roundId, key: `arena:e2e:${runId}:race:a` }),
      submitOfficial({ user: player1, roundId: match.roundId, key: `arena:e2e:${runId}:race:b` }),
    ]);
    const statuses = [first.status, second.status].sort();
    assert(statuses.join(",") === "blocked,queued", "Concurrent submits were not serialized", { first, second });

    const [rows] = await db.query(
      "SELECT COUNT(*) AS count FROM submissions WHERE user_id = ? AND round_id = ?",
      [player1.userId, match.roundId],
    );
    assert(Number(rows[0].count) === 1, "Concurrent submits created more than one official attempt", rows[0]);
    const queued = first.status === "queued" ? first : second;
    await processQueuedSubmission(queued.jobId);
    await sessionService.endSession(match.sessionId, player2.userId);
  });

  await runCase("real round timer expires and finalizes the persisted match", async () => {
    const match = await createCompetitiveMatch(player1, player2, readyConceptId);
    await db.query(
      `UPDATE sessions SET player1_lives = 1, player2_lives = 1 WHERE session_id = ?`,
      [match.sessionId],
    );
    const timerNow = Date.now();
    await db.query(
      `UPDATE rounds
          SET status = 'reading', start_time = ?, reading_end_time = ?, end_time = ?
        WHERE round_id = ?`,
      [new Date(timerNow), new Date(timerNow + 100), new Date(timerNow + 300), match.roundId],
    );

    delete process.env.ARENA_E2E_DISABLE_ROUND_TIMERS;
    try {
      await roundService.scheduleRoundPhases(match.roundId);
      await waitFor("real round timeout", async () => {
        const session = await sessionService.getById(match.sessionId);
        return session?.status === "completed";
      });
    } finally {
      process.env.ARENA_E2E_DISABLE_ROUND_TIMERS = "1";
      roundService.cancelRoundTimers(match.roundId);
    }
    const round = await roundModel.getById(match.roundId);
    assert(round.status === "ended", "Real timeout did not end the round", round);
  });

  await runCase("restart recovery finalizes an expired persisted round", async () => {
    const match = await createCompetitiveMatch(player1, player2, readyConceptId);
    await db.query(
      `UPDATE sessions SET player1_lives = 1, player2_lives = 1 WHERE session_id = ?`,
      [match.sessionId],
    );
    const recoveryNow = Date.now();
    await db.query(
      `UPDATE rounds
          SET status = 'coding', start_time = ?, reading_end_time = ?, end_time = ?
        WHERE round_id = ?`,
      [
        new Date(recoveryNow - 2000),
        new Date(recoveryNow - 1000),
        new Date(recoveryNow - 100),
        match.roundId,
      ],
    );
    roundService.cancelRoundTimers(match.roundId);

    delete process.env.ARENA_E2E_DISABLE_ROUND_TIMERS;
    try {
      await roundService.recoverActiveRounds();
      await waitFor("recovered expired round finalization", async () => {
        const session = await sessionService.getById(match.sessionId);
        return session?.status === "completed";
      });
    } finally {
      process.env.ARENA_E2E_DISABLE_ROUND_TIMERS = "1";
      roundService.cancelRoundTimers(match.roundId);
    }
    const round = await roundModel.getById(match.roundId);
    assert(round.status === "ended", "Recovered round was not finalized", round);
  });

  pass("overall arena rules", "run is unlimited by design; official submit remained one attempt per user per round");
}

run()
  .catch((error) => {
    console.error("\nArena edge-case e2e failed.");
    console.error(error.stack || error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch((error) => {
      console.error("Cleanup failed:", error.message);
      process.exitCode = 1;
    });
    await Promise.allSettled([
      submissionQueue.close(),
      redisConnection.quit(),
      db.gracefulShutdown(),
    ]);
  });
