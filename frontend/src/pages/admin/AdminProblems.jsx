/**
 * AdminProblems.jsx - Problem Management Page
 * -------------------------------------------
 * List all problems with content quality filters and workflow actions.
 */

import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import AdminPagination from "../../components/admin/AdminPagination";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import AdminProblemsBulkBar from "./components/problems/AdminProblemsBulkBar";
import AdminProblemsFilters from "./components/problems/AdminProblemsFilters";
import AdminProblemsHeader from "./components/problems/AdminProblemsHeader";
import AdminProblemsImportNotices from "./components/problems/AdminProblemsImportNotices";
import AdminProblemsTable from "./components/problems/AdminProblemsTable";
import { useAdminProblemsData } from "./hooks/useAdminProblemsData";
import {
  ADMIN_PROBLEMS_PAGE_SIZE,
  getActiveFilterCount,
  getImportBannerFromParams,
  getInitialImportReport,
  getReviewFilters,
  removeImportParams,
} from "./utils/adminProblemsUtils";
import "./AdminProblems.css";

const AdminProblems = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageContent = hasAdminPermission(user, "manage_content");
  const canDeleteContent = hasAdminPermission(user, "delete_content");
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bulkArchiveOpen, setBulkArchiveOpen] = useState(false);
  const [importReport, setImportReport] = useState(getInitialImportReport);
  const [importBanner, setImportBanner] = useState(() =>
    getImportBannerFromParams(searchParams),
  );
  const {
    concepts,
    error,
    fetchData,
    filterConcept,
    filterDifficulty,
    filterHealth,
    filterType,
    hasLoaded,
    loading,
    meta,
    page,
    problems,
    searchTerm,
    selectedProblemIds,
    setError,
    setFilterConcept,
    setFilterDifficulty,
    setFilterHealth,
    setFilterType,
    setPage,
    setSearchTerm,
    setSelectedProblemIds,
    clearFilters,
  } = useAdminProblemsData({
    canManageContent,
    initialConcept: searchParams.get("concept") || "all",
    initialHealth: searchParams.get("health") || "all",
  });

  useEffect(() => {
    if (searchParams.has("imported") || searchParams.has("skipped") || searchParams.has("duplicates")) {
      setSearchParams(removeImportParams(searchParams), { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filteredProblems = problems;
  const allVisibleSelected =
    filteredProblems.length > 0 &&
    filteredProblems.every((problem) => selectedProblemIds.includes(problem.problem_id));
  const activeFilterCount = getActiveFilterCount({
    filterConcept,
    filterDifficulty,
    filterHealth,
    filterType,
    searchTerm,
  });
  const reviewFilters = getReviewFilters(problems);

  const handleDelete = (id, title) => {
    if (!canDeleteContent) return;
    setDeleteTarget({ id, title });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      await withAdminStepUp(
        (token) => api.delete(
          `/api/admin/problems/${deleteTarget.id}`,
          adminStepUpConfig(token),
        ),
        `Archive problem "${deleteTarget.title}".`,
      );
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to archive problem."));
    }
  };

  const toggleSelected = (problemId) => {
    if (!canDeleteContent) return;

    setSelectedProblemIds((current) =>
      current.includes(problemId)
        ? current.filter((id) => id !== problemId)
        : [...current, problemId],
    );
  };

  const toggleAllVisible = () => {
    if (!canDeleteContent) return;

    if (allVisibleSelected) {
      const visibleIds = new Set(filteredProblems.map((problem) => problem.problem_id));
      setSelectedProblemIds((current) => current.filter((id) => !visibleIds.has(id)));
      return;
    }

    setSelectedProblemIds((current) => [
      ...new Set([...current, ...filteredProblems.map((problem) => problem.problem_id)]),
    ]);
  };

  const confirmBulkArchive = async () => {
    try {
      await withAdminStepUp(
        (token) => api.put(
          "/api/admin/problems/bulk/archive",
          { problemIds: selectedProblemIds },
          adminStepUpConfig(token),
        ),
        `Archive ${selectedProblemIds.length} selected problem(s).`,
      );
      setBulkArchiveOpen(false);
      setSelectedProblemIds([]);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to archive selected problems."));
    }
  };

  if (!canManageContent) {
    return (
      <AdminAccessDenied message="Your role does not include curriculum content access." />
    );
  }

  if (loading && !hasLoaded) {
    return (
      <div className="admin-problems">
        <h1>Problems</h1>
        {[1, 2, 3, 4].map((i) => (
          <LoadingSkeleton key={i} variant="card" lines={3} />
        ))}
      </div>
    );
  }

  return (
    <div className="admin-problems">
      <AdminProblemsHeader
        onArchived={() => navigate("/admin/problems/archived")}
        onImport={() => navigate("/admin/import")}
        onNewProblem={() => navigate("/admin/problems/new")}
      />

      <AdminProblemsImportNotices
        importBanner={importBanner}
        importReport={importReport}
        onDismissBanner={() => setImportBanner(null)}
        onDismissReport={() => setImportReport(null)}
      />

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <AdminProblemsFilters
        activeFilterCount={activeFilterCount}
        concepts={concepts}
        filterConcept={filterConcept}
        filterDifficulty={filterDifficulty}
        filterHealth={filterHealth}
        filterType={filterType}
        reviewFilters={reviewFilters}
        searchTerm={searchTerm}
        onClearFilters={clearFilters}
        onFilterConcept={setFilterConcept}
        onFilterDifficulty={setFilterDifficulty}
        onFilterHealth={setFilterHealth}
        onFilterType={setFilterType}
        onSearch={setSearchTerm}
      />

      <AdminProblemsBulkBar
        count={selectedProblemIds.length}
        onArchive={() => setBulkArchiveOpen(true)}
        onClear={() => setSelectedProblemIds([])}
      />

      <AdminProblemsTable
        allVisibleSelected={allVisibleSelected}
        canDeleteContent={canDeleteContent}
        loading={loading}
        problems={filteredProblems}
        selectedProblemIds={selectedProblemIds}
        onArchive={handleDelete}
        onEdit={(problemId) => navigate(`/admin/problems/${problemId}/edit`)}
        onToggleAllVisible={toggleAllVisible}
        onToggleSelected={toggleSelected}
      />

      <AdminPagination
        label={activeFilterCount > 0 ? `${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}` : "Problems"}
        page={page}
        pageSize={ADMIN_PROBLEMS_PAGE_SIZE}
        count={filteredProblems.length}
        hasMore={Boolean(meta.hasMore)}
        loading={loading}
        onPrevious={() => setPage((current) => Math.max(0, current - 1))}
        onNext={() => setPage((current) => current + 1)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Problem"
        message={
          deleteTarget
            ? `Archive "${deleteTarget.title}"? It will be hidden from practice and arena selection, but retained for history and audits.`
            : ""
        }
        confirmLabel="Archive Problem"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmModal
        open={bulkArchiveOpen}
        title="Archive Selected Problems"
        message={`Archive ${selectedProblemIds.length} selected problem${selectedProblemIds.length === 1 ? "" : "s"}? They will be hidden from learner and arena flows but retained for history.`}
        confirmLabel="Archive Selected"
        variant="danger"
        onConfirm={confirmBulkArchive}
        onCancel={() => setBulkArchiveOpen(false)}
      />
    </div>
  );
};

export default AdminProblems;
