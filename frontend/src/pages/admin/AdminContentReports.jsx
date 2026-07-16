import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ExternalLink, Flag, Search, XCircle } from "lucide-react";
import api from "../../services/api";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import AdminPagination from "../../components/admin/AdminPagination";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import { getErrorMessage } from "../../utils/errorHandling";
import { hasAdminPermission } from "../../utils/adminPermissions";
import "./AdminContentReports.css";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "reviewing", label: "Reviewing" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "problem_statement", label: "Problem Statement" },
  { value: "test_case", label: "Test Case" },
  { value: "expected_output", label: "Expected Output" },
  { value: "hint", label: "Hint" },
  { value: "solution", label: "Solution" },
  { value: "other", label: "Other" },
];

const formatLabel = (value = "") =>
  String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString();
};

const AdminContentReports = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageContent = hasAdminPermission(user, "manage_content");
  const [reports, setReports] = useState([]);
  const [summary, setSummary] = useState({
    open: 0,
    reviewing: 0,
    resolved: 0,
    dismissed: 0,
    total: 0,
  });
  const [meta, setMeta] = useState({ limit: PAGE_SIZE, offset: 0, count: 0, hasMore: false });
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("open");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [notesById, setNotesById] = useState({});
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");

  const fetchReports = useCallback(async () => {
    if (!canManageContent) return;
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        status,
      });
      if (category !== "all") params.set("category", category);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());

      const response = await api.get(`/api/admin/content-reports?${params.toString()}`);
      const nextReports = response.data?.data || [];
      setReports(nextReports);
      setSummary(response.data?.summary || {});
      setMeta(response.data?.meta || { limit: PAGE_SIZE, offset: page * PAGE_SIZE, count: 0, hasMore: false });
      setNotesById((current) => {
        const next = { ...current };
        nextReports.forEach((report) => {
          if (next[report.reportId] === undefined) {
            next[report.reportId] = report.adminNotes || "";
          }
        });
        return next;
      });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load content reports."));
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [canManageContent, category, debouncedSearch, page, status]);

  useEffect(() => {
    setPage(0);
  }, [category, debouncedSearch, status]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const updateStatus = async (report, nextStatus) => {
    setUpdatingId(report.reportId);
    setError("");

    try {
      const response = await api.put(`/api/admin/content-reports/${report.reportId}/status`, {
        status: nextStatus,
        adminNotes: notesById[report.reportId] || "",
      });
      const updatedReport = response.data?.data;
      setReports((current) =>
        current.map((item) =>
          item.reportId === report.reportId ? updatedReport : item,
        ),
      );
      fetchReports();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update report."));
    } finally {
      setUpdatingId(null);
    }
  };

  const statusCount = (key) => Number(summary?.[key] || 0);

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include content report review access." />
    );
  }

  if (loading && !hasLoaded) {
    return (
      <div className="admin-content-reports admin-page-loading">
        <h1>Content Reports</h1>
        <LoadingSkeleton variant="page" rows={4} />
      </div>
    );
  }

  return (
    <div className="admin-content-reports">
      <div className="page-header content-reports-header">
        <div>
          <span className="admin-kicker">Content quality</span>
          <h1>Content Reports</h1>
          <p>Review learner-submitted problem, hint, solution, and test-case issues.</p>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <div className="content-report-summary">
        {["open", "reviewing", "resolved", "dismissed"].map((key) => (
          <button
            key={key}
            className={`content-report-summary-card ${status === key ? "active" : ""}`}
            type="button"
            onClick={() => setStatus(key)}
          >
            <span>{formatLabel(key)}</span>
            <strong>{statusCount(key)}</strong>
          </button>
        ))}
      </div>

      <div className="content-report-toolbar admin-filter-toolbar">
        <label className="admin-search-wrap content-report-search">
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search message, problem, concept, or learner"
          />
        </label>
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select value={category} onChange={(event) => setCategory(event.target.value)}>
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {reports.length === 0 ? (
        <div className="content-report-empty admin-empty-state">
          <Flag size={22} />
          <strong>No reports found</strong>
          <span>Reports submitted from Practice Arena will appear here. Try another status, category, or search term.</span>
        </div>
      ) : (
        <div className={`content-report-list product-list-shell ${loading ? "is-updating" : ""}`}>
          {reports.map((report) => (
            <article key={report.reportId} className={`content-report-card status-${report.status}`}>
              <div className="content-report-main">
                <div className="content-report-title-row">
                  <span className={`content-report-status status-${report.status}`}>
                    {formatLabel(report.status)}
                  </span>
                  <span className="content-report-category">{formatLabel(report.category)}</span>
                  <small>{formatDate(report.createdAt)}</small>
                </div>

                <h2>{report.problemTitle || `Problem #${report.problemId || "unknown"}`}</h2>
                <p>{report.message}</p>

                <div className="content-report-meta">
                  <span><b>Learner</b>{report.username || `User #${report.userId}`}</span>
                  <span><b>Concept</b>{report.conceptName || "Unknown"}</span>
                  <span><b>Context</b>{formatLabel(report.context)}</span>
                  {report.testCaseId && <span><b>Test case</b>#{report.testCaseId}</span>}
                </div>

                {report.testCaseId && (
                  <div className="content-report-test-case">
                    <span><b>Input</b>{report.testInput || "Empty"}</span>
                    <span><b>Expected</b>{report.testExpectedOutput || "Empty"}</span>
                  </div>
                )}
              </div>

              <aside className="content-report-actions">
                <textarea
                  value={notesById[report.reportId] || ""}
                  onChange={(event) =>
                    setNotesById((current) => ({
                      ...current,
                      [report.reportId]: event.target.value,
                    }))
                  }
                  rows={4}
                  maxLength={2000}
                  placeholder="Admin notes"
                />
                <div className="content-report-action-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => updateStatus(report, "reviewing")}
                    disabled={updatingId === report.reportId || report.status === "reviewing"}
                  >
                    Reviewing
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => updateStatus(report, "resolved")}
                    disabled={updatingId === report.reportId}
                  >
                    <CheckCircle2 size={15} />
                    Resolve
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => updateStatus(report, "dismissed")}
                    disabled={updatingId === report.reportId}
                  >
                    <XCircle size={15} />
                    Dismiss
                  </button>
                </div>
                {report.problemId && (
                  <button
                    type="button"
                    className="content-report-edit-link"
                    onClick={() => navigate(`/admin/problems/${report.problemId}/edit`)}
                  >
                    <ExternalLink size={14} />
                    Edit Problem
                  </button>
                )}
              </aside>
            </article>
          ))}
        </div>
      )}

      <AdminPagination
        label="Content reports"
        page={page}
        pageSize={PAGE_SIZE}
        count={reports.length}
        hasMore={Boolean(meta.hasMore)}
        loading={loading}
        onPrevious={() => setPage((current) => Math.max(0, current - 1))}
        onNext={() => setPage((current) => current + 1)}
      />
    </div>
  );
};

export default AdminContentReports;
