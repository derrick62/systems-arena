import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./AdminPagination.css";

const AdminPagination = ({
  label = "Results",
  page,
  pageSize,
  count,
  hasMore,
  loading = false,
  onPrevious,
  onNext,
}) => {
  const start = count > 0 ? page * pageSize + 1 : 0;
  const end = page * pageSize + count;
  const rangeLabel = count > 0 ? `${start}-${end}` : "0";

  return (
    <nav className="admin-pagination" aria-label={`${label} pagination`}>
      <div className="admin-pagination-copy">
        <span>{label}</span>
        <strong>{rangeLabel}</strong>
        <small>{loading ? "Updating" : hasMore ? "More results available" : "End of results"}</small>
      </div>

      <div className="admin-pagination-controls">
        <button
          type="button"
          className="admin-page-btn"
          onClick={onPrevious}
          disabled={loading || page === 0}
          aria-label="Previous page"
          title="Previous page"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <span className="admin-page-index">Page {page + 1}</span>
        <button
          type="button"
          className="admin-page-btn admin-page-btn-primary"
          onClick={onNext}
          disabled={loading || !hasMore}
          aria-label="Next page"
          title="Next page"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};

export default AdminPagination;
