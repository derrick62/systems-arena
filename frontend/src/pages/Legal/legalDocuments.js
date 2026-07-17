export const LEGAL_VERSION = "2026-07-17";

const document = (title, summary, sections, internal = false) => ({
  title, summary, effectiveDate: "July 17, 2026", status: "Pre-production template for qualified legal review.", sections, internal,
});

export const legalDocuments = {
  privacy: document("Privacy Policy", "How Systems Arena handles account, investigation, assessment, and security data.", [
    { heading: "Information We Collect", body: ["We collect account identifiers, authentication and security events, incident sessions, notes, hypotheses, collected evidence, controlled actions, recovery results, resolution reports, competency results, and administrative audit records."] },
    { heading: "How We Use Information", body: ["We use data to operate and secure accounts, run incident simulations, evaluate investigations, show progress, support users, prevent abuse, and improve scenarios."] },
    { heading: "Sharing, Retention, And Rights", body: ["Authorized infrastructure and email providers may process limited data to operate the service. We do not sell personal information. Users may request access, export, correction, or deletion where applicable. Security and audit records may be retained when legally or operationally necessary."] },
  ]),
  terms: document("Terms of Use", "Rules governing accounts, incident training, evaluations, and service access.", [
    { heading: "Accounts And Conduct", body: ["Users must protect credentials, provide accurate information, and use the platform only for authorized training. Harassment, impersonation, cheating, service disruption, and attempts to bypass access controls are prohibited."] },
    { heading: "Training Results", body: ["Scores, competency results, and recommendations are educational signals and may be corrected when affected by defects, abuse, or administrative review."] },
    { heading: "Availability And Liability", body: ["The service may be unavailable during maintenance or incidents. Systems Arena provides training simulations and does not guarantee professional certification or employment outcomes."] },
  ]),
  "acceptable-use": document("Acceptable Use Policy", "Safety rules for platform access and controlled engineering actions.", [
    { heading: "Prohibited Activity", body: ["Do not attempt to escape scenario boundaries, access unauthorized systems, exfiltrate data, overload services, probe infrastructure, reveal protected scenario answers, automate abusive traffic, or submit secrets in notes or reports."] },
    { heading: "Enforcement", body: ["Systems Arena may throttle, suspend, investigate, or delete accounts that create security, legal, assessment-integrity, or operational risk."] },
  ]),
  "ip-policy": document("Intellectual Property Policy", "Ownership rules for scenarios, investigation content, feedback, and platform materials.", [
    { heading: "Platform Materials", body: ["Systems Arena or its licensors own the software, interface, scenario definitions, evidence, recovery rubrics, evaluation logic, documentation, and brand assets."] },
    { heading: "Learner Content", body: ["Learners retain rights in original notes and reports while granting the platform permission to store, evaluate, display, and use de-identified results to improve training."] },
  ]),
  "data-retention": document("Data Retention Policy", "Retention and deletion principles for account, investigation, security, and audit records.", [
    { heading: "Retention", body: ["Account and learning history is normally retained while an account is active. Authentication artifacts expire or are revoked. Operational logs, security events, backups, and audit records follow defined schedules based on security and legal needs."] },
    { heading: "Deletion", body: ["Approved deletion requests remove or anonymize direct identifiers, subject to fraud prevention, security investigation, dispute, legal, and backup-expiry exceptions."] },
  ]),
  "data-inventory": document("Internal Data Inventory", "Internal inventory of Systems Arena data domains.", [
    { heading: "Domains", body: ["Identity and authentication; incident runtime; evidence and notebook content; audited workspace actions; recovery checks; resolution evaluations; competency progress; notifications; legal acceptance; and administrative audit events."] },
    { heading: "Handling", body: ["Never log passwords, access tokens, refresh tokens, reset tokens, database credentials, or unnecessary sensitive evidence. Apply least privilege and retention limits."] },
  ], true),
};

export const publicLegalDocumentSlugs = Object.keys(legalDocuments).filter((slug) => !legalDocuments[slug].internal);
export const publicLegalDocuments = publicLegalDocumentSlugs.map((slug) => ({ slug, to: `/legal/${slug}`, ...legalDocuments[slug] }));
export const requiredLegalLinks = [
  { label: "Privacy Policy", to: "/legal/privacy" }, { label: "Terms of Use", to: "/legal/terms" },
  { label: "Acceptable Use", to: "/legal/acceptable-use" }, { label: "IP Policy", to: "/legal/ip-policy" },
  { label: "Data Retention", to: "/legal/data-retention" },
];
