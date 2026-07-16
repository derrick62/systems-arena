import React from "react";

const AdminAccessDenied = ({
  title = "Access unavailable",
  message = "Your admin role does not include this permission.",
}) => (
  <div className="admin-empty-state">
    <strong>{title}</strong>
    <span>{message}</span>
  </div>
);

export default AdminAccessDenied;
