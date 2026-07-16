import React from "react";
import { Archive } from "lucide-react";

const AdminProblemsBulkBar = ({ count, onArchive, onClear }) => {
  if (count <= 0) return null;

  return (
    <div className="import-success-banner">
      <Archive size={16} />
      <span>{count} problem{count === 1 ? "" : "s"} selected</span>
      <button className="btn btn-secondary btn-sm" onClick={onClear}>
        Clear
      </button>
      <button className="btn btn-danger btn-sm" onClick={onArchive}>
        Archive Selected
      </button>
    </div>
  );
};

export default AdminProblemsBulkBar;
