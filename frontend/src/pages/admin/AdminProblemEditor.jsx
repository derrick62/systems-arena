/**
 * AdminProblemEditor.jsx - Problem Editor Page
 * --------------------------------------------
 * Create or edit a problem with its test cases.
 * Uses the TestCaseForm component for test case management.
 */

import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import TestCaseForm from "../../components/admin/TestCaseForm";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminProblemEditor.css";

const AdminProblemEditor = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const isEditing = !!id;
  const canManageContent = hasAdminPermission(user, "manage_content");
  const canDeleteContent = hasAdminPermission(user, "delete_content");

  const [concepts, setConcepts] = useState([]);
  const [testCases, setTestCases] = useState([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showTestCaseForm, setShowTestCaseForm] = useState(false);
  const [editingTestCase, setEditingTestCase] = useState(null);
  const [testCaseDefaults, setTestCaseDefaults] = useState(null);
  const [draftTestCaseSeq, setDraftTestCaseSeq] = useState(1);
  const [deleteTestCaseTarget, setDeleteTestCaseTarget] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    function_signature: "", // NEW
    description: "",
    difficulty: "Easy",
    concept_id: "",
    problem_type: "competitive",
    problem_format: "script", // NEW
    practice_type: "practice",
    order_num: 0,
    estimated_time_sec: 300,
    xp_reward: 10,
    points: 100,
    learning_goal: "",
    pattern_type: "",
    cognitive_level: "apply",
    hint_level: "medium",
    is_assessment: false,
    variant_group: "",
    tags: "",
    hint: "",
    explanation: "",
  });

  // Load concepts on mount
  useEffect(() => {
    if (!canManageContent) return;
    loadConcepts();
    if (isEditing) {
      loadProblem();
      loadTestCases();
    }
  }, [id, canManageContent]);

  const loadConcepts = async () => {
    try {
      const response = await api.getDeduped("/api/admin/concepts");
      setConcepts(response.data.data);
      if (!isEditing && response.data.data.length > 0) {
        setFormData((prev) => ({
          ...prev,
          concept_id: response.data.data[0].concept_id,
        }));
      }
    } catch (err) {
      setError("Failed to load concepts.");
    }
  };

  const loadProblem = async () => {
    try {
      const response = await api.get("/api/admin/problems");
      const problem = response.data.data.find(
        (p) => p.problem_id === parseInt(id),
      );
      if (problem) {
        setFormData({
          title: problem.title,
          function_signature: problem.function_signature || "", // NEW
          description: problem.description,
          difficulty: problem.difficulty,
          concept_id: problem.concept_id,
          problem_type: problem.problem_type || "competitive",
          problem_format: problem.problem_format || "script", // NEW
          practice_type: problem.practice_type || "practice",
          order_num: problem.order_num || 0,
          estimated_time_sec: problem.estimated_time_sec || 300,
          xp_reward: problem.xp_reward || 10,
          points: problem.points || 100,
          learning_goal: problem.learning_goal || "",
          pattern_type: problem.pattern_type || "",
          cognitive_level: problem.cognitive_level || "apply",
          hint_level: problem.hint_level || "medium",
          is_assessment: Boolean(problem.is_assessment),
          variant_group: problem.variant_group || "",
          tags: problem.tag_names || "",
          hint: problem.hint || "",
          explanation: problem.explanation || "",
        });
      }
    } catch (err) {
      setError("Failed to load problem.");
    } finally {
      setLoading(false);
    }
  };

  const loadTestCases = useCallback(async () => {
    try {
      const response = await api.get(`/api/admin/problems/${id}/test-cases`);
      setTestCases(response.data.data);
    } catch (err) {
      setError("Failed to load test cases.");
    }
  }, [id]);

  /**
   * Handle form field changes.
   */
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    setError("");
    setSuccess("");
  };

  /**
   * Save the problem (create or update).
   */
  const handleSaveProblem = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (isEditing) {
        await api.put(`/api/admin/problems/${id}`, formData);
        setSuccess("Problem saved successfully.");
      } else {
        const response = await api.post("/api/admin/problems", {
          ...formData,
          test_cases: testCases, // Include test cases on create
        });
        const newId = response.data.data.problem_id;
        navigate(`/admin/problems/${newId}/edit`, { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save problem."));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Save a test case (create or update).
   */
  const handleSaveTestCase = async (tcData) => {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (!isEditing) {
        if (editingTestCase) {
          setTestCases((prev) =>
            prev.map((tc) =>
              tc.test_case_id === editingTestCase.test_case_id
                ? { ...tc, ...tcData }
                : tc,
            ),
          );
        } else {
          setTestCases((prev) => [
            ...prev,
            {
              ...tcData,
              test_case_id: `draft-${draftTestCaseSeq}`,
            },
          ]);
          setDraftTestCaseSeq((prev) => prev + 1);
        }
        setShowTestCaseForm(false);
        setEditingTestCase(null);
        setTestCaseDefaults(null);
        setSuccess(
          editingTestCase
            ? "Draft test case updated."
            : "Draft test case added.",
        );
        return;
      }

      if (editingTestCase) {
        // Update existing test case
        await api.put(
          `/api/admin/test-cases/${editingTestCase.test_case_id}`,
          tcData,
        );
      } else {
        // Add new test case
        await api.post(`/api/admin/problems/${id}/test-cases`, tcData);
      }
      setShowTestCaseForm(false);
      setEditingTestCase(null);
      setTestCaseDefaults(null);
      loadTestCases();
      setSuccess(
        editingTestCase
          ? "Test case updated successfully."
          : "Test case added successfully.",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save test case."));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Delete a test case.
   */
  const handleDeleteTestCase = async (tcId) => {
    if (!canDeleteContent) return;
    setDeleteTestCaseTarget(tcId);
  };

  const confirmDeleteTestCase = async () => {
    if (!deleteTestCaseTarget) return;
    if (!canDeleteContent) return;
    if (!isEditing) {
      setTestCases((prev) =>
        prev.filter((tc) => tc.test_case_id !== deleteTestCaseTarget),
      );
      setDeleteTestCaseTarget(null);
      return;
    }

    try {
      await withAdminStepUp(
        (token) => api.delete(
          `/api/admin/test-cases/${deleteTestCaseTarget}`,
          adminStepUpConfig(token),
        ),
        "Delete this test case.",
      );
      setDeleteTestCaseTarget(null);
      loadTestCases();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete test case."));
    }
  };

  /**
   * Open form to edit an existing test case.
   */
  const handleEditTestCase = (tc) => {
    setEditingTestCase(tc);
    setTestCaseDefaults(null);
    setShowTestCaseForm(true);
  };

  const visibleTestCount = testCases.filter((tc) => !tc.is_secret).length;
  const secretTestCount = testCases.filter((tc) => tc.is_secret).length;
  const testCaseReady = visibleTestCount > 0 && secretTestCount > 0;
  const readinessChecks = [
    { label: "Title", done: Boolean(formData.title.trim()) },
    { label: "Concept", done: Boolean(formData.concept_id) },
    { label: "Description", done: Boolean(formData.description.trim()) },
    { label: "Tags", done: Boolean(String(formData.tags || "").trim()) },
    { label: "Visible test", done: visibleTestCount > 0 },
    { label: "Secret test", done: secretTestCount > 0 },
    ...(formData.problem_format === "function"
      ? [
          {
            label: "Function signature",
            done: Boolean(formData.function_signature.trim()),
          },
        ]
      : []),
    ...(formData.problem_type === "practice"
      ? [
          { label: "Hint", done: Boolean(formData.hint.trim()) },
          { label: "Explanation", done: Boolean(formData.explanation.trim()) },
        ]
      : []),
  ];
  const readinessDone = readinessChecks.filter((check) => check.done).length;
  const readinessPercent = Math.round(
    (readinessDone / readinessChecks.length) * 100,
  );

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include problem editing access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-problem-editor">
        <h1>{isEditing ? "Edit Problem" : "New Problem"}</h1>
        <LoadingSkeleton variant="card" lines={6} />
      </div>
    );
  }

  return (
    <div className="admin-problem-editor">
      <div className="page-header">
        <h1>{isEditing ? "Edit Problem" : "New Problem"}</h1>
        <button
          className="admin-nav-btn"
          onClick={() => navigate("/admin/problems")}
        >
          Back to Problems
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}
      {success && (
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess("")} />
      )}

      <div className="problem-editor-layout">
        <form className="problem-form" onSubmit={handleSaveProblem}>
          <section className="problem-form-section">
            <div className="section-heading">
              <span>Basics</span>
              <small>Placement and student-facing identity</small>
            </div>
            <div className="form-row">
              <div className="form-group form-group-title">
                <label>Title</label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder="e.g., Two Sum"
                />
              </div>
            </div>
            <div className="form-row form-row-3col">
              <div className="form-group">
                <label>Concept</label>
                <select
                  name="concept_id"
                  value={formData.concept_id}
                  onChange={handleChange}
                  required
                  className="form-input"
                >
                  <option value="">Select concept...</option>
                  {concepts.map((c) => (
                    <option key={c.concept_id} value={c.concept_id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Difficulty</label>
                <select
                  name="difficulty"
                  value={formData.difficulty}
                  onChange={handleChange}
                  className="form-input"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div className="form-group">
                <label>Order</label>
                <input
                  type="number"
                  name="order_num"
                  value={formData.order_num || 0}
                  onChange={handleChange}
                  className="form-input"
                  min="0"
                />
              </div>
            </div>
            <div className="form-row form-row-3col">
              <div className="form-group">
                <label>Problem Type</label>
                <select
                  name="problem_type"
                  value={formData.problem_type || "competitive"}
                  onChange={handleChange}
                  className="form-input"
                >
                  <option value="competitive">Competitive</option>
                  <option value="practice">Practice</option>
                </select>
              </div>
              {formData.problem_type === "practice" && (
                <div className="form-group">
                  <label>Practice Type</label>
                  <select
                    name="practice_type"
                    value={formData.practice_type || "practice"}
                    onChange={handleChange}
                    className="form-input"
                  >
                    <option value="guided">Guided</option>
                    <option value="practice">Independent</option>
                  </select>
                </div>
              )}
              <div className="form-group">
                <label>Skill Tags</label>
                <input
                  type="text"
                  name="tags"
                  value={formData.tags || ""}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="loops, accumulator, input parsing"
                />
              </div>
            </div>
          </section>

          <section className="problem-form-section">
            <div className="section-heading">
              <span>Student Prompt</span>
              <small>What learners see before and after solving</small>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                className="form-input"
                rows={7}
                placeholder="Describe the task, input format, output format, and examples..."
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Hint</label>
                <textarea
                  name="hint"
                  value={formData.hint || ""}
                  onChange={handleChange}
                  className="form-input"
                  rows={3}
                  placeholder="A nudge that helps without giving away the solution..."
                />
              </div>
              <div className="form-group">
                <label>Explanation</label>
                <textarea
                  name="explanation"
                  value={formData.explanation || ""}
                  onChange={handleChange}
                  className="form-input"
                  rows={3}
                  placeholder="Why the expected approach works..."
                />
              </div>
            </div>
          </section>

          <section className="problem-form-section">
            <div className="section-heading">
              <span>Judge Setup</span>
              <small>How submissions are called and evaluated</small>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Problem Format</label>
                <select
                  name="problem_format"
                  value={formData.problem_format || "script"}
                  onChange={handleChange}
                  className="form-input"
                >
                  <option value="script">Script</option>
                  <option value="function">Function</option>
                </select>
              </div>
              <div className="form-group form-group-title">
                <label>Function Signature</label>
                <input
                  type="text"
                  name="function_signature"
                  value={formData.function_signature || ""}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="e.g., addNumbers(a, b)"
                  disabled={formData.problem_format !== "function"}
                />
              </div>
            </div>
          </section>

          <details className="advanced-panel">
            <summary>Advanced Details</summary>
            <div className="advanced-panel-body">
              <div className="form-row form-row-3col">
                <div className="form-group">
                  <label>Estimated Time (seconds)</label>
                  <input
                    type="number"
                    name="estimated_time_sec"
                    value={formData.estimated_time_sec || 300}
                    onChange={handleChange}
                    className="form-input"
                    min="30"
                  />
                </div>
                <div className="form-group">
                  <label>XP Reward</label>
                  <input
                    type="number"
                    name="xp_reward"
                    value={formData.xp_reward || 10}
                    onChange={handleChange}
                    className="form-input"
                    min="1"
                  />
                </div>
                <div className="form-group">
                  <label>Competitive Points</label>
                  <input
                    type="number"
                    name="points"
                    value={formData.points || 100}
                    onChange={handleChange}
                    className="form-input"
                    min="1"
                  />
                </div>
              </div>
              <div className="form-row form-row-3col">
                <div className="form-group">
                  <label>Pattern Type</label>
                  <input
                    type="text"
                    name="pattern_type"
                    value={formData.pattern_type || ""}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="accumulator, branching, array-scan"
                  />
                </div>
                <div className="form-group">
                  <label>Cognitive Level</label>
                  <select
                    name="cognitive_level"
                    value={formData.cognitive_level || "apply"}
                    onChange={handleChange}
                    className="form-input"
                  >
                    <option value="recall">Recall</option>
                    <option value="apply">Apply</option>
                    <option value="combine">Combine</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Hint Level</label>
                  <select
                    name="hint_level"
                    value={formData.hint_level || "medium"}
                    onChange={handleChange}
                    className="form-input"
                  >
                    <option value="none">None</option>
                    <option value="light">Light</option>
                    <option value="medium">Medium</option>
                    <option value="strong">Strong</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Learning Goal</label>
                  <input
                    type="text"
                    name="learning_goal"
                    value={formData.learning_goal || ""}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="What should the learner be able to do after this?"
                  />
                </div>
                <div className="form-group">
                  <label>Variant Group</label>
                  <input
                    type="text"
                    name="variant_group"
                    value={formData.variant_group || ""}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="cpp-loops-accumulator"
                  />
                </div>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  name="is_assessment"
                  checked={Boolean(formData.is_assessment)}
                  onChange={handleChange}
                />
                Assessment / readiness-check problem
              </label>
            </div>
          </details>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? "Saving..."
                : isEditing
                  ? "Update Problem"
                  : "Create Problem"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate("/admin/problems")}
            >
              Cancel
            </button>
          </div>
        </form>

        <aside className="readiness-panel">
          <div className="readiness-score">
            <span>Problem Readiness</span>
            <strong>{readinessPercent}%</strong>
          </div>
          <div className="readiness-progress">
            <span style={{ width: `${readinessPercent}%` }} />
          </div>
          <div className="readiness-checklist">
            {readinessChecks.map((check) => (
              <div
                key={check.label}
                className={`readiness-check ${check.done ? "is-done" : ""}`}
              >
                <span>{check.done ? "✓" : "•"}</span>
                {check.label}
              </div>
            ))}
          </div>
        </aside>
      </div>

      <div className="test-cases-section">
        <div className="tc-section-header">
          <div>
            <h3>Test Cases</h3>
            <p>
              {isEditing
                ? "Visible cases explain feedback. Secret cases protect assessment quality."
                : "Add visible and secret test cases now. They will be saved with the problem."}
            </p>
          </div>
          <div className="tc-action-group">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setEditingTestCase(null);
                setTestCaseDefaults({ is_secret: false });
                setShowTestCaseForm(true);
              }}
            >
              + Visible Test
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingTestCase(null);
                setTestCaseDefaults({ is_secret: true });
                setShowTestCaseForm(true);
              }}
            >
              + Secret Test
            </button>
          </div>
        </div>

        {!isEditing && testCases.length > 0 && (
          <div className="tc-draft-note">
            These test cases are drafts until you click Create Problem.
          </div>
        )}

        <div className="tc-quality-strip">
          <div className="tc-quality-item">
            <span>Total</span>
            <strong>{testCases.length}</strong>
          </div>
          <div className="tc-quality-item">
            <span>Visible</span>
            <strong>{visibleTestCount}</strong>
          </div>
          <div className="tc-quality-item">
            <span>Secret</span>
            <strong>{secretTestCount}</strong>
          </div>
          <div
            className={`tc-quality-status ${
              testCaseReady ? "tc-ready" : "tc-needs-work"
            }`}
          >
            {testCaseReady ? "Ready" : "Needs visible and secret tests"}
          </div>
        </div>

        {testCases.length === 0 ? (
          <div className="tc-empty-state">
            <strong>No test cases yet</strong>
            <span>Add at least one visible test and one secret test.</span>
          </div>
        ) : (
          <div className="tc-list">
            {testCases.map((tc, index) => (
              <div key={tc.test_case_id} className="tc-card">
                <div className="tc-card-header">
                  <div className="tc-title-stack">
                    <span className="tc-number">Test Case #{index + 1}</span>
                    <span
                      className={`tc-visibility ${
                        tc.is_secret ? "tc-secret" : "tc-visible"
                      }`}
                    >
                      {tc.is_secret ? "Secret" : "Visible"}
                    </span>
                    {!isEditing && <span className="tc-draft-pill">Draft</span>}
                  </div>
                  <div className="tc-card-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleEditTestCase(tc)}
                    >
                      Edit
                    </button>
                    {canDeleteContent && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteTestCase(tc.test_case_id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                <div className="tc-card-body">
                  <div className="tc-data-row">
                    <span className="tc-label">Input:</span>
                    <code className="tc-code">{tc.input_data}</code>
                  </div>
                  <div className="tc-data-row">
                    <span className="tc-label">Expected:</span>
                    <code className="tc-code">{tc.expected_output}</code>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Test Case Form Modal */}
      {showTestCaseForm && (
        <TestCaseForm
          initialData={editingTestCase || testCaseDefaults}
          problemFormat={formData.problem_format || "script"}
          onSave={handleSaveTestCase}
          onCancel={() => {
            setShowTestCaseForm(false);
            setEditingTestCase(null);
            setTestCaseDefaults(null);
          }}
        />
      )}
      <ConfirmModal
        open={Boolean(deleteTestCaseTarget)}
        title="Delete Test Case"
        message="Delete this test case? This cannot be undone."
        confirmLabel="Delete Test Case"
        variant="danger"
        onConfirm={confirmDeleteTestCase}
        onCancel={() => setDeleteTestCaseTarget(null)}
      />
    </div>
  );
};

export default AdminProblemEditor;
