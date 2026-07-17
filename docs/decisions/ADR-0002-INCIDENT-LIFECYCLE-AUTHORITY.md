# ADR-0002: Incident lifecycle authority

Status: Accepted

The backend owns incident state transitions and validates prerequisites. Clients may request transitions but may not assert completion. This prevents inconsistent evaluation, supports reconnects, and creates an auditable timeline.
