/**
 * socketHandler.js
 * ----------------
 * Socket.io events for lobby, matches, submissions, and reconnect grace.
 *
 * Lobby integrity rules:
 * - Availability is owned by the server.
 * - A player can have multiple sockets/tabs but only one lobby presence.
 * - One active challenge per player.
 * - Challenge responses are accepted only from the real target, while the
 *   challenge is still pending and unexpired.
 * - Match creation is still DB-guarded by sessionService.
 */

const crypto = require("crypto");
const lobbyService = require("../services/lobbyService");
const matchmakingService = require("../services/matchmakingService");
const roundService = require("../services/roundService");
const sessionService = require("../services/sessionService");
const config = require("../config/env");
const jwt = require("../config/jwt");
const db = require("../config/database");
const telemetryService = require("../services/telemetryService");
const legalDocumentService = require("../services/legalDocumentService");

const disconnectTimers = new Map();
const pendingSocketEvents = new Map();
const SOCKET_EVENT_TTL_MS = 2 * 60 * 1000;
const MAX_PENDING_SOCKET_EVENTS = 10000;

function allowSocketEvent(socket, event, limit, windowMs = 60000) {
  const now = Date.now();
  if (!socket.data.rateLimits) socket.data.rateLimits = new Map();
  const current = socket.data.rateLimits.get(event);
  const bucket =
    !current || now - current.startedAt >= windowMs
      ? { startedAt: now, count: 0 }
      : current;
  bucket.count += 1;
  socket.data.rateLimits.set(event, bucket);
  if (bucket.count <= limit) return true;

  socket.emit("socket:rate_limited", {
    event,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((windowMs - (now - bucket.startedAt)) / 1000),
    ),
  });
  return false;
}

function rememberIssuedEvent(userId, event, payload) {
  if (!userId || !payload?.eventId) return;
  const now = Date.now();
  for (const [key, value] of pendingSocketEvents) {
    if (value.expiresAt <= now) pendingSocketEvents.delete(key);
  }
  while (pendingSocketEvents.size >= MAX_PENDING_SOCKET_EVENTS) {
    pendingSocketEvents.delete(pendingSocketEvents.keys().next().value);
  }
  pendingSocketEvents.set(`${userId}:${payload.eventId}`, {
    event,
    eventId: payload.eventId,
    serverSentAt: payload.serverSentAt,
    sessionId: payload.sessionId || null,
    roundId: payload.roundId || null,
    submissionId: payload.submissionId || null,
    expiresAt: now + SOCKET_EVENT_TTL_MS,
  });
}

function consumeIssuedEvent(userId, eventId, event) {
  const key = `${userId}:${eventId}`;
  const issued = pendingSocketEvents.get(key);
  if (!issued || issued.expiresAt <= Date.now() || issued.event !== event) {
    pendingSocketEvents.delete(key);
    return null;
  }
  pendingSocketEvents.delete(key);
  return issued;
}

