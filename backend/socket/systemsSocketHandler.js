const jwt = require("../config/jwt");
const db = require("../config/database");
const legalDocumentService = require("../services/legalDocumentService");

const tokenFrom = (socket) => socket.handshake?.auth?.token
  || String(socket.handshake?.headers?.authorization || "").replace(/^Bearer\s+/i, "")
  || null;

const authenticate = async (socket, next) => {
  try {
    const decoded = jwt.verifyToken(tokenFrom(socket));
    if (!decoded?.userId) return next(new Error("Authentication required"));
    const [users] = await db.query(
      "SELECT username, disabled_at, auth_version FROM users WHERE user_id = ?",
      [decoded.userId],
    );
    const user = users[0];
    if (!user || user.disabled_at || Number(decoded.auth_version || 0) !== Number(user.auth_version || 0)) {
      return next(new Error("Invalid authentication token"));
    }
    const legal = await legalDocumentService.getAcceptanceStatus(decoded.userId);
    if (!legal.current) return next(new Error("Current policies must be accepted"));
    socket.data.userId = decoded.userId;
    socket.data.username = user.username;
    return next();
  } catch (_error) {
    return next(new Error("Invalid authentication token"));
  }
};

const setupSystemsSocketHandlers = (io) => {
  io.use(authenticate);
  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });
};

module.exports = { setupSystemsSocketHandlers };
