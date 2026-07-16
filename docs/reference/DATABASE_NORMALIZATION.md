# Database Normalization Reference

**Last updated:** June 30, 2026

This document records the completed user-data normalization state after the backend cleanup pass. It is the permanent reference for what moved, what intentionally stayed on `users`, and how the final migration closed the transition.

## Current Shape

`users` still owns core identity, auth, admin authorization, onboarding, and the direct account-disable guard.

Split tables now own lower-risk domains:

| Table | Preferred responsibility |
|-------|--------------------------|
| `user_preferences` | Notification preferences and profile privacy. |
| `user_account_security` | Pending email, email-change tokens, email verification state/tokens, and username-change limits. |
| `user_lifecycle` | Account lifecycle metadata: disabled-by/reason, self-deactivation, deletion request, deletion reason, anonymization timestamp. |
| `user_activity_summary` | Last-seen timestamp and accumulated active seconds. |
| `user_progress_summary` | Login streaks, last active date, and XP rollup. |

Competitive record and rating remain in `user_stats`.

## Relationship Map

The normalized user-domain tables are one-to-one extensions of `users`. Each split table uses `user_id` as both its primary key and its foreign key back to `users`, so deleting a user cascades the owned metadata rows.

```mermaid
erDiagram
  users ||--o| user_preferences : "owns"
  users ||--o| user_account_security : "owns"
  users ||--o| user_lifecycle : "owns"
  users ||--o| user_activity_summary : "owns"
  users ||--o| user_progress_summary : "owns"
  users ||--o| user_stats : "owns"
  users ||--o{ user_lifecycle : "disabled_by references"

  users {
    int user_id PK
    varchar username
    varchar email
    varchar password
    boolean is_admin
    enum admin_role
    datetime disabled_at
    int auth_version
    datetime onboarding_completed_at
    datetime terms_accepted_at
  }

  user_preferences {
    int user_id PK, FK
    json notification_preferences
    json profile_privacy
    datetime updated_at
  }

  user_account_security {
    int user_id PK, FK
    varchar pending_email
    varchar email_change_token
    datetime email_change_token_expires
    boolean email_verified
    varchar verification_token
    datetime verification_token_expires
    datetime username_changed_at
    int username_change_count
  }

  user_lifecycle {
    int user_id PK, FK
    int disabled_by FK
    varchar disabled_reason
    datetime self_deactivated_at
    datetime deletion_requested_at
    varchar deletion_request_reason
    datetime anonymized_at
  }

  user_activity_summary {
    int user_id PK, FK
    datetime last_seen_at
    int active_seconds_total
  }

  user_progress_summary {
    int user_id PK, FK
    int current_streak
    int longest_streak
    date last_active_date
    int total_xp
  }

  user_stats {
    int user_id PK, FK
    int total_matches
    int wins
    int losses
    int elo
  }
```

### Ownership Notes

| Relationship | Cardinality | Delete behavior | Notes |
|--------------|-------------|-----------------|-------|
| `users` to `user_preferences` | one-to-zero-or-one | `ON DELETE CASCADE` | Missing rows fall back to application defaults. |
| `users` to `user_account_security` | one-to-zero-or-one | `ON DELETE CASCADE` | Email verification/change and username cooldown state. |
| `users` to `user_lifecycle` | one-to-zero-or-one | `ON DELETE CASCADE` | Descriptive lifecycle metadata. `users.disabled_at` remains the access guard. |
| `users` to `user_activity_summary` | one-to-zero-or-one | `ON DELETE CASCADE` | Last-seen and active-duration rollups. |
| `users` to `user_progress_summary` | one-to-zero-or-one | `ON DELETE CASCADE` | Login streak and XP rollups. |
| `users` to `user_stats` | one-to-zero-or-one | `ON DELETE CASCADE` | Competitive match record and rating. |
| `user_lifecycle.disabled_by` to `users.user_id` | many-to-one | `ON DELETE SET NULL` | Preserves lifecycle history when an admin account is removed. |

## Fields Kept On `users`

These fields intentionally remain on `users` because they are high-risk auth/session controls:

- `password`
- `auth_version`
- `is_admin`
- `admin_role`
- `disabled_at`

`disabled_at` is especially important. HTTP auth middleware, Socket.io authentication, refresh-token rotation, admin step-up, notification audiences, and support filters use it as a direct account-access guard. It was not moved during this pass.

## Removed Legacy Columns

The old `users` columns for preferences, account security, lifecycle metadata, activity summary, and progress summary have been removed from the current baseline schema and from existing installs through `production_v23_remove_legacy_user_columns.sql`.

Runtime reads no longer fall back to `users` for these domains, and writes no longer dual-write legacy metadata. The focused split tables are now the source of truth.

## Migration Files

Current normalization migrations:

| Migration | Purpose |
|-----------|---------|
| `production_v18_user_preferences.sql` | Creates and backfills `user_preferences`. |
| `production_v19_user_account_security.sql` | Creates and backfills `user_account_security`. |
| `production_v20_user_lifecycle.sql` | Creates and backfills `user_lifecycle`. |
| `production_v21_user_activity_summary.sql` | Creates and backfills `user_activity_summary`. |
| `production_v22_user_progress_summary.sql` | Creates and backfills `user_progress_summary`. |
| `production_v23_remove_legacy_user_columns.sql` | Removes the old duplicated user-domain columns from `users`. |

Run from `backend/`:

```bash
npm run db:migrate -- plan
npm run db:migrate -- dry-run
npm run db:migrate -- migrate
```

The current expected plan order is `v18`, `v19`, `v20`, `v21`, `v22`, then `v23`.

## Implementation Pattern

Each split followed the same safety pattern:

1. Add focused tests for behavior that must not change.
2. Add a new table with `PRIMARY KEY (user_id)` and `ON DELETE CASCADE`.
3. Backfill from `users`.
4. Update reads and writes behind focused domain models while preserving API response shapes.
5. Keep high-risk fields on `users`.
6. Remove duplicated legacy columns in a final dedicated migration.
7. Run targeted tests, lint, migration plan, and full backend tests.

## Verification Snapshot

Latest verification after the normalization pass:

- migration plan: `production_v18` through `production_v23` in numeric order
- backend syntax check: passed
- backend test suite: 40 suites passed, 209 tests passed

## Lessons

The main lesson is that normalization is not just moving columns. It is changing ownership. The safe path was to first create domain modules and tests, then split the physical tables behind those modules. That preserved existing behavior while making the database easier to reason about.

The second lesson is that some denormalization is intentional. Keeping `disabled_at`, `auth_version`, roles, and password on `users` is not unfinished cleanup; it keeps critical auth decisions simple, direct, and fast.
