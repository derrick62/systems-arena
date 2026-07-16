import React from "react";
import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import "./SystemsShell.css";

const ActivityHistory = () => (
  <div className="systems-page">
    <Header title="Activity" />
    <main className="systems-container">
      <p className="systems-eyebrow">Investigation history</p>
      <h1 className="systems-heading">Review how you reasoned.</h1>
      <p className="systems-lead">
        Completed incident timelines, hypotheses, recovery checks, root-cause reports,
        and evaluation feedback will live here.
      </p>
      <section className="systems-card systems-empty" style={{ marginTop: 32 }}>
        <ClipboardList size={34} />
        <h2>No incident activity yet</h2>
        <p>
          The current scenario is a product-shell preview, so it does not create a
          durable evaluated session.
        </p>
        <Link
          className="systems-button systems-button-primary"
          to="/scenarios"
          style={{ marginTop: 22 }}
        >
          Browse scenarios
        </Link>
      </section>
    </main>
  </div>
);

export default ActivityHistory;

