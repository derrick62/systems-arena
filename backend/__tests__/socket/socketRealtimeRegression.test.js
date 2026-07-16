/**
 * socketRealtimeRegression.test.js
 * --------------------------------
 * Regression coverage for Socket.io lobby and arena edge cases.
 */

jest.mock("../../services/matchmakingService", () => ({
  createCompetitiveMatch: jest.fn(),
  createSoloMatch: jest.fn(),
}));

jest.mock("../../services/roundService", () => ({
  startNextRound: jest.fn(),
}));

jest.mock("../../services/sessionService", () => ({
  getActiveSessionForUser: jest.fn(),
  getById: jest.fn(),
  endSession: jest.fn(),
}));

jest.mock("../../config/jwt", () => ({
  verifyToken: jest.fn(),
}));

jest.mock("../../config/database", () => ({
  query: jest.fn().mockResolvedValue([[{ disabled_at: null, auth_version: 0 }]]),
}));

jest.mock("../../config/env", () => ({
  realtime: {
    reconnectGraceMs: 5,
  },
}));

jest.mock("../../services/legalDocumentService", () => ({
  getAcceptanceStatus: jest.fn().mockResolvedValue({ current: true }),
}));

jest.mock("../../services/telemetryService", () => ({
  ...jest.requireActual("../../services/telemetryService"),
  recordSocketEvent: jest.fn().mockResolvedValue(undefined),
  recordTiming: jest.fn().mockResolvedValue(undefined),
}));

const lobbyService = require("../../services/lobbyService");
const matchmakingService = require("../../services/matchmakingService");
const sessionService = require("../../services/sessionService");
const telemetryService = require("../../services/telemetryService");
const { setupSocketHandlers } = require("../../socket/socketHandler");

const createIoHarness = () => {
  const roomEmits = [];
  const io = {
    handlers: {},
    use: jest.fn(),
    on: jest.fn((event, handler) => {
      io.handlers[event] = handler;
    }),
    to: jest.fn((room) => ({
      emit: jest.fn((event, payload) => {
        roomEmits.push({ room, event, payload });
      }),
    })),
  };

  setupSocketHandlers(io);

  return {
    io,
    roomEmits,
    connect(socket) {
      io.handlers.connection(socket);
    },
  };
};

const createSocket = (userId, username = `user-${userId}`, id = `socket-${userId}`) => {
  const handlers = {};
  const emitted = [];
  const toEmits = [];

  return {
    id,
    data: { userId, username },
    handlers,
    emitted,
    toEmits,
    join: jest.fn(),
    leave: jest.fn(),
    on: jest.fn((event, handler) => {
      handlers[event] = handler;
    }),
    emit: jest.fn((event, payload) => {
      emitted.push({ event, payload });
    }),
    to: jest.fn((room) => ({
      emit: jest.fn((event, payload) => {
        toEmits.push({ room, event, payload });
      }),
    })),
  };
};

const lastSocketEvent = (socket, event) =>
  [...socket.emitted].reverse().find((entry) => entry.event === event);

const roomEvents = (harness, event) =>
  harness.roomEmits.filter((entry) => entry.event === event);

