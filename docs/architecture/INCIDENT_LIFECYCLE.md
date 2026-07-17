# Incident lifecycle

An incident session moves through controlled states:

```text
created -> investigating -> mitigating -> verifying -> resolved
   |             |              |            |
   +-------------+--------------+------------+-> abandoned
```

- `created`: runtime prepared but investigation not started.
- `investigating`: evidence inspection and hypothesis development.
- `mitigating`: controlled remediation actions are underway.
- `verifying`: recovery invariants are being evaluated.
- `resolved`: required checks and resolution submission are complete.
- `abandoned`: learner intentionally ends the attempt.

Transitions are validated by backend services and recorded in the incident timeline. Scenario versions are immutable for an active session, ensuring repeatable evaluation.
