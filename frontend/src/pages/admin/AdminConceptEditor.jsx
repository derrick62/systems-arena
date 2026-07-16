/**
 * AdminConceptEditor.jsx
 * ----------------------
 * Dedicated create/edit screen for curriculum concepts.
 */

import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminConceptEditor.css";

const emptyConcept = {
  name: "",
  description: "",
  level_id: "",
  slug: "",
  order_num: 0,
  learning_objectives: "",
};

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

const AdminConceptEditor = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const isEditing = Boolean(id);
  const canManageContent = hasAdminPermission(user, "manage_content");
  const [formData, setFormData] = useState(emptyConcept);
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadData = async () => {
      if (!canManageContent) return;
      try {
        const [conceptsResponse, levelsResponse] = await Promise.all([
          api.getDeduped("/api/admin/concepts"),
          api.getDeduped("/api/admin/levels"),
        ]);

        setLevels(levelsResponse.data.data || []);

        if (isEditing) {
          const concept = (conceptsResponse.data.data || []).find(
            (item) => item.concept_id === parseInt(id, 10),
          );
          if (!concept) {
            setError("Concept not found.");
            return;
          }

          setFormData({
            name: concept.name || "",
            description: concept.description || "",
            level_id: concept.level_id || "",
            slug: concept.slug || "",
            order_num: concept.order_num || 0,
            learning_objectives: concept.learning_objectives || "",
          });
        }
      } catch (err) {
        setError("Failed to load concept editor data.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id, isEditing, canManageContent]);

  const updateField = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleNameChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      name: value,
      slug: prev.slug ? prev.slug : slugify(value),
    }));
    setError("");
    setFieldErrors((prev) => ({ ...prev, name: "", slug: "" }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim()) nextErrors.name = "Name is required.";
    if (!formData.slug.trim()) nextErrors.slug = "Slug is required.";
    if (formData.slug && !/^[a-z0-9-]+$/.test(formData.slug)) {
      nextErrors.slug = "Use lowercase letters, numbers, and hyphens only.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const selectedLevel = levels.find(
    (level) => String(level.level_id) === String(formData.level_id),
  );
  const readinessChecks = [
    { label: "Name", done: Boolean(formData.name.trim()) },
    { label: "Slug", done: Boolean(formData.slug.trim()) },
    { label: "Level", done: Boolean(formData.level_id) },
    { label: "Description", done: Boolean(formData.description.trim()) },
    {
      label: "Objectives",
      done: Boolean(formData.learning_objectives.trim()),
    },
  ];
  const readinessDone = readinessChecks.filter((check) => check.done).length;
  const readinessPercent = Math.round(
    (readinessDone / readinessChecks.length) * 100,
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canManageContent) return;
    if (!validate()) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...formData,
      level_id: formData.level_id || null,
      order_num: parseInt(formData.order_num, 10) || 0,
    };

    try {
      if (isEditing) {
        await api.put(`/api/admin/concepts/${id}`, payload);
      } else {
        await api.post("/api/admin/concepts", payload);
      }
      setSuccess("Concept saved successfully.");
      window.setTimeout(() => navigate("/admin/concepts"), 700);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save concept."));
    } finally {
      setSaving(false);
    }
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include concept editing access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-editor-page">
        <h1>{isEditing ? "Edit Concept" : "New Concept"}</h1>
        <LoadingSkeleton variant="card" lines={5} />
      </div>
    );
  }

  return (
    <div className="admin-editor-page">
      <div className="editor-page-header">
        <div>
          <span className="editor-kicker">Curriculum Concept</span>
          <h1>{isEditing ? "Edit Concept" : "New Concept"}</h1>
        </div>
        <button
          className="admin-nav-btn"
          onClick={() => navigate("/admin/concepts")}
        >
          Back to Concepts
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}
      {success && (
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess("")} />
      )}

      <div className="admin-editor-layout">
        <form className="admin-edit-form" onSubmit={handleSubmit}>
          <section className="editor-form-section">
            <div className="editor-section-heading">
              <h2>Identity</h2>
              <p>How this concept appears in curriculum navigation and filters.</p>
            </div>
            <div className="form-row">
              <div className="form-group" style={{ flex: 2 }}>
                <label>Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(event) => handleNameChange(event.target.value)}
                  className={`form-input ${fieldErrors.name ? "input-error" : ""}`}
                  required
                  autoFocus
                />
                {fieldErrors.name && (
                  <span className="field-error">{fieldErrors.name}</span>
                )}
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Slug</label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(event) =>
                    updateField("slug", slugify(event.target.value))
                  }
                  className={`form-input ${fieldErrors.slug ? "input-error" : ""}`}
                />
                {fieldErrors.slug && (
                  <span className="field-error">{fieldErrors.slug}</span>
                )}
              </div>
            </div>
          </section>

          <section className="editor-form-section">
            <div className="editor-section-heading">
              <h2>Placement</h2>
              <p>Where the concept sits in the learning path.</p>
            </div>
            <div className="form-row">
              <div className="form-group" style={{ flex: 2 }}>
                <label>Curriculum Level</label>
                <select
                  value={formData.level_id || ""}
                  onChange={(event) => updateField("level_id", event.target.value)}
                  className="form-input"
                >
                  <option value="">No level</option>
                  {levels.map((level) => (
                    <option key={level.level_id} value={level.level_id}>
                      Level {level.order_num}: {level.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Order Number</label>
                <input
                  type="number"
                  min="0"
                  value={formData.order_num}
                  onChange={(event) => updateField("order_num", event.target.value)}
                  className="form-input"
                />
              </div>
            </div>
          </section>

          <section className="editor-form-section">
            <div className="editor-section-heading">
              <h2>Teaching Notes</h2>
              <p>Clarify what this topic teaches and why it matters.</p>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={formData.description}
                onChange={(event) => updateField("description", event.target.value)}
                className="form-input"
                rows={4}
              />
            </div>

            <div className="form-group">
              <label>Learning Objectives</label>
              <textarea
                value={formData.learning_objectives}
                onChange={(event) =>
                  updateField("learning_objectives", event.target.value)
                }
                className="form-input"
                rows={4}
              />
            </div>
          </section>

          <div className="editor-sticky-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Concept"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate("/admin/concepts")}
            >
              Cancel
            </button>
          </div>
        </form>

        <aside className="editor-readiness-panel">
          <div className="editor-readiness-score">
            <span>Concept Readiness</span>
            <strong>{readinessPercent}%</strong>
          </div>
          <div className="editor-readiness-context">
            {selectedLevel ? `Level ${selectedLevel.order_num}` : "Unassigned"}
          </div>
          <div className="editor-readiness-progress">
            <span style={{ width: `${readinessPercent}%` }} />
          </div>
          <div className="editor-readiness-list">
            {readinessChecks.map((check) => (
              <div
                key={check.label}
                className={`editor-readiness-check ${check.done ? "is-done" : ""}`}
              >
                <span>{check.done ? "✓" : "•"}</span>
                {check.label}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AdminConceptEditor;
