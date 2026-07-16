/**
 * AdminImport.jsx - Bulk Import Page
 * ----------------------------------
 * Upload a JSON file containing multiple problems with test cases.
 *
 * Phase 1 change: after a successful import, navigates to
 * /admin/problems?imported=N&skipped=N&duplicates=N so the problems page
 * can show a contextual banner without the admin having to manually navigate.
 */

import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminImport.css";

const SAMPLE_JSON = `[
  {
    "title": "Sum of First N Numbers",
    "description": "Read an integer n and print the sum of all integers from 1 through n.",
    "difficulty": "Easy",
    "concept_name": "Loops",
    "problem_type": "competitive",
    "problem_format": "script",
    "estimated_time_sec": 300,
    "xp_reward": 10,
    "points": 100,
    "tags": ["loops", "accumulator", "arithmetic"],
    "hint": "Keep a running total and add each number inside the loop.",
    "explanation": "A loop from 1 to n visits every required value once, so adding each value gives the final sum.",
    "test_cases": [
      {
        "input_data": "5",
        "expected_output": "15",
        "is_secret": false
      },
      {
        "input_data": "100",
        "expected_output": "5050",
        "is_secret": true
      }
    ]
  },
  {
    "title": "Maximum of Three",
    "description": "Read three integers and print the largest value.",
    "difficulty": "Easy",
    "concept_name": "Conditionals",
    "problem_type": "practice",
    "practice_type": "practice",
    "problem_format": "script",
    "estimated_time_sec": 240,
    "xp_reward": 10,
    "points": 80,
    "tags": ["conditionals", "comparison"],
    "hint": "Compare the current best value against each input.",
    "explanation": "Tracking the largest value lets the solution work without hard-coding any input order.",
    "test_cases": [
      {
        "input_data": "3 9 4",
        "expected_output": "9",
        "is_secret": false
      }
    ]
  }
]`;

const normalizeTitle = (value) => String(value || "").trim().toLowerCase();

const getProblemIdentity = (problem) =>
  [
    String(problem.concept_id || problem.concept_name || "").trim().toLowerCase(),
    problem.problem_type || "competitive",
    normalizeTitle(problem.title),
  ].join("::");

const analyzeProblem = (problem, duplicateIdentities = new Set()) => {
  const testCases = Array.isArray(problem.test_cases) ? problem.test_cases : [];
  const visibleTests = testCases.filter((tc) => !tc.is_secret).length;
  const secretTests = testCases.filter((tc) => tc.is_secret).length;
  const warnings = [];

  if (!problem.title) warnings.push("missing title");
  if (!problem.description) warnings.push("missing description");
  if (!problem.concept_name) warnings.push("missing concept");
  if (!problem.hint) warnings.push("missing hint");
  if (!problem.explanation) warnings.push("missing explanation");
  if (!Array.isArray(problem.tags) || problem.tags.length === 0) {
    warnings.push("missing tags");
  }
  if (visibleTests === 0) warnings.push("no visible test");
  if (secretTests === 0) warnings.push("no secret test");
  if (testCases.length > 0 && testCases.length < 5) warnings.push("fewer than 5 tests");
  if (problem.practice_type === "guided") {
    if (!problem.guided_template) warnings.push("guided problem missing template");
    if (problem.guided_template && !String(problem.guided_template).includes("___")) {
      warnings.push("guided template has no blank");
    }
  }
  if (duplicateIdentities.has(getProblemIdentity(problem))) {
    warnings.push("duplicate in import file");
  }

  return {
    visibleTests,
    secretTests,
    warnings,
    ready: warnings.length === 0,
  };
};

