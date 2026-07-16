import React from "react";
import { Edit3, Trash2 } from "lucide-react";
import {
  getProblemHealthFlags,
  getProblemRowPresentation,
} from "../../utils/adminProblemsUtils";

const AdminProblemsTable = ({
  allVisibleSelected,
  canDeleteContent,
  loading,
  problems,
  selectedProblemIds,
  onArchive,
  onEdit,
  onToggleAllVisible,
  onToggleSelected,
}) => {
  if (problems.length === 0) {
    return <p className="empty-text">No problems found.</p>;
  }

  return (
    <div className={`problems-table-wrapper ${loading ? "is-updating" : ""}`}>
      <table className={`problems-table ${canDeleteContent ? "has-selection-column" : "no-selection-column"}`}>
        <colgroup>
          {canDeleteContent && <col className="selection-col" />}
          <col className="title-col" />
          <col className="concept-col" />
          <col className="type-col" />
          <col className="difficulty-col" />
          <col className="tags-col" />
          <col className="tests-col" />
          <col className="status-col" />
          <col className="actions-col" />
        </colgroup>
        <thead>
          <tr>
            {canDeleteContent && (
              <th className="selection-column" aria-label="Select problems">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={onToggleAllVisible}
                  aria-label="Select all visible problems"
                />
              </th>
            )}
            <th className="title-column">Title</th>
            <th className="concept-column">Concept</th>
            <th className="type-column">Type</th>
            <th className="difficulty-column">Difficulty</th>
            <th className="tags-column">Tags</th>
            <th className="tests-column">Tests</th>
            <th className="status-column">Status</th>
            <th className="actions-column">Actions</th>
          </tr>
        </thead>
        <tbody>
          {problems.map((problem) => {
            const healthFlags = getProblemHealthFlags(problem);
            const {
              conceptName,
              difficulty,
              problemTitle,
              problemType,
              tags,
            } = getProblemRowPresentation(problem);

            return (
              <tr key={problem.problem_id}>
                {canDeleteContent && (
                  <td className="selection-cell" data-label="Select">
                    <input
                      type="checkbox"
                      checked={selectedProblemIds.includes(problem.problem_id)}
                      onChange={() => onToggleSelected(problem.problem_id)}
                      aria-label={`Select ${problemTitle}`}
                    />
                  </td>
                )}
                <td className="prob-title" data-label="Title">
                  <button
                    className="problem-title-button"
                    title={problemTitle}
                    aria-label={`Edit ${problemTitle}`}
                    onClick={() => onEdit(problem.problem_id)}
                  >
                    {problemTitle}
                  </button>
                </td>
                <td className="concept-cell" data-label="Concept">
                  <span className="concept-tag" title={conceptName}>{conceptName}</span>
                </td>
                <td className="type-cell" data-label="Type">
                  <span
                    className={`type-tag ${
                      problem.problem_type === "practice"
                        ? "type-practice"
                        : "type-competitive"
                    }`}
                  >
                    {problemType}
                  </span>
                </td>
                <td className="difficulty-cell" data-label="Difficulty">
                  <span className={`difficulty-tag difficulty-${difficulty.toLowerCase()}`}>
                    {difficulty}
                  </span>
                </td>
                <td className="tags-cell" data-label="Tags">
                  <div className="tags-cell-content">
                    {tags.map((tag) => (
                      <span key={tag} className="skill-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="tc-count" data-label="Tests">
                  <div className="tc-count-content">
                    <span>{problem.visible_test_count || 0} visible</span>
                    <span>{problem.secret_test_count || 0} secret</span>
                  </div>
                </td>
                <td className="health-cell" data-label="Status">
                  <div className="health-cell-content">
                    {healthFlags.length === 0 ? (
                      <span
                        className="health-ok health-ok-icon"
                        title="Ready"
                        aria-label="Ready"
                      >
                        ✓
                      </span>
                    ) : (
                      healthFlags.map(([, label]) => (
                        <span key={label} className="health-flag">
                          {label}
                        </span>
                      ))
                    )}
                  </div>
                </td>
                <td className="action-btns" data-label="Actions">
                  <div className="action-btns-content">
                    <button
                      className="admin-action-btn admin-action-btn-edit"
                      aria-label={`Edit ${problemTitle}`}
                      onClick={() => onEdit(problem.problem_id)}
                    >
                      <Edit3 size={14} />
                      Edit
                    </button>
                    {canDeleteContent && (
                      <button
                        className="admin-action-btn admin-action-btn-danger"
                        aria-label={`Archive ${problemTitle}`}
                        onClick={() => onArchive(problem.problem_id, problemTitle)}
                      >
                        <Trash2 size={14} />
                        Archive
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default AdminProblemsTable;
