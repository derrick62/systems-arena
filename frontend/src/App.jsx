/**
 * App.jsx - Main Application Component
 * ------------------------------------
 * Root component defining the application's routing structure.
 *
 * Architecture:
 *   AuthProvider (authentication state)
 *     └── SocketProvider (real-time communication)
 *           └── Router (page navigation)
 *                 ├── Public routes: /login, /signup
 *                 ├── Product routes: /dashboard, /scenarios, /incidents, /activity
 *                 └── Admin routes: /admin/*
 *
 * @module App
 */

import React, { Suspense, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";
import { RoutePerformanceTracker } from "./utils/routePerformance";

// Global styles
import "./App.css";
import "./themeOverrides.css";

const lazyWithPreload = (factory) => {
  const Component = React.lazy(factory);
  Component.preload = factory;
  return Component;
};

const Login = lazyWithPreload(() => import("./pages/Login/Login"));
const Signup = lazyWithPreload(() => import("./pages/Signup/Signup"));
const ForgotPassword = lazyWithPreload(() => import("./pages/ForgotPassword"));
const ResetPassword = lazyWithPreload(() => import("./pages/ResetPassword"));
const LegalIndex = lazyWithPreload(() => import("./pages/Legal/LegalIndex"));
const LegalDocument = lazyWithPreload(() => import("./pages/Legal/LegalDocument"));
const EngineerDashboard = lazyWithPreload(() => import("./pages/systems/EngineerDashboard"));
const ScenarioCatalog = lazyWithPreload(() => import("./pages/systems/ScenarioCatalog"));
const ScenarioBriefing = lazyWithPreload(() => import("./pages/systems/ScenarioBriefing"));
const IncidentWorkspace = lazyWithPreload(() => import("./pages/systems/IncidentWorkspace"));
const ActivityHistory = lazyWithPreload(() => import("./pages/systems/ActivityHistory"));
const Profile = lazyWithPreload(() => import("./pages/Profile/Profile"));
const ProfileSecurity = lazyWithPreload(() => import("./pages/Profile/ProfileSecurity"));
const Notifications = lazyWithPreload(() => import("./pages/Notifications/Notifications"));
const GameRules = lazyWithPreload(() => import("./pages/GameRules/GameRules"));


const AdminLayout = lazyWithPreload(() => import("./components/admin/AdminLayout"));
const AdminDashboard = lazyWithPreload(() => import("./pages/admin/AdminDashboard"));
const AdminGuide = lazyWithPreload(() => import("./pages/admin/AdminGuide"));
const AdminConcepts = lazyWithPreload(() => import("./pages/admin/AdminConcepts"));
const AdminConceptEditor = lazyWithPreload(() => import("./pages/admin/AdminConceptEditor"));
const AdminProblems = lazyWithPreload(() => import("./pages/admin/AdminProblems"));
const AdminContentReports = lazyWithPreload(() => import("./pages/admin/AdminContentReports"));
const AdminArchivedProblems = lazyWithPreload(() => import("./pages/admin/AdminArchivedProblems"));
const AdminProblemEditor = lazyWithPreload(() => import("./pages/admin/AdminProblemEditor"));
const AdminUsers = lazyWithPreload(() => import("./pages/admin/AdminUsers"));
const AdminDeletionRequests = lazyWithPreload(() => import("./pages/admin/AdminDeletionRequests"));
const AdminUserDetail = lazyWithPreload(() => import("./pages/admin/AdminUserDetail"));
const AdminSessions = lazyWithPreload(() => import("./pages/admin/AdminSessions"));
const AdminSessionDetail = lazyWithPreload(() => import("./pages/admin/AdminSessionDetail"));
const AdminSettings = lazyWithPreload(() => import("./pages/admin/AdminSettings"));
const AdminImport = lazyWithPreload(() => import("./pages/admin/AdminImport"));
const AdminAnalytics = lazyWithPreload(() => import("./pages/admin/AdminAnalytics"));
const AdminLevels = lazyWithPreload(() => import("./pages/admin/AdminLevels"));
const AdminLevelEditor = lazyWithPreload(() => import("./pages/admin/AdminLevelEditor"));
const AdminProfile = lazyWithPreload(() => import("./pages/admin/AdminProfile"));
const AdminOperations = lazyWithPreload(() => import("./pages/admin/AdminOperations"));
const AdminAuditLogs = lazyWithPreload(() => import("./pages/admin/AdminAuditLogs"));
const AdminNotifications = lazyWithPreload(() => import("./pages/admin/AdminNotifications"));

const preloadAfterFirstPaint = (loaders) => {
  const run = () => {
    loaders.forEach((loader) => {
      loader.preload?.();
    });
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 2500 });
    return;
  }

  window.setTimeout(run, 350);
};