function createSocketEventId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `evt_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
}

function enrichRealtimePayload(payload = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return payload;
  }

  return {
    ...payload,
    eventId: payload.eventId || createSocketEventId(),
    serverSentAt: payload.serverSentAt || new Date().toISOString(),
  };
}

function recordSocketMetric(metric) {
  void telemetryService.recordSocketEvent(metric);
}

function getSocketToken(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (authToken) return authToken;

  const header = socket.handshake?.headers?.authorization;
  if (!header) return null;

  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
}

async function authenticateSocket(socket, next) {
  try {
    const token = getSocketToken(socket);
    if (!token) return next(new Error("Authentication required"));

    const decoded = jwt.verifyToken(token);
    if (!decoded?.userId) return next(new Error("Invalid authentication token"));

    const [users] = await db.query(
      "SELECT username, disabled_at, auth_version FROM users WHERE user_id = ?",
      [decoded.userId],
    );

    if (users.length === 0) return next(new Error("Invalid authentication token"));

    if (users[0].disabled_at) {
      return next(new Error("Your account has been disabled. Please contact an administrator."));
    }

    if (Number(decoded.auth_version || 0) !== Number(users[0]?.auth_version || 0)) {
      return next(new Error("Your account permissions changed. Please refresh your session."));
    }

    const legalStatus = await legalDocumentService.getAcceptanceStatus(
      decoded.userId,
    );
    if (!legalStatus.current) {
      return next(
        new Error("Accept the current required policies before connecting."),
      );
    }

    socket.data.userId = decoded.userId;
    socket.data.username = users[0].username;
    socket.data.isAdmin = !!decoded.is_admin;
    socket.data.adminRole = decoded.admin_role || (decoded.is_admin ? "admin" : "user");
    return next();
  } catch (error) {
    return next(new Error("Invalid authentication token"));
  }
}

function broadcastLobbyPlayers(io) {
  io.to("lobby").emit("lobby:players", lobbyService.getLobbyPlayers());
}

function emitToLobbyUser(io, userId, event, payload) {
  const socketIds = lobbyService.getLobbySocketIds(userId);
  const enrichedPayload = enrichRealtimePayload(payload);
  if (socketIds.length === 0) {
    recordSocketMetric({
      eventType: telemetryService.METRIC_EVENTS.socketEmit,
      userId,
      status: "no_sockets",
      metadata: { event, target: "lobby_user" },
    });
    return false;
  }
  socketIds.forEach((socketId) => io.to(socketId).emit(event, enrichedPayload));
  rememberIssuedEvent(userId, event, enrichedPayload);
  recordSocketMetric({
    eventType: telemetryService.METRIC_EVENTS.socketEmit,
    userId,
    status: "queued",
    metadata: {
      event,
      target: "lobby_user",
      socketCount: socketIds.length,
      eventId: enrichedPayload?.eventId || null,
      serverSentAt: enrichedPayload?.serverSentAt || null,
    },
  });
  return true;
}

function emitToUser(io, userId, event, payload) {
  const enrichedPayload = enrichRealtimePayload(payload);
  io.to(`user:${userId}`).emit(event, enrichedPayload);
  rememberIssuedEvent(userId, event, enrichedPayload);
  recordSocketMetric({
    eventType: telemetryService.METRIC_EVENTS.socketEmit,
    userId,
    status: "queued",
    metadata: {
      event,
      target: "user_room",
      eventId: enrichedPayload?.eventId || null,
      serverSentAt: enrichedPayload?.serverSentAt || null,
    },
  });
}

function formatMatchError(error, fallback = "The match could not be started.") {
  return error?.message || fallback;
}

function notifyChallengeExpired(io, challengeId, fromUserId) {
  const expired = lobbyService.expireChallenge(challengeId);
  if (!expired) return;

  emitToUser(io, fromUserId, "lobby:challenge_expired", {
    challengeId,
    message: "Your challenge was not answered in time.",
  });

  broadcastLobbyPlayers(io);
  console.log(`⏰ Challenge ${challengeId} expired — challenger ${fromUserId} notified`);
}

exports.setupSocketHandlers = (io) => {
  io.use(authenticateSocket);

  io.on("connection", (socket) => {
    const connectedUserId = socket.data.userId;
    if (connectedUserId) socket.join(`user:${connectedUserId}`);

    console.log(`🔌 User connected: ${socket.id} (user ${connectedUserId})`);

    socket.on("telemetry:socket_ack", async (data = {}) => {
      if (!allowSocketEvent(socket, "telemetry:socket_ack", 30)) return;
      const issued = consumeIssuedEvent(
        socket.data.userId,
        data.eventId,
        data.event,
      );
      if (!issued) return;
      const serverSentAtMs = Date.parse(issued.serverSentAt);
      const durationMs = Number.isFinite(serverSentAtMs)
        ? Date.now() - serverSentAtMs
        : null;

      await telemetryService.recordSocketEvent({
        eventType: telemetryService.METRIC_EVENTS.socketDeliveryAck,
        userId: socket.data.userId,
        sessionId: issued.sessionId,
        roundId: issued.roundId,
        submissionId: issued.submissionId,
        socketId: socket.id,
        durationMs,
        status: "ack",
        metadata: {
          event: issued.event,
          eventId: issued.eventId,
        },
      });
    });

    // ==============================
    // LOBBY EVENTS
    // ==============================

    socket.on("lobby:join", async () => {
      if (!allowSocketEvent(socket, "lobby:join", 10)) return;
      const userId = socket.data.userId;
      const username = socket.data.username || `Player ${userId}`;
      if (!userId) return;

      socket.join("lobby");
      socket.join(`user:${userId}`);
      socket.data.username = username;
      socket.data.inLobby = true;

      try {
        const activeSession = await sessionService.getActiveSessionForUser(userId);
        lobbyService.addToLobby(userId, username, socket.id, {
          status: activeSession ? lobbyService.PLAYER_STATUS.IN_MATCH : lobbyService.PLAYER_STATUS.AVAILABLE,
          activeMatchId: activeSession?.session_id || null,
        });
      } catch (error) {
        console.error("Error checking active sessions:", error.message);
        lobbyService.addToLobby(userId, username, socket.id);
      }

      broadcastLobbyPlayers(io);
    });

    socket.on("lobby:leave", () => {
      if (!allowSocketEvent(socket, "lobby:leave", 20)) return;
      const userId = socket.data.userId;
      if (!userId) return;
      socket.data.inLobby = false;
      socket.leave("lobby");
      const socketsBefore = lobbyService.getLobbySocketIds(userId).length;
      lobbyService.removeFromLobby(userId, socket.id);
      if (socketsBefore > 0 && lobbyService.getLobbySocketIds(userId).length === 0) {
        broadcastLobbyPlayers(io);
      }
    });

    socket.on("lobby:heartbeat", () => {
      if (!allowSocketEvent(socket, "lobby:heartbeat", 90)) return;
      lobbyService.touchSocket(socket.id);
    });

    socket.on("lobby:challenge", async (data) => {
      if (!allowSocketEvent(socket, "lobby:challenge", 10)) return;
      const fromUserId = Number(socket.data.userId);
      const fromUsername = socket.data.username || "Player";
      const toUserId = Number(data?.toUserId);
      const { conceptId, conceptName } = data || {};

      if (!fromUserId || !toUserId) {
        socket.emit("lobby:challenge_failed", {
          message: "Challenge could not be sent because player information was missing.",
        });
        return;
      }

      if (!lobbyService.isInLobby(fromUserId)) {
        socket.emit("lobby:challenge_failed", {
          message: "Join the lobby before sending a challenge.",
        });
        return;
      }

      if (fromUserId === toUserId) {
        socket.emit("lobby:challenge_failed", {
          message: "You cannot challenge yourself.",
        });
        return;
      }

      try {
        const activeSession = await sessionService.getActiveSessionForUser(fromUserId);
        if (activeSession) {
          lobbyService.setPlayerStatus(fromUserId, lobbyService.PLAYER_STATUS.IN_MATCH, {
            activeMatchId: activeSession.session_id,
          });
          socket.emit("lobby:challenge_failed", {
            message: "You already have an active match. Rejoin it from the dashboard.",
          });
          broadcastLobbyPlayers(io);
          return;
        }
      } catch (error) {
        console.error("Error checking challenger active session:", error.message);
      }

      if (!lobbyService.isPlayerAvailable(toUserId)) {
        socket.emit("lobby:challenge_failed", {
          message: "This player is not available for challenges right now.",
        });
        broadcastLobbyPlayers(io);
        return;
      }

      if (lobbyService.hasActiveChallenge(fromUserId)) {
        socket.emit("lobby:challenge_failed", {
          message: "You already have a pending challenge. Wait for it to resolve.",
        });
        return;
      }

      if (lobbyService.findChallengeBetween(fromUserId, toUserId)) {
        socket.emit("lobby:challenge_failed", {
          message: "A challenge already exists between you and this player.",
        });
        return;
      }

      const target = lobbyService.getPlayerByUserId(toUserId);
      if (!target) {
        socket.emit("lobby:challenge_failed", {
          message: "Player is no longer available.",
        });
        broadcastLobbyPlayers(io);
        return;
      }

      try {
        const challengeId = lobbyService.createChallenge(
          fromUserId,
          toUserId,
          { conceptId: conceptId || null, conceptName: conceptName || "Random topic" },
          (expiredChallengeId) => notifyChallengeExpired(io, expiredChallengeId, fromUserId),
        );

        const delivered = emitToLobbyUser(io, toUserId, "lobby:challenge_received", {
          fromUserId,
          fromUsername,
          conceptId: conceptId || null,
          conceptName: conceptName || "Random topic",
          challengeId,
          expiresIn: lobbyService.CHALLENGE_EXPIRY_MS,
          message: `${fromUsername} wants to challenge you in ${conceptName || "a random concept"}!`,
        });

        if (!delivered) {
          lobbyService.expireChallenge(challengeId);
          socket.emit("lobby:challenge_failed", {
            message: "Player is no longer in the lobby.",
          });
        }

        broadcastLobbyPlayers(io);
        console.log(`⚔️ ${fromUsername} challenged ${target.username} in ${conceptName || "Random"}`);
      } catch (error) {
        socket.emit("lobby:challenge_failed", {
          message: error.message || "Challenge could not be sent.",
        });
        broadcastLobbyPlayers(io);
      }
    });

    socket.on("lobby:challenge_response", async (data) => {
      if (!allowSocketEvent(socket, "lobby:challenge_response", 20)) return;
      const responderId = Number(socket.data.userId);
      const accepted = Boolean(data?.accepted);
      const challengeId = data?.challengeId;
      const fallbackFromUserId = Number(data?.fromUserId);

      const existingChallenge = challengeId
        ? lobbyService.getChallenge(challengeId)
        : lobbyService.findChallengeBetween(fallbackFromUserId, responderId);

      if (!existingChallenge) {
        socket.emit("lobby:challenge_failed", {
          message: "This challenge has expired. Please send a new one.",
        });
        broadcastLobbyPlayers(io);
        return;
      }

      if (existingChallenge.toUserId !== responderId) {
        socket.emit("lobby:challenge_failed", {
          message: "You are not authorized to respond to this challenge.",
        });
        return;
      }

      const fromUserId = existingChallenge.fromUserId;
      const challenger = lobbyService.getPlayerByUserId(fromUserId);
      const responder = lobbyService.getPlayerByUserId(responderId);

      if (!challenger || !responder) {
        lobbyService.expireChallenge(existingChallenge.challengeId);
        if (challenger) {
          emitToUser(io, challenger.userId, "lobby:challenge_failed", {
            message: "Player is no longer available.",
          });
        }
        if (responder) {
          emitToUser(io, responder.userId, "lobby:challenge_failed", {
            message: "Challenger is no longer available.",
          });
        }
        broadcastLobbyPlayers(io);
        return;
      }

      if (accepted) {
        // Resolve the challenge lock, but keep players busy until the session is
        // created and they are removed from the lobby.
        lobbyService.resolveChallenge(existingChallenge.challengeId, "accepted", {
          releasePlayers: false,
        });

        const matchCreationStartedAt = Date.now();
        try {
          const result = await matchmakingService.createCompetitiveMatch(
            fromUserId,
            responderId,
            data?.conceptId || existingChallenge.details?.conceptId || null,
          );
          const session = result.session;
          await telemetryService.recordTiming({
            eventType: telemetryService.METRIC_EVENTS.matchCreation,
            context: "arena",
            entityType: "session",
            entityId: session.session_id,
            userId: responderId,
            sessionId: session.session_id,
            durationMs: Date.now() - matchCreationStartedAt,
            status: "success",
            metadata: {
              source: "socket_challenge",
              challengeId: existingChallenge.challengeId,
              fromUserId,
              responderId,
              conceptId: data?.conceptId || existingChallenge.details?.conceptId || null,
            },
          });

          emitToUser(io, challenger.userId, "match:start_countdown", {
            opponent: responder.username,
            opponentId: responder.userId,
            userId: challenger.userId,
            sessionId: session.session_id,
            solo: false,
          });

          emitToUser(io, responder.userId, "match:start_countdown", {
            opponent: challenger.username,
            opponentId: challenger.userId,
            userId: responder.userId,
            sessionId: session.session_id,
            solo: false,
          });

          console.log(`✅ Session ${session.session_id}: ${challenger.username} vs ${responder.username}`);
        } catch (error) {
          await telemetryService.recordTiming({
            eventType: telemetryService.METRIC_EVENTS.matchCreation,
            context: "arena",
            userId: responderId,
            durationMs: Date.now() - matchCreationStartedAt,
            status: "error",
            reason: error?.code || error?.message,
            metadata: {
              source: "socket_challenge",
              challengeId: existingChallenge.challengeId,
              fromUserId,
              responderId,
              conceptId: data?.conceptId || existingChallenge.details?.conceptId || null,
            },
          });
          console.error("❌ Session creation error:", error);

          if (lobbyService.isInLobby(fromUserId)) {
            lobbyService.setPlayerStatus(fromUserId, lobbyService.PLAYER_STATUS.AVAILABLE, {
              clearMatch: true,
            });
          }
          if (lobbyService.isInLobby(responderId)) {
            lobbyService.setPlayerStatus(responderId, lobbyService.PLAYER_STATUS.AVAILABLE, {
              clearMatch: true,
            });
          }

          emitToUser(io, challenger.userId, "match:error", {
            message: formatMatchError(error, "Failed to create match"),
          });
          emitToUser(io, responder.userId, "match:error", {
            message: formatMatchError(error, "Failed to create match"),
          });
        }
      } else {
        lobbyService.resolveChallenge(existingChallenge.challengeId, "declined", {
          releasePlayers: true,
        });
        emitToUser(io, challenger.userId, "lobby:challenge_declined", {
          message: `${responder.username} declined your challenge`,
        });
        console.log(`❌ Challenge declined by ${responder.username}`);
      }

      broadcastLobbyPlayers(io);
    });

    socket.on("lobby:solo", async (data) => {
      if (!allowSocketEvent(socket, "lobby:solo", 5)) return;
      const userId = Number(socket.data.userId);
      const { conceptId } = data || {};
      if (!userId) return;

      if (lobbyService.hasActiveChallenge(userId)) {
        socket.emit("match:error", {
          message: "Resolve your pending challenge before starting solo mode.",
        });
        return;
      }

      const matchCreationStartedAt = Date.now();
      try {
        const activeSession = await sessionService.getActiveSessionForUser(userId);
        if (activeSession) {
          socket.emit("match:error", {
            message: "You already have an active match. Rejoin it from the dashboard.",
          });
          lobbyService.setPlayerStatus(userId, lobbyService.PLAYER_STATUS.IN_MATCH, {
            activeMatchId: activeSession.session_id,
          });
          broadcastLobbyPlayers(io);
          return;
        }

        const result = await matchmakingService.createSoloMatch(userId, conceptId || null);
        const session = result.session;
        await telemetryService.recordTiming({
          eventType: telemetryService.METRIC_EVENTS.matchCreation,
          context: "arena",
          entityType: "session",
          entityId: session.session_id,
          userId,
          sessionId: session.session_id,
          durationMs: Date.now() - matchCreationStartedAt,
          status: "success",
          metadata: {
            source: "socket_lobby_solo",
            mode: "solo",
            conceptId: conceptId || null,
          },
        });

        socket.emit("match:start_countdown", {
          opponent: "Practice Mode",
          opponentId: null,
          userId,
          sessionId: session.session_id,
          solo: true,
        });
      } catch (error) {
        await telemetryService.recordTiming({
          eventType: telemetryService.METRIC_EVENTS.matchCreation,
          context: "arena",
          userId,
          durationMs: Date.now() - matchCreationStartedAt,
          status: "error",
          reason: error?.code || error?.message,
          metadata: {
            source: "socket_lobby_solo",
            mode: "solo",
            conceptId: conceptId || null,
          },
        });
        socket.emit("match:error", { message: formatMatchError(error, "Failed to create solo match") });
      }

      broadcastLobbyPlayers(io);
    });

    // ==============================
    // MATCH EVENTS
    // ==============================

    socket.on("match:create", async (data) => {
      if (!allowSocketEvent(socket, "match:create", 5)) return;
      const { opponentId, mode } = data || {};
      const userId = Number(socket.data.userId);
      if (!userId) return;

      const matchCreationStartedAt = Date.now();
      try {
        let session;
        if (mode === "solo") {
          const result = await matchmakingService.createSoloMatch(userId);
          session = result.session;
        } else if (opponentId) {
          const result = await matchmakingService.createCompetitiveMatch(
            userId,
            Number(opponentId),
          );
          session = result.session;
        }

        if (!session) return;

        const firstRound = await roundService.startNextRound(session.session_id);
        await telemetryService.recordTiming({
          eventType: telemetryService.METRIC_EVENTS.matchCreation,
          context: "arena",
          entityType: "session",
          entityId: session.session_id,
          userId,
          sessionId: session.session_id,
          roundId: firstRound?.round_id,
          durationMs: Date.now() - matchCreationStartedAt,
          status: "success",
          metadata: {
            source: "socket_match_create",
            mode: mode || "competitive",
            opponentId: opponentId || null,
          },
        });
        const opponentPlayer = lobbyService.getPlayerByUserId(
          session.player1_id === userId ? session.player2_id : session.player1_id,
        );

        const matchData = {
          sessionId: session.session_id,
          roundId: firstRound?.round_id,
          mode: mode || "competitive",
        };

        socket.emit("match:created", matchData);
        if (opponentPlayer) {
          emitToUser(io, opponentPlayer.userId, "match:created", matchData);
        }
      } catch (error) {
        await telemetryService.recordTiming({
          eventType: telemetryService.METRIC_EVENTS.matchCreation,
          context: "arena",
          userId,
          durationMs: Date.now() - matchCreationStartedAt,
          status: "error",
          reason: error?.code || error?.message,
          metadata: {
            source: "socket_match_create",
            mode: mode || null,
            opponentId: opponentId || null,
          },
        });
        socket.emit("match:error", { message: formatMatchError(error, "Failed to create match") });
      }
    });

    socket.on("match:join_room", async (data) => {
      if (!allowSocketEvent(socket, "match:join_room", 20)) return;
      const { sessionId } = data || {};
      const userId = Number(socket.data.userId);
      if (!sessionId) return;

      try {
        const session = await sessionService.getById(sessionId);
        if (
          !session ||
          (session.player1_id !== userId && session.player2_id !== userId)
        ) {
          socket.emit("match:error", {
            message: "You are not authorized to join this match.",
          });
          return;
        }

        lobbyService.setPlayerStatus(userId, lobbyService.PLAYER_STATUS.IN_MATCH, {
          activeMatchId: sessionId,
        });
      } catch (error) {
        socket.emit("match:error", { message: "Failed to join match room." });
        return;
      }

      socket.join(`user:${userId}`);
      socket.data.sessionId = sessionId;
      socket.join(`session:${sessionId}`);

      const reconnectKey = `${sessionId}:${socket.data.userId}`;
      const pendingTimer = disconnectTimers.get(reconnectKey);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        disconnectTimers.delete(reconnectKey);
        socket.to(`session:${sessionId}`).emit("match:opponent_reconnected", {
          userId: socket.data.userId,
          sessionId,
        });
      }
    });

    socket.on("match:submitted", (data) => {
      if (!allowSocketEvent(socket, "match:submitted", 60)) return;
      const { sessionId, roundId } = data || {};
      const userId = socket.data.userId;
      if (!sessionId || socket.data.sessionId !== sessionId) return;

      socket.to(`session:${sessionId}`).emit("match:opponent_submitted", {
        userId,
        sessionId: Number(sessionId),
        roundId: roundId ? Number(roundId) : null,
        timestamp: new Date(),
      });
    });

    socket.on("match:forfeit", async (data) => {
      if (!allowSocketEvent(socket, "match:forfeit", 5)) return;
      const { sessionId } = data || {};
      const userId = socket.data.userId;
      if (!userId || !sessionId) return;

      try {
        await forfeitPlayer(io, sessionId, userId, "Opponent forfeited. You won!");
      } catch (error) {
        socket.emit("match:error", { message: "Failed to process forfeit" });
      }
    });

    // ==============================
    // DISCONNECT
    // ==============================

    socket.on("disconnect", async (reason) => {
      const userId = socket.data.userId;
      const sessionId = socket.data.sessionId;
      recordSocketMetric({
        eventType: telemetryService.METRIC_EVENTS.socketDisconnect,
        userId,
        sessionId,
        socketId: socket.id,
        status: "disconnected",
        reason,
        metadata: {
          inLobby: Boolean(socket.data.inLobby),
          hadSession: Boolean(sessionId),
        },
      });

      if (userId && socket.data.inLobby) {
        const socketsBefore = lobbyService.getLobbySocketIds(userId).length;
        lobbyService.removeFromLobby(userId, socket.id);
        if (socketsBefore > 0 && lobbyService.getLobbySocketIds(userId).length === 0) {
          broadcastLobbyPlayers(io);
        }
      }

      if (!userId || !sessionId) return;

      try {
        const session = await sessionService.getById(sessionId);
        if (!session || session.status !== "active") return;

        const reconnectKey = `${sessionId}:${userId}`;
        if (disconnectTimers.has(reconnectKey)) return;

        io.to(`session:${sessionId}`).emit("match:opponent_disconnected", {
          userId,
          sessionId,
          graceMs: config.realtime.reconnectGraceMs,
        });
        recordSocketMetric({
          eventType: telemetryService.METRIC_EVENTS.matchDisconnectGraceStarted,
          userId,
          sessionId,
          socketId: socket.id,
          status: "started",
          reason,
          metadata: {
            reconnectKey,
            graceMs: config.realtime.reconnectGraceMs,
          },
        });

        const timer = setTimeout(async () => {
          disconnectTimers.delete(reconnectKey);
          recordSocketMetric({
            eventType: telemetryService.METRIC_EVENTS.matchDisconnectForfeit,
            userId,
            sessionId,
            socketId: socket.id,
            status: "forfeit_started",
            reason,
            metadata: { reconnectKey },
          });
          await forfeitPlayer(
            io,
            sessionId,
            userId,
            "Opponent disconnected. You won!",
          );
        }, config.realtime.reconnectGraceMs);

        disconnectTimers.set(reconnectKey, timer);
      } catch (error) {
        console.error("Error handling disconnect:", error.message);
      }
    });
  });
};

async function forfeitPlayer(io, sessionId, userId, message) {
  const session = await sessionService.getById(sessionId);
  if (!session || session.status !== "active") return;

  if (session.player1_id !== userId && session.player2_id !== userId) return;

  const opponentId =
    session.player1_id === userId ? session.player2_id : session.player1_id;

  const result = await sessionService.endSession(sessionId, opponentId);

  const payload = {
    sessionId: Number(sessionId),
    forfeitedBy: userId,
    winnerId: opponentId,
    loserId: userId,
    message,
    matchWinner: opponentId,
    rewards: result?.rewards || [],
  };

  io.to(`session:${sessionId}`).emit("match:forfeited", payload);
  io.to(`session:${sessionId}`).emit("match:opponent_forfeited", payload);
}

module.exports.authenticateSocket = authenticateSocket;
