export const LEGAL_VERSION = "2026-07-05";

export const legalDocuments = {
  privacy: {
    title: "Privacy Policy",
    summary: "How LiveCode Arena collects, uses, protects, retains, and deletes account, learning, competition, code, and security data.",
    effectiveDate: "July 5, 2026",
    status: "Pre-production template for legal review.",
    sections: [
      {
        heading: "Information We Collect",
        body: [
          "Account information: username, email address, password hash, email-verification state, account status, and security settings.",
          "Learning and competition data: practice progress, submissions, submitted source code, visible and secret test results, match history, rewards, XP, streaks, leaderboard-related statistics, and recovery state for active matches.",
          "Technical and security data: IP address, user agent, request IDs, login attempts, refresh-token metadata, session activity, rate-limit events, runner errors, and audit events.",
          "Admin and support data: admin actions, account disable/enable events, content changes, user-support notes, account deletion requests, and related audit metadata.",
        ],
      },
      {
        heading: "How We Use Information",
        body: [
          "We use this information to create and secure accounts, run code submissions, score matches, show progress, prevent abuse, support users, operate admin tools, improve the curriculum, investigate incidents, and comply with legal obligations.",
        ],
      },
      {
        heading: "Code Submissions",
        body: [
          "Submitted code is stored and processed so the platform can compile, run, grade, display, recover, and review practice or match activity. Do not submit secrets, private credentials, proprietary source code, or code you do not have permission to use.",
        ],
      },
      {
        heading: "Sharing And Processors",
        body: [
          "We may share data with service providers that help operate the platform, such as hosting providers, databases, Redis or queue infrastructure, transactional email providers, analytics or monitoring tools, and code-execution providers.",
          "We do not sell personal information. If future advertising or cross-context behavioral tracking is introduced, this policy must be updated and any required opt-out controls must be provided before launch.",
        ],
      },
      {
        heading: "Children And Students",
        body: [
          "The platform is not intended for children under 13 without verified parent, guardian, or school authorization. School, club, and supervised youth use should be managed under the applicable school or parent consent process.",
        ],
      },
      {
        heading: "Rights, Retention, And Security",
        body: [
          "Users may request access, export, correction, deletion, or limitation of data where applicable. The platform already includes account export and account deletion request flows.",
          "Data is kept only as long as needed for account operation, learning history, competition integrity, security, auditability, legal obligations, and backups.",
          "LiveCode Arena uses password hashing, authenticated API and Socket.io flows, rate limiting, audit logging, runner isolation, and related controls. No system can guarantee perfect security.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of Use",
    summary: "The agreement governing accounts, platform access, competition results, code execution, suspension, and service availability.",
    effectiveDate: "July 5, 2026",
    status: "Pre-production template for legal review.",
    sections: [
      {
        heading: "Accounts",
        body: [
          "Users must provide accurate account information, keep login credentials private, and are responsible for activity under their accounts.",
          "The platform may suspend, disable, or delete accounts that violate these Terms or create security, legal, or operational risk.",
        ],
      },
      {
        heading: "Platform Rules",
        body: [
          "Users may use the platform for coding practice, competitive matches, curriculum progress, and related learning activity.",
          "Users must not cheat, manipulate scores, impersonate others, harass users, disrupt matches, scrape hidden tests, abuse APIs, or interfere with platform operations.",
        ],
      },
      {
        heading: "Code Execution",
        body: [
          "Submitted code runs through controlled execution providers. Users must not submit malicious code or code intended to escape isolation, attack infrastructure, consume excessive resources, scan networks, mine cryptocurrency, or access unauthorized systems.",
        ],
      },
      {
        heading: "Results And Availability",
        body: [
          "Scores, XP, leaderboard positions, rewards, match outcomes, and curriculum records may be corrected if affected by bugs, abuse, outages, or administrative review.",
          "The platform may be unavailable during maintenance, incidents, or dependency failures.",
        ],
      },
      {
        heading: "Intellectual Property And Liability",
        body: [
          "The platform, curriculum, problem statements, hidden tests, scoring logic, UI, backend code, documentation, and brand assets belong to LiveCode Arena or its licensors.",
          "To the fullest extent allowed by law, LiveCode Arena is not liable for indirect, incidental, consequential, special, or punitive damages arising from use of the platform.",
        ],
      },
    ],
  },
  "acceptable-use": {
    title: "Acceptable Use Policy",
    summary: "Safety and fair-play rules for submitted code, platform access, automated traffic, matches, and protected problem content.",
    effectiveDate: "July 5, 2026",
    status: "Pre-production template for legal review.",
    sections: [
      {
        heading: "Prohibited Activity",
        body: [
          "Users must not submit code intended to escape sandboxes or containers.",
          "Users must not submit fork bombs, resource-exhaustion payloads, crypto miners, network scanners, malware, or destructive programs.",
          "Users must not probe, attack, or access MySQL, Redis, metadata services, runner hosts, queues, admin APIs, or internal services.",
          "Users must not abuse rate limits, automate account creation, spam requests, or overload execution providers.",
          "Users must not exploit bugs to alter match outcomes, rewards, scores, or leaderboard positions.",
          "Users must not scrape, publish, redistribute, or reverse engineer hidden tests or private problem banks.",
          "Users must not upload secrets, API keys, production credentials, or proprietary code without authorization.",
        ],
      },
      {
        heading: "Enforcement",
        body: [
          "The platform may throttle, block, suspend, disable, delete, or investigate accounts and traffic that appear to violate this policy.",
          "Admins may correct affected results and preserve relevant logs for security review.",
        ],
      },
    ],
  },
  "ip-policy": {
    title: "Intellectual Property Policy",
    summary: "Ownership and license rules for the platform, curriculum, user-submitted code, contributor content, and feedback.",
    effectiveDate: "July 5, 2026",
    status: "Pre-production template for legal review.",
    sections: [
      {
        heading: "Platform-Owned Materials",
        body: [
          "LiveCode Arena owns or licenses the platform software, user interface, problem statements, examples, explanations, hidden tests, visible tests, scoring logic, curriculum structure, administrative tools, documentation, and brand assets.",
          "Users may not copy, redistribute, publish, sell, or create competing datasets from private problem banks, hidden tests, internal explanations, or admin-only content.",
        ],
      },
      {
        heading: "User-Submitted Code",
        body: [
          "Users keep ownership of code they submit, subject to any rights belonging to employers, schools, open-source licensors, or other third parties.",
          "By submitting code, users grant LiveCode Arena a limited license to store, run, compile, grade, display back to the user, recover match state, review for support or abuse, and use in aggregated or de-identified analytics that improve the platform.",
        ],
      },
      {
        heading: "Contributor Content And Feedback",
        body: [
          "Admins and contributors who upload problems, explanations, tests, templates, or curriculum material confirm they have the rights needed to provide that content to the platform.",
          "LiveCode Arena may use suggestions, bug reports, and product feedback without compensation or obligation.",
        ],
      },
    ],
  },
  "data-retention": {
    title: "Data Retention Policy",
    summary: "The retention targets and deletion exceptions for account, submission, security, and audit records.",
    effectiveDate: "July 5, 2026",
    status: "Pre-production template for legal review.",
    sections: [
      {
        heading: "Retention Targets",
        body: [
          "Account profile data is kept for the life of the account, then deleted or anonymized after a verified deletion request, subject to exceptions.",
          "Refresh tokens and reset tokens are kept until expiry or revocation and should be stored as hashes only.",
          "Login security events should be retained for 90 to 365 days.",
          "Practice progress, rewards, match history, and submitted code are generally kept for the life of the account unless deleted or anonymized.",
          "Admin audit logs should be retained for 1 to 3 years and must not store secrets or full submitted code in metadata.",
          "Operational logs should be retained for 30 to 180 days. Encrypted backups should expire on a 30 to 90 day schedule.",
        ],
      },
      {
        heading: "Deletion And Exceptions",
        body: [
          "When deletion is approved, directly identifying account data should be deleted or anonymized. Historical match records may retain non-identifying references so competition history and aggregate statistics remain consistent.",
          "Data may be retained longer when needed for security investigations, legal obligations, dispute resolution, fraud prevention, backups awaiting expiry, or protection of platform integrity.",
        ],
      },
    ],
  },
  "data-inventory": {
    title: "Internal Data Inventory",
    effectiveDate: "July 5, 2026",
    status: "Internal use only.",
    internal: true,
    sections: [
      {
        heading: "Data Domains",
        body: [
          "Identity: username, email, user ID for account creation, login, and display identity.",
          "Credentials: password hashes, reset-token hashes, refresh-token hashes for authentication and session security.",
          "Learning activity: practice attempts, progress, XP, streaks, recommendations, and submitted code.",
          "Competition activity: sessions, rounds, match outcomes, lives, ELO, forfeits, and leaderboard-related statistics.",
          "Execution telemetry: timeouts, memory limits, runner status, errors, queue metadata, and monitoring signals.",
          "Security events: login failures, lockouts, request IDs, IP address, and user agent.",
          "Admin actions: role changes, content edits, settings updates, account disable events, and audit logs.",
        ],
      },
      {
        heading: "Sensitive Handling Rules",
        body: [
          "Do not log passwords, JWTs, refresh tokens, reset tokens, runner API keys, or secrets.",
          "Do not store full submitted code in admin audit metadata.",
          "Keep execution services private or protected by runner API keys.",
          "Use least-privilege database credentials in production.",
          "Review processors before sending production user data to any new service.",
        ],
      },
    ],
  },
};

export const publicLegalDocumentSlugs = Object.keys(legalDocuments).filter(
  (slug) => !legalDocuments[slug].internal,
);

export const publicLegalDocuments = publicLegalDocumentSlugs.map((slug) => ({
  slug,
  to: `/legal/${slug}`,
  ...legalDocuments[slug],
}));

export const requiredLegalLinks = [
  { label: "Privacy Policy", to: "/legal/privacy" },
  { label: "Terms of Use", to: "/legal/terms" },
  { label: "Acceptable Use", to: "/legal/acceptable-use" },
  { label: "IP Policy", to: "/legal/ip-policy" },
  { label: "Data Retention", to: "/legal/data-retention" },
];
