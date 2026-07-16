import React from "react";
import { CheckCircle, XCircle } from "lucide-react";
import { buildImportBannerMessage } from "../../utils/adminProblemsUtils";

const AdminProblemsImportNotices = ({
  importBanner,
  importReport,
  onDismissBanner,
  onDismissReport,
}) => (
  <>
    {importBanner && (
      <div className="import-success-banner">
        <CheckCircle size={16} />
        <span>{buildImportBannerMessage(importBanner)}</span>
        <button
          className="import-banner-dismiss"
          onClick={onDismissBanner}
          aria-label="Dismiss import notification"
        >
          <XCircle size={15} />
        </button>
      </div>
    )}

    {importReport && (
      <details className="import-report-panel" open>
        <summary>
          <span>Import Report</span>
          <strong>{buildImportBannerMessage(importReport)}</strong>
        </summary>
        <div className="import-report-grid">
          <span><b>{importReport.total || 0}</b>Total</span>
          <span><b>{importReport.imported || 0}</b>Imported</span>
          <span><b>{importReport.skipped || 0}</b>Skipped</span>
          <span><b>{importReport.duplicates || 0}</b>Duplicates</span>
          <span><b>{importReport.warnings?.length || 0}</b>Warnings</span>
          <span><b>{importReport.errors?.length || 0}</b>Errors</span>
        </div>
        {(importReport.errors?.length > 0 || importReport.warnings?.length > 0) && (
          <div className="import-report-details">
            {importReport.errors?.length > 0 && (
              <div>
                <strong>Errors</strong>
                <ul>
                  {importReport.errors.slice(0, 8).map((item, index) => (
                    <li key={`import-error-${index}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {importReport.warnings?.length > 0 && (
              <div>
                <strong>Warnings</strong>
                <ul>
                  {importReport.warnings.slice(0, 8).map((item, index) => (
                    <li key={`import-warning-${index}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        <button
          className="btn btn-secondary btn-sm"
          type="button"
          onClick={onDismissReport}
        >
          Dismiss Report
        </button>
      </details>
    )}
  </>
);

export default AdminProblemsImportNotices;
