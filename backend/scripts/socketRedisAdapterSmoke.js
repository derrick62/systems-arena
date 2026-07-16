#!/usr/bin/env node

/**
 * Socket.io Redis adapter smoke test.
 *
 * Starts two independent Socket.io servers on separate ports, attaches both to
 * the same Redis adapter, and verifies that lobby, user, and session room
 * events cross the process boundary.
 */

const http = require("http");
const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const Redis = require("ioredis");
const { Queue, QueueEvents, Worker } = require("bullmq");

function loadSocketClient() {
  try {
    return require("socket.io-client");
  } catch (error) {
    try {
      return require("../../frontend/node_modules/socket.io-client");
    } catch (fallbackError) {
      return null;
    }
  }
}

const socketClient = loadSocketClient();
if (!socketClient) {
  console.error("Socket.io Redis adapter smoke requires socket.io-client.");
  console.error("Run frontend npm install, or add socket.io-client where this script runs.");
  process.exit(1);
}

const envInt = (name, fallback) => {
  const parsed = Number.parseInt(process.env[name] || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const config = {
  redis: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: envInt("REDIS_PORT", 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: envInt("SOCKET_REDIS_SMOKE_DB", 0),
  },
  portA: envInt("SOCKET_REDIS_SMOKE_PORT_A", 5101),
  portB: envInt("SOCKET_REDIS_SMOKE_PORT_B", 5102),
  timeoutMs: envInt("SOCKET_REDIS_SMOKE_TIMEOUT_MS", 8000),
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(message) {
  console.log(`[socket-redis-smoke] ${message}`);
}

function createRedisClient() {
  return new Redis({
    host: config.redis.host,
    port: config.redis.port,
    db: config.redis.db,
    ...(config.redis.password ? { password: config.redis.password } : {}),
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });
}

function createBullConnection() {
  return new Redis({
    host: config.redis.host,
    port: config.redis.port,
    db: config.redis.db,
    ...(config.redis.password ? { password: config.redis.password } : {}),
    maxRetriesPerRequest: null,
  });
}

async function verifyMultiWorkerExactlyOnce() {
  const queueName = `submission-multi-instance-smoke-${process.pid}-${Date.now()}`;
  const queueConnection = createBullConnection();
  const eventsConnection = createBullConnection();
  const workerAConnection = createBullConnection();
  const workerBConnection = createBullConnection();
  const queue = new Queue(queueName, { connection: queueConnection });
  const events = new QueueEvents(queueName, { connection: eventsConnection });
  let processed = 0;
  const processor = async (job) => {
    processed += 1;
    await wait(50);
    return { workerSafe: true, submissionId: job.data.submissionId };
  };
  const workerA = new Worker(queueName, processor, { connection: workerAConnection });
  const workerB = new Worker(queueName, processor, { connection: workerBConnection });

  try {
    await events.waitUntilReady();
    await Promise.all([workerA.waitUntilReady(), workerB.waitUntilReady()]);
    const options = { jobId: "submission-9001", removeOnComplete: false };
    const first = await queue.add("execute-submission", { submissionId: 9001 }, options);
    const duplicate = await queue.add("execute-submission", { submissionId: 9001 }, options);
    if (first.id !== duplicate.id) throw new Error("duplicate job IDs did not resolve to one BullMQ job");
    const result = await first.waitUntilFinished(events, config.timeoutMs);
    await wait(100);
    if (processed !== 1) throw new Error(`expected one worker execution, observed ${processed}`);
    if (!result?.workerSafe || result.submissionId !== 9001) {
      throw new Error("multi-worker job returned an unexpected result");
    }
    log("BullMQ two-worker exactly-once smoke passed");
  } finally {
    await Promise.allSettled([workerA.close(), workerB.close(), events.close()]);
    await queue.obliterate({ force: true }).catch(() => {});
    await queue.close();
    await Promise.allSettled([
      queueConnection.quit(),
      eventsConnection.quit(),
      workerAConnection.quit(),
      workerBConnection.quit(),
    ]);
  }
}

async function createSocketNode(name, port) {
  const httpServer = http.createServer();
  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  const pubClient = createRedisClient();
  const subClient = createRedisClient();
  await Promise.all([pubClient.connect(), subClient.connect()]);
  await Promise.all([pubClient.ping(), subClient.ping()]);
  io.adapter(createAdapter(pubClient, subClient));

  io.on("connection", (socket) => {
    socket.on("smoke:join_lobby", () => {
      socket.join("lobby");
      socket.emit("smoke:joined", { node: name, room: "lobby" });
    });

    socket.on("smoke:join_user_room", ({ userId }) => {
      socket.join(`user:${userId}`);
      socket.emit("smoke:joined", { node: name, room: `user:${userId}` });
    });

    socket.on("smoke:join_session_room", ({ sessionId }) => {
      socket.join(`session:${sessionId}`);
      socket.emit("smoke:joined", { node: name, room: `session:${sessionId}` });
    });
  });

  await new Promise((resolve) => httpServer.listen(port, "127.0.0.1", resolve));
  log(`${name} listening on ${port}`);

  return {
    name,
    port,
    io,
    async close() {
      await new Promise((resolve) => io.close(resolve));
      await new Promise((resolve) => httpServer.close(resolve));
      await Promise.allSettled([pubClient.quit(), subClient.quit()]);
    },
  };
}

function connectClient(port, label) {
  return new Promise((resolve, reject) => {
    const socket = socketClient.io(`http://127.0.0.1:${port}`, {
      transports: ["websocket", "polling"],
      reconnection: false,
      timeout: config.timeoutMs,
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error(`${label} did not connect within ${config.timeoutMs}ms`));
    }, config.timeoutMs);

    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });

    socket.on("connect_error", (error) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(new Error(`${label} connection failed: ${error.message}`));
    });
  });
}