describe("Socket Realtime Regression", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lobbyService.clearLobby();
    sessionService.getActiveSessionForUser.mockResolvedValue(null);
    sessionService.getById.mockResolvedValue(null);
    sessionService.endSession.mockResolvedValue();
    matchmakingService.createCompetitiveMatch.mockResolvedValue({
      session: { session_id: 501 },
    });
    matchmakingService.createSoloMatch.mockResolvedValue({
      session: { session_id: 777 },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    lobbyService.clearLobby();
  });

  test("rejects challenges from users who have not joined the lobby", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    harness.connect(challenger);

    await challenger.handlers["lobby:challenge"]({ toUserId: 2, conceptId: 3 });

    expect(lastSocketEvent(challenger, "lobby:challenge_failed").payload.message).toBe(
      "Join the lobby before sending a challenge.",
    );
  });

  test("rejects self-challenge after lobby join", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    harness.connect(challenger);
    await challenger.handlers["lobby:join"]({ username: "Ada" });

    await challenger.handlers["lobby:challenge"]({ toUserId: 1, conceptId: 3 });

    expect(lastSocketEvent(challenger, "lobby:challenge_failed").payload.message).toBe(
      "You cannot challenge yourself.",
    );
  });

  test("ignores a client-supplied lobby display name", async () => {
    const harness = createIoHarness();
    const player = createSocket(1, "Database Ada");
    harness.connect(player);

    await player.handlers["lobby:join"]({ username: "Impostor" });

    expect(lobbyService.getPlayerByUserId(1).username).toBe("Database Ada");
  });

  test("records acknowledgements only for an event issued to that user", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    const responder = createSocket(2, "Grace");
    harness.connect(challenger);
    harness.connect(responder);
    await challenger.handlers["lobby:join"]({});
    await responder.handlers["lobby:join"]({});
    await challenger.handlers["lobby:challenge"]({ toUserId: 2 });
    const issued = roomEvents(harness, "lobby:challenge_received")[0];
    telemetryService.recordSocketEvent.mockClear();

    await responder.handlers["telemetry:socket_ack"]({
      event: issued.event,
      eventId: issued.payload.eventId,
      serverSentAt: issued.payload.serverSentAt,
      sessionId: 999999,
    });
    await responder.handlers["telemetry:socket_ack"]({
      event: "forged:event",
      eventId: "forged-id",
      serverSentAt: new Date().toISOString(),
    });

    expect(telemetryService.recordSocketEvent).toHaveBeenCalledTimes(1);
    expect(telemetryService.recordSocketEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 2,
        sessionId: null,
        status: "ack",
      }),
    );
  });

  test("delivers a challenge once and blocks another pending challenge", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    const responder = createSocket(2, "Grace");
    harness.connect(challenger);
    harness.connect(responder);
    await challenger.handlers["lobby:join"]({ username: "Ada" });
    await responder.handlers["lobby:join"]({ username: "Grace" });

    await challenger.handlers["lobby:challenge"]({
      toUserId: 2,
      conceptId: 9,
      conceptName: "Arrays",
    });
    await challenger.handlers["lobby:challenge"]({
      toUserId: 2,
      conceptId: 9,
      conceptName: "Arrays",
    });

    expect(roomEvents(harness, "lobby:challenge_received")).toHaveLength(1);
    expect(roomEvents(harness, "lobby:challenge_received")[0].room).toBe("socket-2");
    expect(lastSocketEvent(challenger, "lobby:challenge_failed").payload.message).toBe(
      "This player is not available for challenges right now.",
    );
  });

  test("rejects stale challenge responses and unauthorized responders", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    const responder = createSocket(2, "Grace");
    const intruder = createSocket(3, "Linus");
    harness.connect(challenger);
    harness.connect(responder);
    harness.connect(intruder);
    await challenger.handlers["lobby:join"]({ username: "Ada" });
    await responder.handlers["lobby:join"]({ username: "Grace" });
    await intruder.handlers["lobby:join"]({ username: "Linus" });

    await responder.handlers["lobby:challenge_response"]({
      challengeId: "missing-challenge",
      accepted: true,
    });
    await challenger.handlers["lobby:challenge"]({ toUserId: 2, conceptId: 9 });
    const challengeId = roomEvents(harness, "lobby:challenge_received")[0].payload.challengeId;
    await intruder.handlers["lobby:challenge_response"]({ challengeId, accepted: true });

    expect(lastSocketEvent(responder, "lobby:challenge_failed").payload.message).toBe(
      "This challenge has expired. Please send a new one.",
    );
    expect(lastSocketEvent(intruder, "lobby:challenge_failed").payload.message).toBe(
      "You are not authorized to respond to this challenge.",
    );
    expect(matchmakingService.createCompetitiveMatch).not.toHaveBeenCalled();
  });

  test("accepted challenge creates one match and emits transient countdowns", async () => {
    const harness = createIoHarness();
    const challenger = createSocket(1, "Ada");
    const responder = createSocket(2, "Grace");
    harness.connect(challenger);
    harness.connect(responder);
    await challenger.handlers["lobby:join"]({ username: "Ada" });
    await responder.handlers["lobby:join"]({ username: "Grace" });

    await challenger.handlers["lobby:challenge"]({ toUserId: 2, conceptId: 9 });
    const challengeId = roomEvents(harness, "lobby:challenge_received")[0].payload.challengeId;
    await responder.handlers["lobby:challenge_response"]({ challengeId, accepted: true });

    expect(matchmakingService.createCompetitiveMatch).toHaveBeenCalledWith(1, 2, 9);
    expect(roomEvents(harness, "match:start_countdown")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ room: "user:1" }),
        expect.objectContaining({ room: "user:2" }),
      ]),
    );
  });

  test("match room join rejects nonparticipants", async () => {
    const harness = createIoHarness();
    const socket = createSocket(3, "Linus");
    harness.connect(socket);
    sessionService.getById.mockResolvedValue({
      session_id: 501,
      player1_id: 1,
      player2_id: 2,
      status: "active",
    });

    await socket.handlers["match:join_room"]({ sessionId: 501 });

    expect(lastSocketEvent(socket, "match:error").payload.message).toBe(
      "You are not authorized to join this match.",
    );
    expect(socket.join).not.toHaveBeenCalledWith("session:501");
  });

  test("match submission events only broadcast from the joined session", () => {
    const harness = createIoHarness();
    const socket = createSocket(1, "Ada");
    harness.connect(socket);

    socket.handlers["match:submitted"]({ sessionId: 501, roundId: 11 });
    socket.data.sessionId = 501;
    socket.handlers["match:submitted"]({ sessionId: 501, roundId: 11 });

    expect(socket.toEmits).toHaveLength(1);
    expect(socket.toEmits[0]).toMatchObject({
      room: "session:501",
      event: "match:opponent_submitted",
      payload: { userId: 1, sessionId: 501, roundId: 11 },
    });
  });

  test("forfeit ends the session and emits the match result", async () => {
    const harness = createIoHarness();
    const socket = createSocket(1, "Ada");
    harness.connect(socket);
    sessionService.getById.mockResolvedValue({
      session_id: 501,
      player1_id: 1,
      player2_id: 2,
      status: "active",
    });

    await socket.handlers["match:forfeit"]({ sessionId: 501 });

    expect(sessionService.endSession).toHaveBeenCalledWith(501, 2);
    expect(roomEvents(harness, "match:forfeited")[0]).toMatchObject({
      room: "session:501",
      payload: { forfeitedBy: 1, winnerId: 2, loserId: 1 },
    });
  });

  test("disconnect starts grace period and forfeits after timeout", async () => {
    jest.useFakeTimers();
    const harness = createIoHarness();
    const socket = createSocket(1, "Ada");
    harness.connect(socket);
    socket.data.sessionId = 501;
    sessionService.getById.mockResolvedValue({
      session_id: 501,
      player1_id: 1,
      player2_id: 2,
      status: "active",
    });

    await socket.handlers.disconnect();

    expect(roomEvents(harness, "match:opponent_disconnected")[0]).toMatchObject({
      room: "session:501",
      payload: { userId: 1, sessionId: 501, graceMs: 5 },
    });

    await jest.advanceTimersByTimeAsync(5);

    expect(sessionService.endSession).toHaveBeenCalledWith(501, 2);
    expect(roomEvents(harness, "match:opponent_forfeited")[0]).toMatchObject({
      room: "session:501",
      payload: { forfeitedBy: 1, winnerId: 2, loserId: 1 },
    });
  });

  test("rejoining during the grace period cancels disconnect forfeiture", async () => {
    jest.useFakeTimers();
    const harness = createIoHarness();
    const firstSocket = createSocket(1, "Ada");
    harness.connect(firstSocket);
    firstSocket.data.sessionId = 501;
    sessionService.getById.mockResolvedValue({
      session_id: 501,
      player1_id: 1,
      player2_id: 2,
      status: "active",
    });

    await firstSocket.handlers.disconnect();

    const reconnectedSocket = createSocket(1, "Ada");
    harness.connect(reconnectedSocket);
    await reconnectedSocket.handlers["match:join_room"]({ sessionId: 501 });
    await jest.advanceTimersByTimeAsync(10);

    expect(sessionService.endSession).not.toHaveBeenCalled();
    expect(reconnectedSocket.toEmits[0]).toMatchObject({
      room: "session:501",
      event: "match:opponent_reconnected",
      payload: { userId: 1, sessionId: 501 },
    });
  });

  test("repeated disconnect notifications create only one grace timer", async () => {
    jest.useFakeTimers();
    const harness = createIoHarness();
    const socket = createSocket(1, "Ada");
    harness.connect(socket);
    socket.data.sessionId = 501;
    sessionService.getById.mockResolvedValue({
      session_id: 501,
      player1_id: 1,
      player2_id: 2,
      status: "active",
    });

    await socket.handlers.disconnect();
    await socket.handlers.disconnect();
    await jest.advanceTimersByTimeAsync(5);

    expect(sessionService.endSession).toHaveBeenCalledTimes(1);
    expect(roomEvents(harness, "match:opponent_disconnected")).toHaveLength(1);
  });
});
