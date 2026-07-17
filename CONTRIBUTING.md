# Contributing to Systems Arena

Systems Arena changes should reinforce realistic systems investigation, safe intervention, evidence-based reasoning, and measurable recovery.

1. Read the product vision and architecture before changing behavior.
2. Keep scenario state authoritative on the backend.
3. Allowlist learner actions; never expose arbitrary shell or unrestricted database access.
4. Audit every state-changing action with actor, target, input summary, result, and timestamp.
5. Add or update tests and documentation in the same change.
6. Run backend tests and the frontend build before handing work off.

Use `.env.example` as the configuration contract. Never commit `.env`, credentials, tokens, generated output, or database volumes.
