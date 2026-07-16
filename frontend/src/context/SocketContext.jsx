/**
 * SocketContext.jsx - Socket.io Connection Provider
 * -------------------------------------------------
 * Provides a persistent Socket.io connection to all components.
 *
 * Features:
 *   - Automatic connection on app load
 *   - Automatic reconnection with exponential backoff
 *   - Connection status tracking (connected/disconnected/reconnecting)
 *   - Clean disconnection on app unmount
 *
 * Usage:
 *   Wrap your app with <SocketProvider>
 *   Use const { socket, connected } = useSocket() in any component
 *
 * @module context/SocketContext
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { refreshAccessToken } from "../services/api";
import { appEnv } from "../config/env";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../services/authTokenStore";

// ==============================
// Configuration
// ==============================

/**
 * Socket.io server URL.
 * In production, set via VITE_SOCKET_URL environment variable.
 *
 * @constant {string}
 */
const SOCKET_URL = appEnv.socketUrl;

/**
 * Reconnection configuration.
 */
const RECONNECTION_CONFIG = {
  // Start reconnecting immediately on disconnect
  reconnection: true,
  // Number of reconnection attempts before giving up
  reconnectionAttempts: 10,
  // Initial delay before first reconnection attempt (ms)
  reconnectionDelay: 1000,
  // Maximum delay between reconnection attempts (ms)
  reconnectionDelayMax: 10000,
  // Multiply delay by this factor after each failed attempt
  randomizationFactor: 0.5,
};

// ==============================
// Context
// ==============================

/** @type {React.Context} */
const SocketContext = createContext(null);

// ==============================
// Provider Component
// ==============================

/**
 * SocketProvider wraps the application and manages the Socket.io connection.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element}
 */
export const SocketProvider = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("disconnected"); // 'connected' | 'disconnected' | 'reconnecting'
  const socketRef = useRef(null);

  useEffect(() => {
    const token = getAccessToken();

    if (!user || !token) {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.close();
        socketRef.current = null;
      }
      setSocket(null);
      setConnectionStatus("disconnected");
      return undefined;
    }

    // --------------------------------------------------
    // Create the Socket.io connection
    // --------------------------------------------------
    const newSocket = io(SOCKET_URL, {
      // Prefer WebSocket, fall back to polling
      transports: ["websocket", "polling"],
      // Connect immediately (don't wait for manual connect call)
      autoConnect: true,
      // Reconnection settings
      ...RECONNECTION_CONFIG,
      auth: { token },
    });

    // --------------------------------------------------
    // Connection event handlers
    // --------------------------------------------------

    newSocket.on("connect", () => {
      console.log(`🔌 Socket connected: ${newSocket.id}`);
      setConnectionStatus("connected");
    });

    newSocket.on("disconnect", (reason) => {
      console.log(`🔌 Socket disconnected: ${reason}`);
      setConnectionStatus("disconnected");
    });

    newSocket.on("reconnect_attempt", (attempt) => {
      console.log(`🔄 Reconnection attempt ${attempt}`);
      setConnectionStatus("reconnecting");
    });

    newSocket.on("reconnect", () => {
      console.log("✅ Socket reconnected");
      setConnectionStatus("connected");
    });

    newSocket.on("reconnect_error", (error) => {
      console.error("❌ Reconnection error:", error.message);
    });

    newSocket.on("reconnect_failed", () => {
      console.error("❌ All reconnection attempts failed");
      setConnectionStatus("disconnected");
    });

    newSocket.on("connect_error", (error) => {
      console.error("❌ Connection error:", error.message);
      setConnectionStatus("disconnected");

      if (error.message?.toLowerCase().includes("invalid authentication")) {
        refreshAccessToken()
          .then((token) => {
            newSocket.auth = { token };
            newSocket.connect();
          })
          .catch(() => {
            newSocket.io.opts.reconnection = false;
            newSocket.close();
          });
        return;
      }

      if (error.message?.toLowerCase().includes("disabled")) {
        clearAccessToken();
        localStorage.removeItem("user");
        sessionStorage.setItem(
          "loginMessage",
          "Your account has been disabled. Please contact support.",
        );
        newSocket.io.opts.reconnection = false;
        newSocket.close();
        window.location.href = "/login";
      }

      if (error.message?.toLowerCase().includes("permissions changed")) {
        sessionStorage.setItem(
          "loginMessage",
          "Your account permissions changed. Please log in again.",
        );
        clearAccessToken();
        localStorage.removeItem("user");
        newSocket.io.opts.reconnection = false;
        newSocket.close();
        window.location.href = "/login";
      }
    });

    newSocket.on("account:disabled", (payload = {}) => {
      const message =
        payload.message ||
        "Your account has been disabled. Please contact support.";
      clearAccessToken();
      localStorage.removeItem("user");
      sessionStorage.setItem("loginMessage", message);
      newSocket.io.opts.reconnection = false;
      newSocket.close();
      window.location.href = "/login";
    });

    newSocket.on("account:role_updated", (payload = {}) => {
      if (payload.token) {
        setAccessToken(payload.token);
      }

      updateUser({
        is_admin: Boolean(payload.is_admin),
        admin_role: payload.admin_role || "user",
        auth_version: Number(payload.auth_version || 0),
      });

      sessionStorage.setItem(
        "accountNotice",
        payload.message || "Your account permissions were updated.",
      );
    });

    const acknowledgeInstrumentedEvent = (event, payload = {}) => {
      if (!payload?.eventId || !payload?.serverSentAt) return;

      newSocket.emit("telemetry:socket_ack", {
        event,
        eventId: payload.eventId,
        serverSentAt: payload.serverSentAt,
        sessionId: payload.sessionId || null,
        roundId: payload.roundId || null,
        submissionId: payload.submissionId || null,
      });
    };

    newSocket.onAny(acknowledgeInstrumentedEvent);

    // --------------------------------------------------
    // Store and expose the socket
    // --------------------------------------------------
    socketRef.current = newSocket;
    setSocket(newSocket);

    // --------------------------------------------------
    // Cleanup on unmount
    // --------------------------------------------------
    return () => {
      console.log("🔌 Closing socket connection");
      newSocket.offAny(acknowledgeInstrumentedEvent);
      newSocket.removeAllListeners();
      newSocket.close();
    };
  }, [user?.user_id, user?.auth_version, updateUser]); // Recreate when auth identity/version changes

  // ==============================
  // Context Value
  // ==============================

  const value = useMemo(
    () => ({
      /** The Socket.io instance */
      socket,
      /** Whether the socket is currently connected */
      connected: connectionStatus === "connected",
      /** Detailed connection status */
      connectionStatus,
      /** True if currently trying to reconnect */
      isReconnecting: connectionStatus === "reconnecting",
    }),
    [connectionStatus, socket],
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
};

// ==============================
// Hook
// ==============================

/**
 * useSocket hook - Access the Socket.io connection from any component.
 *
 * @returns {{ socket: Object, connected: boolean, connectionStatus: string, isReconnecting: boolean }}
 * @throws {Error} If used outside of SocketProvider
 */
export const useSocket = () => {
  const context = useContext(SocketContext);

  if (!context) {
    throw new Error(
      "useSocket must be used within a SocketProvider. " +
        "Wrap your app with <SocketProvider> in App.jsx.",
    );
  }

  return context;
};

export default SocketContext;
