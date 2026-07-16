# LiveCode Arena Data Retention Policy

**Effective date:** July 5, 2026
**Version:** 2026-07-05
**Status:** Pre-production template for legal review.

This policy defines practical retention targets for LiveCode Arena data.

| Data Category | Retention Target | Notes |
| --- | --- | --- |
| Account profile | Life of account | Deleted or anonymized after verified deletion request, subject to exceptions. |
| Password hashes and active auth state | Life of account | Removed or disabled during deletion/anonymization. |
| Refresh tokens and reset tokens | Until expiry or revocation | Store token hashes only. |
| Login security events | 90-365 days | Keep long enough for abuse detection and incident review. |
| Practice progress and rewards | Life of account | May be anonymized for aggregate analytics. |
| Match/session history | Life of account or competition integrity period | Public or opponent-facing records may be anonymized instead of deleted. |
| Submitted code | Life of account unless deleted/anonymized | Needed for learning history, match recovery, and support review. |
| Admin audit logs | 1-3 years | Keep for accountability; avoid storing secrets or full submitted code in audit metadata. |
| Operational logs | 30-180 days | Retain request IDs and security events needed for monitoring. |
| Backups | 30-90 days | Encrypt offsite backups and test restores. |
| Account deletion requests | 1-3 years | Keep compact evidence of request and completion state. |

## Deletion And Anonymization

When deletion is approved, directly identifying account data should be deleted or anonymized. Historical match records may retain non-identifying references so competition history and aggregate statistics remain consistent.

## Exceptions

Data may be retained longer when needed for security investigations, legal obligations, dispute resolution, fraud prevention, backups awaiting expiry, or protection of platform integrity.
