import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../services/api";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import "./AdminUserDetail.css";

const date = (value) => value ? new Date(value).toLocaleString() : "—";

export default function AdminUserDetail() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/api/admin/users/${id}`)
      .then((response) => setUser(response.data.data))
      .catch(() => setError("Failed to load the learner record."));
  }, [id]);

  if (error) return <ErrorMessage message={error} />;
  if (!user) return <LoadingSkeleton />;

  return <div className="admin-user-detail">
    <Link to="/admin/users">← Back to users</Link>
    <header>
      <span className="admin-kicker">Learner record</span>
      <h1>{user.username}</h1>
      <p>{user.email} · {user.disabled_at ? "Disabled" : "Active"} · joined {date(user.created_at)}</p>
    </header>

    <section>
      <h2>Incident history</h2>
      {user.incidentHistory?.length ? user.incidentHistory.map((incident) => <article key={incident.public_id}>
        <strong>{incident.title}</strong>
        <span>Version {incident.version_number} · {incident.status} · score {incident.overall_score ?? "pending"}</span>
        <small>Started {date(incident.created_at)} · completed {date(incident.completed_at)}</small>
      </article>) : <p>No incident attempts recorded.</p>}
    </section>

    <section>
      <h2>Competency evidence</h2>
      {user.competencies?.length ? user.competencies.map((item) => <article key={item.competency_key}>
        <strong>{item.name}</strong>
        <span>Average {item.average_score} · {item.evidence_count} evaluated incident(s)</span>
        <small>Latest evidence {date(item.last_evidence_at)}</small>
      </article>) : <p>No competency evidence recorded.</p>}
    </section>

    <section>
      <h2>Recent activity</h2>
      {user.activity?.recentEvents?.length ? user.activity.recentEvents.map((event, index) => <article key={`${event.event_type}-${event.created_at}-${index}`}>
        <strong>{event.event_type}</strong><span>{event.context || event.entity_type || "Platform activity"}</span><small>{date(event.created_at)}</small>
      </article>) : <p>No recent activity.</p>}
    </section>
  </div>;
}
