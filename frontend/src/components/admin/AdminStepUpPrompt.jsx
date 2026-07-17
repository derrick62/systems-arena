import React, { useEffect, useState } from "react";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminStepUpPrompt.css";

const AdminStepUpPrompt = () => {
  const [request, setRequest] = useState(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    window.__systemsArenaAdminStepUpPromptMounted = true;

    const handleRequest = (event) => {
      setPassword("");
      setError("");
      setSubmitting(false);
      setRequest(event.detail);
    };

    window.addEventListener("admin-step-up:request", handleRequest);
    return () => {
      delete window.__systemsArenaAdminStepUpPromptMounted;
      window.removeEventListener("admin-step-up:request", handleRequest);
    };
  }, []);

  if (!request) return null;

  const close = () => {
    if (submitting) return;
    const error = new Error("Admin confirmation cancelled.");
    error.userMessage = "Admin confirmation cancelled.";
    error.response = { data: { message: error.userMessage } };
    request.reject?.(error);
    setRequest(null);
    setPassword("");
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextPassword = password.trim();
    if (!nextPassword || submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const token =
        typeof request.confirm === "function"
          ? await request.confirm(nextPassword)
          : nextPassword;
      request.resolve?.(token);
      setRequest(null);
      setPassword("");
    } catch (err) {
      setError(getErrorMessage(err, "Password confirmation failed."));
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-step-up-backdrop" role="presentation">
      <form className="admin-step-up-modal" onSubmit={submit}>
        <div>
          <span className="admin-step-up-kicker">Sensitive Action</span>
          <h2>Confirm Admin Password</h2>
          <p>
            {request.reason ||
              "Confirm your password to continue with this admin action."}
          </p>
        </div>

        <label className="admin-step-up-field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError("");
            }}
            autoFocus
            autoComplete="current-password"
            disabled={submitting}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "admin-step-up-error" : undefined}
          />
        </label>

        {error && (
          <div className="admin-step-up-error" id="admin-step-up-error" role="alert">
            {error}
          </div>
        )}

        <div className="admin-step-up-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={close}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!password.trim() || submitting}
          >
            {submitting ? "Confirming..." : "Confirm"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminStepUpPrompt;
