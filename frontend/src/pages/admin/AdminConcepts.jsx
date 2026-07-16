/**
 * AdminConcepts.jsx - Concept Management Page
 * -------------------------------------------
 * List and delete programming concepts. Create/edit lives on dedicated pages.
 */

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Edit3, FileCode2, Plus, Trash2 } from "lucide-react";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminConcepts.css";

const AdminConcepts = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageContent = hasAdminPermission(user, "manage_content");
  const canDeleteContent = hasAdminPermission(user, "delete_content");
  const [concepts, setConcepts] = useState([]);
  const [levels, setLevels] = useState([]);
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (canManageContent) fetchConcepts();
  }, [canManageContent]);

  const fetchConcepts = async () => {
    setLoading(true);
    try {
      const [conceptRes, levelRes, problemRes] = await Promise.all([
        api.getDeduped("/api/admin/concepts"),
        api.getDeduped("/api/admin/levels"),
        api.get("/api/admin/problems"),
      ]);
      setConcepts(conceptRes.data.data);
      setLevels(levelRes.data.data);
      setProblems(problemRes.data.data);
    } catch (err) {
      setError("Failed to load concepts.");
    } finally {
      setLoading(false);
    }
  };

  const getConceptReadiness = (conceptId) => {
    const conceptProblems = problems.filter((p) => p.concept_id === conceptId);
    const readyProblems = conceptProblems.filter(
      (p) =>
        Number(p.test_case_count || 0) > 0 &&
        Number(p.secret_test_count || 0) > 0 &&
        String(p.tag_names || "").trim(),
    );

    return {
      total: conceptProblems.length,
      ready: readyProblems.length,
    };
  };

  const groupedConcepts = levels
    .map((level) => ({
      ...level,
      concepts: concepts
        .filter((concept) => concept.level_id === level.level_id)
        .sort((a, b) => Number(a.order_num || 0) - Number(b.order_num || 0)),
    }))
    .filter((level) => level.concepts.length > 0);

  const unassignedConcepts = concepts
    .filter(
      (concept) =>
        !concept.level_id ||
        !levels.some((level) => level.level_id === concept.level_id),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalReadyProblems = concepts.reduce(
    (sum, concept) => sum + getConceptReadiness(concept.concept_id).ready,
    0,
  );

  const handleDelete = async (id, name) => {
    if (!canDeleteContent) return;
    setDeleteTarget({ id, name });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await withAdminStepUp(
        (token) => api.delete(
          `/api/admin/concepts/${deleteTarget.id}`,
          adminStepUpConfig(token),
        ),
        `Delete concept "${deleteTarget.name}".`,
      );
      setDeleteTarget(null);
      fetchConcepts();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete concept."));
    }
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include curriculum concept access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-concepts">
        <h1>Concepts</h1>
        {[1, 2, 3].map((i) => (
          <LoadingSkeleton key={i} variant="card" lines={2} />
        ))}
      </div>
    );
  }

  return (
    <div className="admin-concepts">
      <div className="page-header">
        <div>
          <span className="admin-kicker">Curriculum Topics</span>
          <h1>Concepts</h1>
          <p>Grouped by level, with problem readiness derived from existing tests and tags.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/admin/concepts/new")}
        >
          <Plus size={16} />
          Add Concept
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <div className="concept-summary-grid">
        <div className="concept-summary-card admin-summary-card">
          <span>Concepts</span>
          <strong>{concepts.length}</strong>
        </div>
        <div className="concept-summary-card admin-summary-card">
          <span>Levels Used</span>
          <strong>{groupedConcepts.length}</strong>
        </div>
        <div className="concept-summary-card admin-summary-card">
          <span>Ready Problems</span>
          <strong>{totalReadyProblems}</strong>
        </div>
      </div>

      <div className="concepts-list">
        {concepts.length === 0 ? (
          <p className="empty-text">No concepts yet. Add your first one!</p>
        ) : (
          <>
            {[...groupedConcepts, ...(unassignedConcepts.length > 0 ? [{
              level_id: "unassigned",
              name: "Unassigned",
              order_num: "-",
              concepts: unassignedConcepts,
            }] : [])].map((level) => (
              <section key={level.level_id} className="concept-level-section">
                <div className="concept-level-header">
                  <div>
                    <span className="level-index">
                      {level.order_num === "-" ? "No level" : `Level ${level.order_num}`}
                    </span>
                    <h2>{level.name}</h2>
                  </div>
                  <span className="level-topic-count">
                    {level.concepts.length} concept{level.concepts.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="concept-card-list">
                  {level.concepts.map((concept) => {
                    const readiness = getConceptReadiness(concept.concept_id);
                    const hasProblems = Number(concept.problem_count || 0) > 0;
                    const isReady = readiness.total > 0 && readiness.ready === readiness.total;

                    return (
                      <div key={concept.concept_id} className="concept-card">
                        <div className="concept-info">
                          <div className="concept-title-row">
                            <h4>{concept.name}</h4>
                            <span className={`concept-readiness ${isReady ? "ready" : "needs-work"}`}>
                              {isReady ? "Ready" : "Needs work"}
                            </span>
                          </div>
                          <p>{concept.description || "No description"}</p>
                          <div className="concept-meta-row">
                            <span>{concept.problem_count} problem(s)</span>
                            <span>{readiness.ready}/{readiness.total} ready</span>
                            {concept.slug && <span>{concept.slug}</span>}
                          </div>
                        </div>
                        <div className="concept-actions">
                          <button
                            className="admin-action-btn admin-action-btn-view"
                            onClick={() => navigate(`/admin/problems?concept=${concept.concept_id}`)}
                          >
                            <FileCode2 size={14} />
                            Problems
                          </button>
                          <button
                            className="admin-action-btn admin-action-btn-edit"
                            onClick={() =>
                              navigate(`/admin/concepts/${concept.concept_id}/edit`)
                            }
                          >
                            <Edit3 size={14} />
                            Edit
                          </button>
                          {canDeleteContent && (
                            <button
                              className="admin-action-btn admin-action-btn-danger"
                              onClick={() => handleDelete(concept.concept_id, concept.name)}
                              disabled={hasProblems}
                              title={hasProblems ? "Delete problems first" : "Delete concept"}
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Concept"
        message={
          deleteTarget
            ? `Delete concept "${deleteTarget.name}"? This only works if no problems are linked.`
            : ""
        }
        confirmLabel="Delete Concept"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminConcepts;
