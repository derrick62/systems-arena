export const workerQueueScenario = {
  id: "worker-queue-outage",
  title: "Worker Queue Outage",
  summary:
    "Orders are accepted by the API, but background processing stopped after a configuration change.",
  difficulty: "Foundational",
  severity: "SEV-2",
  estimatedMinutes: 30,
  status: "preview",
  stack: ["Node.js", "Redis", "BullMQ", "MySQL"],
  competencies: [
    "Log investigation",
    "Queue diagnosis",
    "Configuration debugging",
    "Recovery verification",
  ],
  impact:
    "Customers can place orders, but confirmation and fulfillment jobs remain pending.",
  alert:
    "Pending order jobs have increased continuously for 12 minutes. API error rate remains normal.",
  objectives: [
    "Separate healthy request intake from failed asynchronous processing.",
    "Use logs and queue state to identify the failing component.",
    "Restore processing without creating duplicate orders.",
    "Verify recovery and document the root cause.",
  ],
};

export const scenarioPreviews = [workerQueueScenario];

