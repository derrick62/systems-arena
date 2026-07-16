import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { getErrorMessage } from "../../utils/errorHandling";
import { LEGAL_VERSION, publicLegalDocuments } from "./legalDocuments";
import "./LegalDocument.css";

const highlights = [
  "Submitted code may be stored, compiled, run, graded, and reviewed for support or abuse prevention.",
  "Malicious code, runner abuse, cheating, and scraping hidden tests are prohibited.",
  "Users keep ownership of submitted code while granting a limited license needed to operate the platform.",
  "Account, progress, match, security, and audit records are retained for learning, integrity, and operations.",
];

const LegalIndex = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [accepting, setAccepting] = useState(false);
  const [message, setMessage] = useState("");
  const acceptanceRequired = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get("acceptanceRequired") === "true" ||
      Boolean(sessionStorage.getItem("legalAcceptanceRequired"))
    );
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/api/legal/documents/current")
      .then((response) => {
        if (active) setDocuments(response.data?.documents || []);
      })
      .catch(() => {
        // The bundled policy copy remains available if metadata cannot load.
      });
    return () => {
      active = false;
    };
  }, []);

  const acceptCurrentPolicies = async () => {
    setAccepting(true);
    setMessage("");
    try {
      await api.post("/api/auth/legal/accept");
      sessionStorage.removeItem("legalAcceptanceRequired");
      const returnPath = sessionStorage.getItem("legalAcceptanceReturnPath") || "/dashboard";
      sessionStorage.removeItem("legalAcceptanceReturnPath");
      window.location.href = returnPath;
    } catch (error) {
      setMessage(
        getErrorMessage(error, "We could not record your acceptance. Please try again."),
      );
      setAccepting(false);
    }
  };

  return (
    <main className="legal-page">
      <section className="legal-shell">
        <header className="legal-header legal-index-header">
          <p className="legal-kicker">LiveCode Arena Legal</p>
          <h1>Terms & Privacy</h1>
          <p>
            Effective and last updated July 5, 2026 · Version {LEGAL_VERSION}
            {documents.length > 0 ? ` · ${documents.length} active documents` : ""}
          </p>
          <span>Clear rules for accounts, code execution, data handling, fair play, and platform content.</span>
        </header>

        {acceptanceRequired && (
          <section className="legal-acceptance-panel" role="alert">
            <div>
              <strong>Updated policies require your acceptance</strong>
              <p>Review the current documents below, then accept them to continue using protected features.</p>
              {message && <p className="legal-acceptance-error">{message}</p>}
            </div>
            {user ? (
              <button type="button" onClick={acceptCurrentPolicies} disabled={accepting}>
                {accepting ? "Recording acceptance…" : "Accept current policies"}
              </button>
            ) : (
              <Link to="/login">Sign in to accept</Link>
            )}
          </section>
        )}

        <section className="legal-summary-panel" aria-label="Policy summary">
          {highlights.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </section>

        <section className="legal-card-grid" aria-label="Legal documents">
          {publicLegalDocuments.map((document) => (
            <Link key={document.slug} to={document.to} className="legal-card">
              <span>{document.effectiveDate}</span>
              <strong>{document.title}</strong>
              <p>{document.summary}</p>
            </Link>
          ))}
        </section>

        {documents.length > 0 && (
          <section className="legal-version-list" aria-label="Authoritative policy versions">
            <strong>Current versions recorded by the service</strong>
            {documents.map((document) => (
              <p key={document.documentKey}>
                {document.title}: version {document.version}
              </p>
            ))}
          </section>
        )}
        <footer className="legal-footer">
          <strong>Questions or rights requests?</strong>
          <p>Use the account support channel for privacy requests, deletion, corrections, policy questions, or enforcement appeals.</p>
          <p className="legal-review-note">These operational drafts require review by qualified counsel for every jurisdiction in which LiveCode Arena is offered.</p>
        </footer>
      </section>
    </main>
  );
};

export default LegalIndex;
