import React from "react";
import {
  Activity,
  AlertTriangle,
  BookOpenCheck,
  ClipboardCheck,
  FileWarning,
  Flag,
  Gauge,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
} from "lucide-react";
import "./AdminGuide.css";

const responsibilityCards = [
  {
    icon: Gauge,
    title: "Start with the dashboard",
    body: "Use Needs attention to open active sessions, deletion requests, content reports, and judging blockers with the relevant filter already applied.",
  },
  {
    icon: UserRoundCheck,
    title: "Support learners",
    body: "Use learner detail to understand progress, risk, rewards, and recent activity before deciding whether follow-up is needed.",
  },
  {
    icon: FileWarning,
    title: "Protect content quality",
    body: "Treat content reports as a triage queue. Confirm the issue, record the review outcome, then update the problem when needed.",
  },
  {
    icon: ShieldCheck,
    title: "Handle account actions carefully",
    body: "Role changes, account restrictions, deletion decisions, notification cleanup, and settings changes should be deliberate and easy to justify later.",
  },
];

const roleAccess = [
  ["Owner", "Full administration, including assigning admin roles."],
  ["Admin", "Users, content, destructive content actions, settings, operations, notifications, and audit logs."],
  ["Content manager", "Curriculum, problems, content reports, content analytics, and audit review."],
  ["Support", "Users, learner support, deletion requests, sessions, user analytics, and audit review."],
  ["Viewer", "Read-only audit review and an intentionally limited dashboard."],
];

const supportSteps = [
  "Open the learner detail page when a user appears stuck, inactive, risky, or needs a follow-up decision.",
  "Check the profile snapshot, recent activity, readiness signals, reward ledger, and existing support notes before acting.",
  "Add a support note when there is outreach, a status change, an investigation result, or a next action worth preserving.",
  "Write notes for the next admin: what happened, what you checked, what you decided, and what should happen next.",
];

const reportSteps = [
  "A learner reports a problem, hint, test case, or content issue from Practice Arena.",
  "The report enters the admin content reports queue with category, message, and problem context.",
  "Mark it reviewing while investigating so other admins know the report has been picked up.",
  "Resolve it when the issue is confirmed and handled, or dismiss it when no content/system change is needed.",
  "If the report is valid, open the related problem and make the actual content change through the editor workflow.",
];

const deletionSteps = [
  "Open Deletion Requests from the dashboard or Users workflow and review the request reason and account history.",
  "Reject the request when it cannot proceed, or approve it when the decision is confirmed and documented.",
  "Use anonymize only when the account is ready for irreversible identity removal. This action requires recent password confirmation.",
  "Leave a concise review note so the audit trail explains the decision without exposing unnecessary personal information.",
];

const operationsSteps = [
  "Use Sessions to monitor active matches; long-running sessions, sessions with no completed rounds, and eliminated players are highlighted for review.",
  "Use System Operations to check database, Redis, execution-engine, queue, and worker readiness before changing configuration.",
  "Use Analytics for trends and investigation. Keep the dashboard focused on current work that needs action.",
];

const statusTerms = [
  ["Open", "The item still needs admin attention."],
  ["Reviewing", "An admin has acknowledged the item and is investigating."],
  ["Resolved", "The issue was confirmed and handled."],
  ["Dismissed", "The report was reviewed but does not require a product/content change."],
  ["Support note", "An internal admin record about learner follow-up. It is not shown to the learner."],
  ["Audit log", "A system record of sensitive admin actions and operational changes."],
  ["Step-up confirmation", "A recent password confirmation required before sensitive or destructive admin actions."],
  ["Judging blocker", "A problem missing visible tests, secret tests, or valid function-format data required for reliable judging."],
];

const decisionRules = [
  ["Before editing content", "Check whether the issue is reproducible and whether the report points to the problem, hint, tests, or explanation."],
  ["Before changing roles", "Confirm the admin role is required for the person’s responsibility. Do not grant broader access than needed."],
  ["Before account-risk actions", "Prefer reversible, documented actions. Record context when the decision may need to be understood later."],
  ["Before dismissing reports", "Leave enough admin context that another reviewer can understand why no change was made."],
  ["Before destructive actions", "Confirm the target and expected impact. Archive or use another reversible action when it satisfies the need."],
];

