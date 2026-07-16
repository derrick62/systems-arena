/**
 * Signup.jsx - User Registration Page
 * ------------------------------------
 * Polished registration form matching Login styling with:
 *   - Same light theme as Login (not dark)
 *   - Password visibility toggle (eye icon)
 *   - Password strength indicator
 *   - Loading states during submission
 *   - Consistent error display
 *   - Auto-login after successful registration
 *
 * @module pages/Signup
 */

import React, { useState, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import { getErrorMessage } from "../../utils/errorHandling";
import "./Signup.css";

/**
 * Calculate password strength score (0-4).
 *
 * @param {string} password - The password to evaluate
 * @returns {{ score: number, label: string, color: string }}
 */
const getPasswordStrength = (password) => {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;

  const levels = [
    { label: "Very Weak", color: "#dc2626" },
    { label: "Weak", color: "#f97316" },
    { label: "Fair", color: "#d2991d" },
    { label: "Good", color: "#3b82f6" },
    { label: "Strong", color: "#16a34a" },
  ];

  return { score, ...levels[Math.min(score, 4)] };
};

/**
 * Signup Component
 * ----------------
 * Registration form with auto-login after successful signup.
 *
 * @returns {JSX.Element} Signup page
 */
const Signup = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    legalAccepted: false,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const redirectingRef = useRef(false);

  const { register } = useAuth();

  // Compute password strength (memoized)
  const passwordStrength = useMemo(
    () => getPasswordStrength(formData.password),
    [formData.password],
  );

  /**
   * Handle input changes.
   *
   * @param {Object} e - Input change event
   */
  const handleChange = (e) => {
    const { checked, name, type, value } = e.target;
    const nextValue = type === "checkbox" ? checked : value;
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
    if (error) setError("");
  };

  /**
   * Handle form submission.
   *
   * @param {Object} e - Form submit event
   */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.username.trim() ||
      !formData.email.trim() ||
      !formData.password.trim()
    ) {
      setError("Please fill in all fields.");
      return;
    }

    if (!formData.legalAccepted) {
      setError("Please accept the current legal policies before creating an account.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const username = formData.username.trim();
    const email = formData.email.trim();

    if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) {
      setError("Username must be 3-50 characters and use only letters, numbers, and underscores.");
      return;
    }

    if (!emailRegex.test(formData.email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (
      formData.password.length < 8 ||
      !/[A-Z]/.test(formData.password) ||
      !/[a-z]/.test(formData.password) ||
      !/[0-9]/.test(formData.password)
    ) {
      setError(
        "Password must be at least 8 characters and include uppercase, lowercase, and a number.",
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await register({
        username,
        email,
        password: formData.password,
        legalAccepted: formData.legalAccepted,
      });

      const { token, user } = response;

      if (token && user) {
        redirectingRef.current = true;
        navigate(user.is_admin ? "/admin" : "/dashboard", { replace: true });
      } else {
        redirectingRef.current = true;
        navigate("/login", { replace: true });
      }
    } catch (err) {
      const fieldMessage = Object.values(err.response?.data?.fields || {})?.[0]?.[0];
      const message = fieldMessage || getErrorMessage(err, "Registration failed. Please try again.");

      setError(message);
    } finally {
      if (!redirectingRef.current) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="auth-page signup-page">
      <div className="auth-card signup-container">
        <div className="auth-header">
          <div className="auth-brand-mark" aria-hidden="true">
            LCA
          </div>

          <div>
            <h1 className="auth-title signup-title">Systems Arena</h1>
            <p className="auth-subtitle signup-subtitle">Create your account and start practicing.</p>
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
          <label className="auth-field-label" htmlFor="signup-username">Username</label>
          <input
            id="signup-username"
            type="text"
            name="username"
            placeholder="Choose a username"
            value={formData.username}
            onChange={handleChange}
            required
            className="form-input"
            aria-label="Username"
            disabled={loading}
            autoComplete="username"
            autoFocus
          />

          <label className="auth-field-label" htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={formData.email}
            onChange={handleChange}
            required
            className="form-input"
            aria-label="Email"
            disabled={loading}
            autoComplete="email"
          />

          <div className="password-wrapper">
            <label className="auth-field-label" htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Create a secure password"
              value={formData.password}
              onChange={handleChange}
              required
              className="form-input password-input"
              aria-label="Password"
              disabled={loading}
              autoComplete="new-password"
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

          {formData.password.length > 0 && (
            <div className="password-strength">
              <div className="strength-bar-container">
                <div
                  className="strength-bar-fill"
                  style={{
                    width: `${(passwordStrength.score / 4) * 100}%`,
                    backgroundColor: passwordStrength.color,
                  }}
                />
              </div>
              <span
                className="strength-label"
                style={{ color: passwordStrength.color }}
              >
                {passwordStrength.label}
              </span>
            </div>
          )}

          <label className="legal-acceptance">
            <input
              type="checkbox"
              name="legalAccepted"
              checked={formData.legalAccepted}
              onChange={handleChange}
              disabled={loading}
              required
            />
            <span>
              I agree to the <Link to="/legal/terms" target="_blank">Terms and Conditions</Link>.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-signup btn-full"
          >
            {loading ? (
              <span className="btn-loading">
                <span className="spinner-small" />
                Creating Account...
              </span>
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        <p className="form-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
