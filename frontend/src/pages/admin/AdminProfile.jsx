import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  FileCode2,
  LogOut,
  MonitorPlay,
  UserCircle,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import "./AdminProfile.css";

/**
 * Admin profile separates platform-operator identity from the player profile.
 * This keeps admin navigation/account actions available without cluttering the
 * learner-facing profile and dashboard.
 */
const AdminProfile = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await api.get("/api/admin/stats");
        setStats(response.data.data);
      } catch (err) {
        setError("Failed to load admin profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const contentHealth = stats?.contentHealth || {};
  const criticalIssues =
    Number(contentHealth.missing_tests || 0) +
    Number(contentHealth.missing_secret_tests || 0) +
    Number(contentHealth.invalid_function_format || 0);

  return (
    <div className="admin-profile">
      {loading ? (
        <LoadingSkeleton variant="card" lines={8} />
      ) : error ? (
        <ErrorMessage message={error} type="error" onDismiss={() => setError("")} />
      ) : (
        <>
          <section className="admin-profile-identity">
            <div className="admin-profile-avatar">
              {String(user?.username || "A").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <span className="admin-kicker">Admin profile</span>
              <h1>{user?.username || "Admin"}</h1>
              <p>{user?.email || "No email saved"} - Platform operator</p>
            </div>
            <div className="admin-profile-actions">
              <button className="btn btn-secondary" onClick={() => navigate("/dashboard")}>
                <MonitorPlay size={15} />
                Player View
              </button>
              <button className="btn btn-secondary" onClick={() => navigate("/profile")}>
                <UserCircle size={15} />
                Player Profile
              </button>
              <button className="btn btn-danger" onClick={logout}>
                <LogOut size={15} />
                Logout
              </button>
            </div>
          </section>

          <section className="admin-profile-grid">
            <div className="admin-profile-panel">
              <span className="admin-kicker">Role</span>
              <strong>Administrator</strong>
              <small>Content and system operations</small>
            </div>
            <div className="admin-profile-panel">
              <span className="admin-kicker">Content Scope</span>
              <strong>{stats?.problems || 0}</strong>
              <small>Problems across {stats?.concepts || 0} concepts</small>
            </div>
            <div className="admin-profile-panel">
              <span className="admin-kicker">Critical Attention</span>
              <strong>{criticalIssues}</strong>
              <small>Execution credibility blockers</small>
            </div>
          </section>

          <section className="admin-profile-workflows">
            <button onClick={() => navigate("/admin/problems")}>
              <FileCode2 size={18} />
              <span>Content Workspace</span>
              <strong>Problems</strong>
            </button>
            <button onClick={() => navigate("/admin/analytics")}>
              <BarChart3 size={18} />
              <span>Platform Evidence</span>
              <strong>Analytics</strong>
            </button>
            <button onClick={() => navigate("/admin/sessions")}>
              <Activity size={18} />
              <span>Arena Activity</span>
              <strong>Sessions</strong>
            </button>
            <button onClick={() => navigate("/admin/users")}>
              <Users size={18} />
              <span>Community</span>
              <strong>Users</strong>
            </button>
          </section>
        </>
      )}
    </div>
  );
};

export default AdminProfile;
