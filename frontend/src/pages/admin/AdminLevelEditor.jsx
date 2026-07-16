/**
 * AdminLevelEditor.jsx
 * --------------------
 * Dedicated create/edit screen for curriculum levels.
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

const emptyLevel = {
  name: "",
  slug: "",
  order_num: 0,
  description: "",
};

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

const AdminLevelEditor = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const isEditing = Boolean(id);
  const canManageContent = hasAdminPermission(user, "manage_content");
  const [formData, setFormData] = useState(emptyLevel);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadLevel = async () => {
      if (!canManageContent) return;
      if (!isEditing) return;

      try {
        const response = await api.getDeduped("/api/admin/levels");
        const level = (response.data.data || []).find(
          (item) => item.level_id === parseInt(id, 10),
        );
        if (!level) {
          setError("Level not found.");
          return;
        }

        setFormData({
          name: level.name || "",
          slug: level.slug || "",
          order_num: level.order_num || 0,
          description: level.description || "",
        });
      } catch (err) {
        setError("Failed to load level.");
      } finally {
        setLoading(false);
      }
    };

    loadLevel();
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

  const readinessChecks = [
    { label: "Name", done: Boolean(formData.name.trim()) },
    { label: "Slug", done: Boolean(formData.slug.trim()) },
    { label: "Order", done: String(formData.order_num).trim() !== "" },
    { label: "Description", done: Boolean(formData.description.trim()) },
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
      order_num: parseInt(formData.order_num, 10) || 0,
    };

    try {
      if (isEditing) {
        await api.put(`/api/admin/levels/${id}`, payload);
      } else {
        await api.post("/api/admin/levels", payload);
      }
      setSuccess("Level saved successfully.");
      window.setTimeout(() => navigate("/admin/levels"), 700);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save level."));
    } finally {
      setSaving(false);
    }
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include level editing access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-editor-page">
        <h1>{isEditing ? "Edit Level" : "New Level"}</h1>
        <LoadingSkeleton variant="card" lines={4} />
      </div>
    );
  }

  return (
    <div className="admin-editor-page">
      <div className="editor-page-header">
        <div>
          <span className="editor-kicker">Curriculum Level</span>
          <h1>{isEditing ? "Edit Level" : "New Level"}</h1>
        </div>
        <button
          className="admin-nav-btn"
          onClick={() => navigate("/admin/levels")}
        >
          Back to Levels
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
              <p>How the level appears in curriculum navigation.</p>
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
              <p>Lower numbers appear earlier in the learner journey.</p>
            </div>
            <div className="form-group">
              <label>Order Number</label>
              <input
                type="number"
                min="0"
                value={formData.order_num}
                onChange={(event) => updateField("order_num", event.target.value)}
                className="form-input"
              />
            </div>
          </section>

          <section className="editor-form-section">
            <div className="editor-section-heading">
              <h2>Description</h2>
              <p>Summarize the readiness milestone this level represents.</p>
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
          </section>

          <div className="editor-sticky-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Level"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate("/admin/levels")}
            >
              Cancel
            </button>
          </div>
        </form>

        <aside className="editor-readiness-panel">
          <div className="editor-readiness-score">
            <span>Level Readiness</span>
            <strong>{readinessPercent}%</strong>
          </div>
          <div className="editor-readiness-context">
            Order {formData.order_num || 0}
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

export default AdminLevelEditor;
