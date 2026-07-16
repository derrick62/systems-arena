# LiveCode Arena Draft 3 Revision Notes

This file records the main changes made while building Draft 3 from Draft 2. Draft 2 was not overwritten.

## Main Improvements Made

- Created `Live Code Arena Final Document Draft 3.docx` as a separate copy.
- Improved Chapter Four, especially the system design explanation around:
  - layered architecture
  - real-time communication
  - queue/worker processing
  - provider-based C++ execution
  - database design
  - use case design
  - code-submission data flow
  - admin governance and auditability
  - design traceability
- Preserved the existing embedded images and figure sequence from Draft 2.
- Updated wording in implementation, evaluation, conclusion, and recommendations so it reflects the current provider-based execution design accurately.
- Replaced wording that implied Piston is the only active execution path with more accurate wording: isolated C++ runner as the practical/default path, with Piston optional when authorized or self-hosted.
- Added clearer limits around production readiness, multi-language support, and sandbox hardening without weakening the project.
- Applied Word section/page-number structure:
  - title page: no visible page number
  - front matter: lower Roman numerals starting at i
  - Chapter One onward: Arabic numerals starting at 1

## Image Guidance

- Keep the existing images because they already show the architecture, workflows, execution flow, ERD, use cases, data flow, and implemented UI screens.
- No existing image was intentionally removed.
- If a final manual polish pass is done in Word, check Figure 4.6.0 and Figure 4.6.1 captions for spacing consistency.
- If new images are later added, the strongest additions would be:
  - a service-layer class diagram
  - a competitive submission sequence diagram
  - an execution-provider sequence diagram

## Manual Final Checks Recommended

- Update generated Table of Contents if one is added later.
- Confirm all figure captions remain close to their images after Word opens the file.
- Confirm the page numbers display as intended in Microsoft Word after fields update.
- Confirm institutional formatting rules from the project guidelines before final submission.
