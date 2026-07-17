import React, { useMemo, useState } from "react";
import { Activity, BookOpenCheck, FileCheck2, Search, ShieldCheck, Wrench } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "../../components/Header/Header";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import "./SystemsOrientation.css";

const stages = [
  [Search, "Investigate", "Use logs, health, metrics, events, and correlations to form evidence-backed hypotheses."],
  [Wrench, "Mitigate safely", "Inspect configuration and use only the bounded commands, queries, restarts, and rollbacks exposed by the scenario."],
  [Activity, "Verify recovery", "Prove that dependencies reconnect, queues drain, work completes once, and recovery remains stable."],
  [FileCheck2, "Explain and learn", "Submit a root-cause report, receive feedback, and build a durable competency history."],
];

const SystemsOrientation = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const complete = Boolean(user?.onboarding_complete && user?.terms_accepted);
  const returnPath = useMemo(() => location.state?.from || (user?.is_admin ? "/admin" : "/dashboard"), [location.state, user]);

  const continueToProduct = async () => {
    if (complete) return navigate(returnPath);
    setSaving(true); setError("");
    try {
      const response = await api.patch("/api/auth/onboarding", { onboardingCompleted: true, termsAccepted: true });
      if (response.data?.user) updateUser(response.data.user);
      navigate(user?.is_admin ? "/admin" : "/dashboard", { replace: true });
    } catch (_error) {
      setError("We could not save your acknowledgement. Please try again.");
    } finally { setSaving(false); }
  };

  return <div className="game-rules-page product-page-shell">
    <Header title="Systems Arena Orientation" />
    <main className="game-rules-shell product-container product-stack">
      <section className="game-rules-hero learner-mission-panel">
        <div><span className="game-rules-kicker product-kicker">{complete ? "Reference" : "Start here"}</span><h1>Train on incidents, not toy exercises</h1><p>Systems Arena is a controlled environment for investigating failures, operating services safely, verifying recovery, and explaining engineering decisions.</p></div>
        <div className="game-rules-hero-panel"><span>Core workflow</span><strong>Observe → recover</strong><small>Evidence first · bounded actions · audited outcomes</small></div>
      </section>
      <section className="game-rules-highlight-grid product-compact-grid is-four" aria-label="Incident workflow">
        {stages.map(([Icon,title,text]) => <article key={title} className="game-rules-highlight"><Icon size={22} aria-hidden="true"/><strong>{title}</strong><p>{text}</p></article>)}
      </section>
      <section className="game-rules-section game-rules-split product-panel">
        <div><span className="game-rules-kicker">Safety boundary</span><h2>Production habits without production risk</h2><p>Every mutation is allowlisted and audited. Arbitrary shell commands, unrestricted SQL, secret access, and host-level process control are not available.</p></div>
        <div className="game-rules-list"><div><ShieldCheck size={18}/>Stay inside the incident boundary.</div><div><BookOpenCheck size={18}/>Record hypotheses and attach evidence before concluding.</div><div><FileCheck2 size={18}/>Recovery is complete only after verification passes.</div></div>
      </section>
      <section className="game-rules-footer learner-callout"><div><ShieldCheck size={24}/><div><strong>{complete ? "Return to Systems Arena" : "Acknowledge the operating boundary"}</strong><p>Your actions and investigation evidence become part of the evaluation timeline.</p></div></div>{error && <p className="game-rules-error">{error}</p>}<div className="game-rules-actions"><button className="btn btn-primary" disabled={saving} onClick={continueToProduct}>{saving ? "Saving..." : complete ? "Continue" : "I understand — begin"}</button></div></section>
    </main>
  </div>;
};

export default SystemsOrientation;
