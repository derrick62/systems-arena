-- Progressive learner hints for the first scenario.
SET @worker_hint_version_id := (
  SELECT sv.scenario_version_id FROM scenario_versions sv
  JOIN scenarios s ON s.scenario_id = sv.scenario_id
  WHERE s.slug = 'worker-queue-outage' AND sv.version_number = 1 LIMIT 1
);
INSERT IGNORE INTO scenario_hints (scenario_version_id, hint_order, title, body) VALUES
(@worker_hint_version_id, 1, 'Separate intake from processing', 'Compare the API health with the background worker and queue depth.'),
(@worker_hint_version_id, 2, 'Inspect the connection endpoint', 'Compare the worker Redis port with the Redis service port.'),
(@worker_hint_version_id, 3, 'Recovery requires a restart', 'After correcting the worker configuration, restart the worker and verify the queue drains.');