function waitForEvent(socket, event, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`${label} did not receive ${event} within ${config.timeoutMs}ms`));
    }, config.timeoutMs);

    const handler = (payload) => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(event, handler);
  });
}

async function joinAndConfirm(socket, event, payload, expectedRoom) {
  const joined = waitForEvent(socket, "smoke:joined", expectedRoom);
  socket.emit(event, payload);
  const result = await joined;
  if (result.room !== expectedRoom) {
    throw new Error(`expected to join ${expectedRoom}, joined ${result.room}`);
  }
}

async function run() {
  const redisProbe = createRedisClient();
  await redisProbe.connect();
  await redisProbe.ping();
  await redisProbe.quit();
  log(`Redis reachable at ${config.redis.host}:${config.redis.port}`);

  const nodeA = await createSocketNode("node-a", config.portA);
  const nodeB = await createSocketNode("node-b", config.portB);
  const sockets = [];

  try {
    const clientA = await connectClient(config.portA, "client-a");
    const clientB = await connectClient(config.portB, "client-b");
    sockets.push(clientA, clientB);

    await joinAndConfirm(clientA, "smoke:join_lobby", {}, "lobby");
    await joinAndConfirm(clientB, "smoke:join_lobby", {}, "lobby");
    await joinAndConfirm(clientA, "smoke:join_user_room", { userId: 101 }, "user:101");
    await joinAndConfirm(clientB, "smoke:join_session_room", { sessionId: 9001 }, "session:9001");

    await wait(300);

    const userEvent = waitForEvent(clientA, "smoke:user_event", "client-a");
    nodeB.io.to("user:101").emit("smoke:user_event", { from: "node-b" });
    if ((await userEvent).from !== "node-b") {
      throw new Error("user room event crossed instances with an unexpected payload");
    }

    const sessionEvent = waitForEvent(clientB, "smoke:session_event", "client-b");
    nodeA.io.to("session:9001").emit("smoke:session_event", { from: "node-a" });
    if ((await sessionEvent).from !== "node-a") {
      throw new Error("session room event crossed instances with an unexpected payload");
    }

    const lobbyA = waitForEvent(clientA, "smoke:lobby_event", "client-a lobby");
    const lobbyB = waitForEvent(clientB, "smoke:lobby_event", "client-b lobby");
    nodeA.io.to("lobby").emit("smoke:lobby_event", { from: "node-a" });
    await Promise.all([lobbyA, lobbyB]);

    log("Redis adapter cross-instance room smoke passed");
    await verifyMultiWorkerExactlyOnce();
  } finally {
    sockets.forEach((socket) => socket.disconnect());
    await Promise.allSettled([nodeA.close(), nodeB.close()]);
  }
}

run().catch((error) => {
  console.error(`\nSocket.io Redis adapter smoke failed: ${error.message}`);
  process.exit(1);
});