const AdminImport = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageContent = hasAdminPermission(user, "manage_content");
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleFileChange = (e) => {
    if (!canManageContent) return;
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setError("");
    setResult(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!Array.isArray(parsed)) {
          setError("File must contain a JSON array of problems.");
          setPreview(null);
          return;
        }
        setPreview(parsed);
      } catch (err) {
        setError("Invalid JSON file. Please check the format.");
        setPreview(null);
      }
    };
    reader.readAsText(selectedFile);
  };

  const previewStats = preview
    ? preview.reduce(
        (stats, problem) => {
          const identities = preview.map(getProblemIdentity);
          const duplicateIdentities = new Set(
            identities.filter((identity, index) => identity && identities.indexOf(identity) !== index),
          );
          const analysis = analyzeProblem(problem, duplicateIdentities);
          stats.ready += analysis.ready ? 1 : 0;
          stats.warnings += analysis.warnings.length;
          stats.visibleTests += analysis.visibleTests;
          stats.secretTests += analysis.secretTests;
          stats.duplicates += duplicateIdentities.has(getProblemIdentity(problem)) ? 1 : 0;
          return stats;
        },
        { ready: 0, warnings: 0, visibleTests: 0, secretTests: 0, duplicates: 0 },
      )
    : null;

  const duplicateIdentities = preview
    ? new Set(
        preview
          .map(getProblemIdentity)
          .filter((identity, index, identities) => identity && identities.indexOf(identity) !== index),
      )
    : new Set();

  const handleImport = async () => {
    if (!canManageContent) return;
    if (!preview || preview.length === 0) {
      setError("No problems to import.");
      return;
    }

    setShowImportConfirm(true);
  };

  const confirmImport = async () => {
    if (!canManageContent) return;
    setShowImportConfirm(false);
    setImporting(true);
    setError("");
    setResult(null);

    try {
      const response = await withAdminStepUp(
        (token) => api.post(
          "/api/admin/problems/bulk",
          { problems: preview },
          adminStepUpConfig(token),
        ),
        `Bulk import ${preview.length} problem(s).`,
      );

      const importData = response.data.data;
      try {
        sessionStorage.setItem(
          "admin.lastImportReport",
          JSON.stringify({
            ...importData,
            message: response.data.message,
            completedAt: new Date().toISOString(),
          }),
        );
      } catch (storageError) {
        // Non-critical: the Problems page still receives summary counts.
      }

      // Navigate to the problems page with counts in the URL so the page
      // can display a contextual import banner without any extra state.
      const params = new URLSearchParams({
        imported: importData.imported,
        skipped: importData.skipped,
        duplicates: importData.duplicates || 0,
      });
      navigate(`/admin/problems?${params.toString()}`);
    } catch (err) {
      // If the import itself failed at the API level, stay on this page
      // so the admin can see the error and try again.
      setResult(err.response?.data?.data || null);
      setError(getErrorMessage(err, "Import failed."));
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_JSON], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "problems_template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include problem import access." />
    );
  }

  return (
    <div className="admin-import">
      <div className="page-header">
        <h1>Bulk Import Problems</h1>
        <button className="admin-nav-btn" onClick={() => navigate("/admin/problems")}>
          Back to Problems
        </button>
      </div>

      <div className="import-instructions">
        <h3>Instructions</h3>
        <ol>
          <li>Prepare a JSON array of problems.</li>
          <li>
            Required fields: <strong>title</strong>, <strong>description</strong>,{" "}
            <strong>difficulty</strong>, and <strong>concept_name</strong>.
          </li>
          <li>
            Recommended fields: tags, hint, explanation, time estimate, XP,
            points, and both visible and secret tests.
          </li>
          <li>Upload the file, preview it, then import.</li>
        </ol>
        <button className="btn btn-secondary btn-sm" onClick={handleDownloadSample}>
          Download Sample Template
        </button>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <div className="upload-area">
        <input
          type="file"
          accept=".json"
          ref={fileInputRef}
          onChange={handleFileChange}
          style={{ display: "none" }}
        />
        <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
          Select JSON File
        </button>
        {file && (
          <span className="file-name">
            {file.name} ({(file.size / 1024).toFixed(1)} KB)
          </span>
        )}
      </div>

      {preview && (
        <div className="import-preview">
          <h3>Preview ({preview.length} problems)</h3>
          <div className="import-quality">
            <span>{previewStats.ready}/{preview.length} ready</span>
            <span>{previewStats.visibleTests} visible tests</span>
            <span>{previewStats.secretTests} secret tests</span>
            <span>{previewStats.warnings} warnings</span>
            <span>{previewStats.duplicates} file duplicates</span>
          </div>
          <div className="preview-list">
            {preview.map((p, i) => {
              const analysis = analyzeProblem(p, duplicateIdentities);
              return (
                <div
                  key={`${p.title || "problem"}-${i}`}
                  className={`preview-item ${
                    analysis.ready ? "preview-ready" : "preview-needs-work"
                  }`}
                >
                  <span className="preview-number">#{i + 1}</span>
                  <div className="preview-details">
                    <strong>{p.title || "Untitled"}</strong>
                    <span className="preview-meta">
                      {p.difficulty || "?"} - {p.concept_name || "No concept"} -{" "}
                      {p.problem_type || "competitive"} -{" "}
                      {Array.isArray(p.tags) ? p.tags.length : 0} tags -{" "}
                      {analysis.visibleTests} visible / {analysis.secretTests} secret tests
                    </span>
                    {analysis.warnings.length > 0 && (
                      <span className="preview-warnings">
                        {analysis.warnings.join(", ")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            className="btn btn-primary"
            onClick={handleImport}
            disabled={importing}
          >
            {importing ? "Importing..." : `Import ${preview.length} Problems`}
          </button>
        </div>
      )}

      <ConfirmModal
        open={showImportConfirm}
        title="Import Problems"
        message="This will add the uploaded problems and their test cases to the problem bank."
        details={[
          { label: "Problems", value: preview?.length || 0 },
          { label: "Ready", value: `${previewStats?.ready || 0}/${preview?.length || 0}` },
          { label: "Visible Tests", value: previewStats?.visibleTests || 0 },
          { label: "Secret Tests", value: previewStats?.secretTests || 0 },
          { label: "Warnings", value: previewStats?.warnings || 0 },
        ]}
        confirmLabel={`Import ${preview?.length || 0} Problems`}
        loading={importing}
        onConfirm={confirmImport}
        onCancel={() => setShowImportConfirm(false)}
      />

      {/* Only shown if import fails at the API level and we stay on this page */}
      {result && (
        <div className={`import-result ${result.errors.length === 0 ? "result-success" : "result-partial"}`}>
          <h3>Import Results</h3>
          <div className="result-stats">
            <span className="stat-imported">{result.imported} imported</span>
            <span className="stat-skipped">{result.skipped} skipped</span>
            {result.duplicates > 0 && (
              <span className="stat-duplicates">{result.duplicates} duplicate{result.duplicates === 1 ? "" : "s"}</span>
            )}
          </div>
          {result.errors.length > 0 && (
            <div className="result-errors">
              <h4>Errors:</h4>
              <ul>
                {result.errors.map((err, i) => (
                  <li key={`${err}-${i}`}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {result.warnings?.length > 0 && (
            <div className="result-warnings">
              <h4>Warnings:</h4>
              <ul>
                {result.warnings.map((warning, i) => (
                  <li key={`${warning}-${i}`}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          <button className="btn btn-secondary" onClick={() => navigate("/admin/problems")}>
            View Problems
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminImport;
