import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArchiveRestore, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { adminStepUpConfig, withAdminStepUp } from "../../services/adminStepUp";
import ConfirmModal from "../../components/ConfirmModal";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminArchivedProblems.css";

const formatDateTime = (value) => {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const AdminArchivedProblems = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageContent = hasAdminPermission(user, "manage_content");
  const canDeleteContent = hasAdminPermission(user, "delete_content");
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [restoreTarget, setRestoreTarget] = useState(null);

  useEffect(() => {
    if (canManageContent) fetchArchivedProblems();
  }, [canManageContent]);

  const fetchArchivedProblems = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/api/admin/problems/archived");
      setProblems(response.data?.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load archived problems."));
    } finally {
      setLoading(false);
    }
  };

  const filteredProblems = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return problems;

    return problems.filter((problem) =>
      [
        problem.title,
        problem.description,
        problem.concept_name,
        problem.difficulty,
        problem.problem_type,
        problem.tag_names,
        problem.archive_reason,
        problem.archived_by_username,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [problems, searchTerm]);

  const confirmRestore = async () => {
    if (!restoreTarget) return;

    setError("");
    setSuccess("");
    try {
      await withAdminStepUp(
        (token) =>
          api.put(
            `/api/admin/problems/${restoreTarget.problem_id}/restore`,
            {},
            adminStepUpConfig(token),
          ),
        `Restore archived problem "${restoreTarget.title}".`,
      );
      setProblems((current) =>
        current.filter((problem) => problem.problem_id !== restoreTarget.problem_id),
      );
      setSuccess(`Restored "${restoreTarget.title}" to the active problem list.`);
      setRestoreTarget(null);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to restore problem."));
    }
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include curriculum content access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-archived-problems admin-page-loading">
        <h1>Archived Problems</h1>
        <LoadingSkeleton variant="page" rows={3} />
      </div>
    );
  }

  return (
    <div className="admin-archived-problems">
      <div className="page-header archived-command-header">
        <div>
          <span className="admin-kicker">Content recovery</span>
          <h1>Archived Problems</h1>
          <p>
            Review soft-deleted problems and restore them to practice and arena
            selection when needed.
          </p>
        </div>
        <div className="problem-header-actions">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => navigate("/admin/problems")}
          >
            <ArrowLeft size={15} />
            Active Problems
          </button>
        </div>
      </div>

      <div className="archive-explainer">
        <ShieldCheck size={18} />
        <div>
          <strong>What restore does</strong>
          <span>
            Restore clears the problem archive fields in the database. It does
            not delete history, submissions, sessions, tags, or test cases.
          </span>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}
      {success && (
        <ErrorMessage
          type="success"
          message={success}
          onDismiss={() => setSuccess("")}
        />
      )}

      <div className="filters-row problem-filters-row admin-filter-toolbar is-compact">
        <label className="admin-search-wrap problem-search-wrap">
          <Search size={15} />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="filter-search"
            placeholder="Search title, concept, reason, or admin"
          />
        </label>
      </div>

      <div className="problem-results-meta">
        Showing {filteredProblems.length} of {problems.length} archived problems
      </div>

      {filteredProblems.length === 0 ? (
        <div className="archive-empty-state admin-empty-state">
          <ArchiveRestore size={24} />
          <strong>No archived problems found</strong>
          <span>
            Problems archived from the active list will appear here for review
            and recovery.
          </span>
        </div>
      ) : (
        <div className="archived-problems-grid">
          {filteredProblems.map((problem) => {
            const title =
              String(problem.title || "").trim() || `Problem #${problem.problem_id}`;
            const archivedBy =
              String(problem.archived_by_username || "").trim() || "Unknown admin";
            const reason =
              String(problem.archive_reason || "").trim() || "No archive reason recorded.";
            const tags = String(problem.tag_names || "")
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
              .slice(0, 4);

            return (
              <article className="archived-problem-card" key={problem.problem_id}>
                <div className="archived-card-topline">
                  <span>{problem.concept_name || "No concept"}</span>
                  <span>{formatDateTime(problem.archived_at)}</span>
                </div>
                <h2>{title}</h2>
                <div className="archived-card-meta">
                  <span className={`difficulty-tag difficulty-${String(problem.difficulty || "unknown").toLowerCase()}`}>
                    {problem.difficulty || "Unknown"}
                  </span>
                  <span className="type-tag type-practice">
                    {problem.problem_type || "Problem"}
                  </span>
                  <span>{problem.visible_test_count || 0} visible tests</span>
                  <span>{problem.secret_test_count || 0} secret tests</span>
                </div>
                {tags.length > 0 && (
                  <div className="tags-cell-content archived-tags">
                    {tags.map((tag) => (
                      <span key={tag} className="skill-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="archive-reason">
                  <strong>Archived by {archivedBy}</strong>
                  <span>{reason}</span>
                </div>
                <div className="archived-card-actions">
                  <button
                    type="button"
                    className="admin-action-btn admin-action-btn-edit"
                    onClick={() => navigate(`/admin/problems/${problem.problem_id}/edit`)}
                  >
                    Review
                  </button>
                  {canDeleteContent && (
                    <button
                      type="button"
                      className="admin-action-btn admin-action-btn-restore"
                      onClick={() => setRestoreTarget({ ...problem, title })}
                    >
                      <RotateCcw size={14} />
                      Restore
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(restoreTarget)}
        title="Restore Problem"
        message={
          restoreTarget
            ? `Restore "${restoreTarget.title}"? It will return to active admin lists and can be selected by learner and arena flows again.`
            : ""
        }
        confirmLabel="Restore Problem"
        onConfirm={confirmRestore}
        onCancel={() => setRestoreTarget(null)}
      />
    </div>
  );
};

export default AdminArchivedProblems;
