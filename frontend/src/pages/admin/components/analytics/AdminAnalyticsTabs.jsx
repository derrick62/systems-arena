import React from "react";
import {
  Activity,
  Award,
  BarChart3,
  BookOpenCheck,
  FileCode2,
  Users,
} from "lucide-react";

const tabs = [
  { id: "decision", label: "Decision", Icon: Activity },
  { id: "engagement", label: "Engagement", Icon: Users },
  { id: "problems", label: "Problems", Icon: FileCode2 },
  { id: "overview", label: "Overview", Icon: BarChart3 },
  { id: "practice", label: "Practice", Icon: BookOpenCheck },
  { id: "rewards", label: "Rewards", Icon: Award },
];

const AdminAnalyticsTabs = ({ activeTab, onChange }) => (
  <div className="analytics-tabs">
    {tabs.map(({ id, label, Icon }) => (
      <button
        key={id}
        className={`analytics-tab ${activeTab === id ? "active" : ""}`}
        onClick={() => onChange(id)}
      >
        <Icon size={15} />
        {label}
      </button>
    ))}
  </div>
);

export default AdminAnalyticsTabs;
