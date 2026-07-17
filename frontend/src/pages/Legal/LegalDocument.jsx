import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  legalDocuments,
  LEGAL_VERSION,
  publicLegalDocuments,
} from "./legalDocuments";
import "./LegalDocument.css";

const LegalDocument = () => {
  const { slug } = useParams();
  const policy = legalDocuments[slug];
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    if (!policy || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: "-15% 0px -70%", threshold: 0 });
    policy.sections.forEach((section) => {
      const id = section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const node = window.document.getElementById(id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [policy, slug]);

  if (!policy || policy.internal) {
    return <Navigate to="/legal" replace />;
  }

  return (
    <main className="legal-page" id="top">
      <article className="legal-shell">
        <nav className="legal-nav" aria-label="Legal documents navigation">
          <Link to="/legal">Legal Home</Link>
          {publicLegalDocuments.map((item) => (
            <Link
              key={item.slug}
              to={item.to}
              aria-current={item.slug === slug ? "page" : undefined}
            >
              {item.title}
            </Link>
          ))}
        </nav>

        <header className="legal-header">
          <p className="legal-kicker">Systems Arena Legal</p>
          <h1>{policy.title}</h1>
          <p>
            Effective {policy.effectiveDate} · Version {LEGAL_VERSION}
          </p>
          <span>{policy.summary}</span>
          <div className="legal-status-row"><span>Last updated {policy.effectiveDate}</span><span>{policy.status}</span></div>
        </header>

        <div className="legal-layout">
          <aside className="legal-toc" aria-label={`${policy.title} sections`}>
            <strong>In This Document</strong>
            {policy.sections.map((section) => (
              <a key={section.heading} href={`#${section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                aria-current={activeSection === section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-") ? "location" : undefined}>
                {section.heading}
              </a>
            ))}
          </aside>

          <div className="legal-content">
          {policy.sections.map((section) => (
            <section
              key={section.heading}
              id={section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
            >
              <h2>{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
          </div>
        </div>
        <footer className="legal-footer">
          <strong>Questions, rights requests, or enforcement appeals</strong>
          <p>Contact Systems Arena through the account support channel. Include the username and request type, but never send a password, access token, or sensitive incident evidence.</p>
          <a href="#top">Back to top</a>
        </footer>
      </article>
    </main>
  );
};

export default LegalDocument;
