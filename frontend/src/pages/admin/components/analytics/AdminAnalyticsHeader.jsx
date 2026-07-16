import React from "react";
import { RefreshCw } from "lucide-react";

const AdminAnalyticsHeader = ({ lastUpdated, onRefresh }) => (
  <div className="analytics-header page-header">
    <div>
      <span className="admin-kicker">System Insight</span>
      <h1>Analytics</h1>
      <p>Track problem quality, player activity, and practice momentum.</p>
    </div>
    <div className="analytics-header-actions">
      <span className="admin-meta-text">
        {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Not refreshed yet"}
      </span>
      <button className="admin-refresh-btn" onClick={onRefresh}>
        <RefreshCw size={14} />
        Refresh
      </button>
    </div>
  </div>
);

export default AdminAnalyticsHeader;