const AdminGuide = () => (
  <div className="admin-guide-page">
    <div className="page-header admin-guide-header">
      <div>
        <span className="admin-kicker">Admin reference</span>
        <h1>Admin Guide</h1>
        <p>Current responsibilities, permissions, queues, and operating guidance for the admin console.</p>
      </div>
    </div>

    <section className="admin-guide-hero">
      <div>
        <BookOpenCheck size={20} />
        <span>Operating principle</span>
      </div>
      <p>
        Admin work should improve learner trust, content quality, and system safety. Investigate first,
        record useful context, and take the smallest action that correctly resolves the issue.
      </p>
    </section>

    <section className="admin-guide-panel">
      <div className="admin-guide-panel-heading">
        <LockKeyhole size={18} />
        <div>
          <span>Least privilege</span>
          <h2>Roles and visible workspaces</h2>
        </div>
      </div>
      <div className="admin-guide-term-grid">
        {roleAccess.map(([role, access]) => (
          <div className="admin-guide-term" key={role}>
            <strong>{role}</strong>
            <span>{access}</span>
          </div>
        ))}
      </div>
      <div className="admin-guide-callout is-neutral">
        <ShieldCheck size={16} />
        <span>The sidebar, dashboard metrics, and APIs are permission-scoped. Missing sections normally indicate the current role does not have access.</span>
      </div>
    </section>

    <section className="admin-guide-card-grid" aria-label="Admin responsibilities">
      {responsibilityCards.map((card) => {
        const Icon = card.icon;
        return (
          <article className="admin-guide-card" key={card.title}>
            <Icon size={18} />
            <h2>{card.title}</h2>
            <p>{card.body}</p>
          </article>
        );
      })}
    </section>

    <section className="admin-guide-two-column">
      <article className="admin-guide-panel">
        <div className="admin-guide-panel-heading">
          <Trash2 size={18} />
          <div>
            <span>Workflow</span>
            <h2>Account deletion requests</h2>
          </div>
        </div>
        <ol>
          {deletionSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <div className="admin-guide-callout">
          <LockKeyhole size={16} />
          <span>Anonymization and other sensitive actions use step-up confirmation. Never approve a prompt without checking its action summary.</span>
        </div>
      </article>

      <article className="admin-guide-panel">
        <div className="admin-guide-panel-heading">
          <Activity size={18} />
          <div>
            <span>Workflow</span>
            <h2>Sessions and system operations</h2>
          </div>
        </div>
        <ol>
          {operationsSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </article>
    </section>

    <section className="admin-guide-two-column">
      <article className="admin-guide-panel">
        <div className="admin-guide-panel-heading">
          <ClipboardCheck size={18} />
          <div>
            <span>Workflow</span>
            <h2>Learner support notes</h2>
          </div>
        </div>
        <ol>
          {supportSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="admin-guide-callout">
          <AlertTriangle size={16} />
          <span>Support notes are internal admin context. They are not shown to the learner and should not be written like messages.</span>
        </div>
      </article>

      <article className="admin-guide-panel">
        <div className="admin-guide-panel-heading">
          <Flag size={18} />
          <div>
            <span>Workflow</span>
            <h2>Content reports</h2>
          </div>
        </div>
        <ol>
          {reportSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="admin-guide-callout is-neutral">
          <ClipboardCheck size={16} />
          <span>Content reports are user-submitted content issues. Support notes are admin-created learner follow-up records.</span>
        </div>
      </article>
    </section>

    <section className="admin-guide-panel">
      <div className="admin-guide-panel-heading">
        <AlertTriangle size={18} />
        <div>
          <span>Decision checks</span>
          <h2>Before taking sensitive actions</h2>
        </div>
      </div>
      <div className="admin-guide-term-grid">
        {decisionRules.map(([rule, guidance]) => (
          <div className="admin-guide-term" key={rule}>
            <strong>{rule}</strong>
            <span>{guidance}</span>
          </div>
        ))}
      </div>
    </section>

    <section className="admin-guide-panel">
      <div className="admin-guide-panel-heading">
        <ShieldCheck size={18} />
        <div>
          <span>Reference</span>
          <h2>Status and admin language</h2>
        </div>
      </div>
      <div className="admin-guide-term-grid">
        {statusTerms.map(([term, definition]) => (
          <div className="admin-guide-term" key={term}>
            <strong>{term}</strong>
            <span>{definition}</span>
          </div>
        ))}
      </div>
    </section>
  </div>
);

export default AdminGuide;
