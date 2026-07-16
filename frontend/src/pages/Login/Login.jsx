/**
 * Login.jsx - Login Page Component
 * ---------------------------------
 * Renders the login form with polished UX:
 *   - Loading skeleton while checking auth
 *   - Disabled inputs during submission
 *   - Password visibility toggle (eye icon)
 *   - Consistent error display
 *   - Keyboard-friendly (Enter to submit)
 *   - Supports both username and email login
 *
 * @module pages/Login
 */

import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import { getErrorMessage } from "../../utils/errorHandling";
import "./Login.css";

/**
 * Login Component
 * ---------------
 * Provides a polished login form for user authentication.
 * On successful login, redirects to the dashboard.
 *
 * @returns {JSX.Element} Login page
 */
const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const redirectingRef = useRef(false);

  const { user, login, isAuthenticated, loading: authLoading } = useAuth();

  useEffect(() => {
    const loginMessage = sessionStorage.getItem("loginMessage");
    if (loginMessage) {
      setError(loginMessage);
      sessionStorage.removeItem("loginMessage");
    }
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && !authLoading && !redirectingRef.current) {
      redirectingRef.current = true;
      navigate(user?.is_admin ? "/admin" : "/dashboard", { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate, user]);

  /**
   * Handle input changes with error clearing.
   *
   * @param {Object} e - Input change event
   */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  /**
   * Handle form submission.
   *
   * @param {Object} e - Form submit event
   */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.username.trim() || !formData.password.trim()) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const isEmail = formData.username.includes("@");
      const credentials = isEmail
        ? { email: formData.username.trim(), password: formData.password }
        : { username: formData.username.trim(), password: formData.password };

      const response = await login(credentials);
      const destination = response.user?.is_admin ? "/admin" : "/dashboard";

      redirectingRef.current = true;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Login failed. Please try again."));
    } finally {
      if (!redirectingRef.current) {
        setLoading(false);
      }
    }
  };

  // Show loading skeleton while checking auth state
  if (authLoading) {
    return (
      <div className="login-page">
      <div className="auth-card login-container auth-card-skeleton">
          <LoadingSkeleton variant="text" width="46px" height="46px" />
          <div style={{ height: "18px" }} />
          <LoadingSkeleton variant="text" width="190px" height="26px" />
          <div style={{ height: "8px" }} />
          <LoadingSkeleton variant="text" width="140px" height="16px" />
          <div style={{ height: "26px" }} />
          <LoadingSkeleton variant="text" width="100%" height="48px" />
          <div style={{ height: "12px" }} />
          <LoadingSkeleton variant="text" width="100%" height="48px" />
          <div style={{ height: "16px" }} />
          <LoadingSkeleton variant="button" width="100%" height="48px" />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page login-page">
      <div className="auth-card login-container">
        <div className="auth-header">
          <div className="auth-brand-mark" aria-hidden="true">
            LCA
          </div>

          <div>
            <h1 className="auth-title login-title">Systems Arena</h1>
            <p className="auth-subtitle login-subtitle">Login to continue your coding journey.</p>
          </div>
        </div>

        {error && (
          <ErrorMessage
            message={error}
            variant="banner"
            type="error"
            onDismiss={() => setError("")}
          />
        )}

        <form onSubmit={handleSubmit} noValidate>
          <label className="auth-field-label" htmlFor="login-identifier">Username or email</label>
          <input
            id="login-identifier"
            type="text"
            name="username"
            placeholder="you@example.com"
            value={formData.username}
            onChange={handleChange}
            required
            className="form-input"
            aria-label="Username or Email"
            disabled={loading}
            autoComplete="username"
            autoFocus
          />

          <div className="password-wrapper">
            <label className="auth-field-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
              className="form-input password-input"
              aria-label="Password"
              disabled={loading}
              autoComplete="current-password"
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              tabIndex={-1}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-full"
          >
            {loading ? (
              <span className="btn-loading">
                <span className="spinner-small" />
                Logging in...
              </span>
            ) : (
              "Login"
            )}
          </button>

          <div className="auth-form-link-row">
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
        </form>

        <p className="form-footer">
          No account? <Link to="/signup">Create one</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