const RoleBasedRoutePreloader = () => {
  const { user, isAuthenticated } = useAuth();
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    if (!user.onboarding_complete || !user.terms_accepted) {
      preloadAfterFirstPaint([GameRules]);
      return;
    }

    if (user.is_admin) {
      preloadAfterFirstPaint([
        AdminLayout,
        AdminUsers,
        AdminProblems,
        AdminSessions,
        AdminNotifications,
      ]);
      return;
    }

    preloadAfterFirstPaint([ScenarioCatalog, ActivityHistory, Notifications, Profile]);
  }, [isAuthenticated, user]);

  return null;
};

const RoleRedirect = () => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={user?.is_admin ? "/admin" : "/dashboard"} replace />;
};

// App keeps role-specific surfaces explicit:
// player routes use the shared Header, while /admin/* routes use AdminLayout.
function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Router
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <NotificationProvider>
            <RoutePerformanceTracker />
            <RoleBasedRoutePreloader />
            <Suspense fallback={<div className="app-route-loading">Loading...</div>}>
              <Routes>
              {/* ============================== */}
              {/* Public Routes                 */}
              {/* ============================== */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/legal" element={<LegalIndex />} />
              <Route path="/legal/:slug" element={<LegalDocument />} />

              {/* ============================== */}
              {/* Protected Routes              */}
              {/* ============================== */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <EngineerDashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/scenarios"
                element={
                  <ProtectedRoute>
                    <ScenarioCatalog />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/scenarios/:scenarioId"
                element={
                  <ProtectedRoute>
                    <ScenarioBriefing />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/incidents/:sessionId"
                element={
                  <ProtectedRoute>
                    <IncidentWorkspace />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/activity"
                element={
                  <ProtectedRoute>
                    <ActivityHistory />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/profile/security"
                element={
                  <ProtectedRoute>
                    <ProfileSecurity />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <Notifications />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/game-rules"
                element={
                  <ProtectedRoute>
                    <GameRules />
                  </ProtectedRoute>
                }
              />

              <Route path="/practice/*" element={<Navigate to="/scenarios" replace />} />
              <Route path="/lobby" element={<Navigate to="/scenarios" replace />} />
              <Route path="/arena" element={<Navigate to="/scenarios" replace />} />
              <Route path="/match-result/*" element={<Navigate to="/activity" replace />} />

              {/* ============================== */}
              {/* Admin Routes                  */}
              {/* ============================== */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="guide" element={<AdminGuide />} />
                <Route path="concepts" element={<AdminConcepts />} />
                <Route path="concepts/new" element={<AdminConceptEditor />} />
                <Route path="concepts/:id/edit" element={<AdminConceptEditor />} />
                <Route path="problems" element={<AdminProblems />} />
                <Route path="content-reports" element={<AdminContentReports />} />
                <Route path="problems/archived" element={<AdminArchivedProblems />} />
                <Route path="problems/new" element={<AdminProblemEditor />} />
                <Route path="problems/:id/edit" element={<AdminProblemEditor />} />
                <Route path="problems/:id" element={<AdminProblemEditor />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="deletion-requests" element={<AdminDeletionRequests />} />
                <Route path="users/:id" element={<AdminUserDetail />} />
                <Route path="sessions" element={<AdminSessions />} />
                <Route path="sessions/:id" element={<AdminSessionDetail />} />
                <Route path="operations" element={<AdminOperations />} />
                <Route path="notifications" element={<AdminNotifications />} />
                <Route path="audit-logs" element={<AdminAuditLogs />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="import" element={<AdminImport />} />
                <Route path="analytics" element={<AdminAnalytics />} />
                <Route path="levels" element={<AdminLevels />} />
                <Route path="levels/new" element={<AdminLevelEditor />} />
                <Route path="levels/:id/edit" element={<AdminLevelEditor />} />
                <Route path="profile" element={<AdminProfile />} />
              </Route>

              {/* ============================== */}
              {/* Redirects                      */}
              {/* ============================== */}
              <Route path="/" element={<RoleRedirect />} />
              <Route path="*" element={<RoleRedirect />} />
              </Routes>
            </Suspense>
          </NotificationProvider>
        </Router>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
