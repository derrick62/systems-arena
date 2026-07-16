# LiveCode Arena Draft 4 Revision Notes

Draft 4 was built as a separate document from Draft 3. Draft 3 remains unchanged with SHA-256 `AF7AD3D7275010FBE6B0FC450597AA4FFECCC0DB7F6F2D15CF65348F4EA35B35`.

## Main Improvements

- Redesigned the cover as a restrained academic title page while retaining the institution, school, department, course, project title, author, student number, supervisor, and year.
- Preserved and updated the generated Table of Contents rather than adding a duplicate.
- Corrected Figure 4.6.0 and 4.6.1 caption formatting and restored the missing learner use-case diagram.
- Added current design and implementation coverage for legal acceptance, public versus internal policies, account-deletion review and anonymization, transient toasts versus durable notifications, safe error handling, transactional grading, XP/ELO integrity, and fail-closed migrations.
- Added three original diagrams: learner use cases, transactional competitive grading/Growth Record integrity, and the migration/deployment workflow.
- Added verified local automation evidence and explicit staging/production placeholders. Placeholders are intentionally not presented as completed evidence.
- Updated the installation and user appendices for clean installs, ordered migrations, legal access, profile security, and deletion requests.
- Applied A4 page setup, one-inch margins, Times New Roman body text, improved heading hierarchy, single-spaced abstract/references/tables, repeating table headers, and alt text for embedded figures.

## Verification Record

- Backend: `npm run ci` passed 45 suites and 228 tests; syntax validation passed 183 JavaScript files.
- Migration guard/runner tests: 2 suites and 6 focused tests passed.
- Migration file integrity: 11 active upgrade files matched the clean-install ledger.
- Migration plan: ordered `production_v18` through `production_v28`.
- Full MySQL migration execution was not run locally because no isolated test MySQL service was listening. The command failed safely before any non-test database change and reported `ECONNREFUSED` for `live_code_test`.
- Frontend: 10 suites and 61 tests passed; the Vite 8 production build completed successfully with 2,030 modules transformed.
- Final document QA: the PDF export rendered to 100 pages and all page contact sheets were visually checked for cover layout, front matter, figure placement, tables, placeholders, references, and appendices.

## Evidence Still Required

- Successful GitHub curriculum migration job after the `live_code_test` workflow correction.
- Staging apply/verify logs, readiness evidence, two-client arena run, Growth Record reconciliation, and account-deletion review evidence.
- Production release identifier, migration verification, post-deploy smoke evidence, monitoring confirmation, and dated backup restore drill.

## Supervisor Review Note

The report remains intentionally comprehensive. The Arabic-numbered report body runs through page 76 before references and appendices. If the department enforces a strict 50-page main-body limit, the recommended next step is to move selected screenshots, extended implementation detail, and some verification tables into appendices while preserving the evidence placeholders.
