import { Flag } from "lucide-react";

const PracticeReportBox = ({
  category,
  message,
  notice,
  onCategoryChange,
  onClose,
  onMessageChange,
  onSubmit,
  onToggle,
  open,
  submitting,
}) => (
  <div className="pa-report-box">
    <button type="button" className="pa-report-toggle" onClick={onToggle}>
      <Flag size={14} />
      Report issue
    </button>
    {notice && (
      <p className="pa-report-notice" role="status">
        {notice}
      </p>
    )}
    {open && (
      <form className="pa-report-form" onSubmit={onSubmit}>
        <select
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
          aria-label="Report category"
        >
          <option value="problem_statement">Problem statement</option>
          <option value="test_case">Test case</option>
          <option value="expected_output">Expected output</option>
          <option value="hint">Hint</option>
          <option value="solution">Solution explanation</option>
          <option value="other">Other</option>
        </select>
        <textarea
          value={message}
          onChange={(event) => onMessageChange(event.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="What looks wrong or confusing?"
        />
        <div className="pa-report-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={submitting}
          >
            {submitting ? "Sending..." : "Send Report"}
          </button>
        </div>
      </form>
    )}
  </div>
);

export default PracticeReportBox;
