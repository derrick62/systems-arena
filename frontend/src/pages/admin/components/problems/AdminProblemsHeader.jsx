import React from "react";
import { ArchiveRestore, Plus, Upload } from "lucide-react";

const AdminProblemsHeader = ({ onArchived, onImport, onNewProblem }) => (
  <div className="page-header problems-command-header">
    <div>
      <span className="admin-kicker">Content operations</span>
      <h1>Problems</h1>
      <p>Curate practice, assessment, and arena-ready problem coverage.</p>
    </div>
    <div className="problem-header-actions">
      <button className="btn btn-secondary" onClick={onArchived}>
        <ArchiveRestore size={15} />
        Archived
      </button>
      <button className="btn btn-secondary" onClick={onImport}>
        <Upload size={15} />
        Import
      </button>
      <button className="btn btn-primary" onClick={onNewProblem}>
        <Plus size={15} />
        Add Problem
      </button>
    </div>
  </div>
);

export default AdminProblemsHeader;
