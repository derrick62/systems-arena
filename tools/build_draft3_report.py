from __future__ import annotations

import os
import shutil
import zipfile
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs/final-report-review/Live Code Arena Final Document Draft 2 - Review Update.docx"
OUT = ROOT / "docs/final-report-review/Live Code Arena Final Document Draft 3.docx"
NOTES = ROOT / "docs/final-report-review/Live Code Arena Draft 3 Revision Notes.md"


def set_text(paragraph, text: str) -> None:
    paragraph.text = text


def insert_paragraph_after(paragraph, text: str = "", style: str | None = None):
    new_p = OxmlElement("w:p")
    paragraph._p.addnext(new_p)
    new_para = paragraph._parent.add_paragraph()
    new_para._p.getparent().remove(new_para._p)
    new_p.addnext(new_para._p)
    new_para._p.getparent().remove(new_p)
    if style:
        new_para.style = style
    if text:
        new_para.add_run(text)
    return new_para


def insert_after_index(doc: Document, index: int, items: list[tuple[str, str | None]]) -> None:
    anchor = doc.paragraphs[index]
    for text, style in items:
        anchor = insert_paragraph_after(anchor, text, style)


def patch_document_text(doc: Document) -> None:
    p = doc.paragraphs

    replacements = {
        323: (
            "This chapter presents the design of LiveCode Arena, a C++-first "
            "programming practice and competition platform. The design connects "
            "structured practice, real-time arena competition, automated judging, "
            "learner progress tracking, and school-managed administration into one "
            "system."
        ),
        324: (
            "The system follows a layered full-stack architecture. The React/Vite "
            "frontend provides learner and administrator interfaces, the Express "
            "backend manages business rules and APIs, Socket.io supports real-time "
            "interaction, MySQL stores persistent records, Redis/BullMQ supports "
            "queued competitive submissions, and the execution layer routes C++ code "
            "to the configured provider."
        ),
        325: (
            "The chapter explains the system overview, architecture, component "
            "design, practice workflow, competitive workflow, execution model, "
            "database design, use cases, data flow, interface design, and design "
            "decisions. The diagrams are retained from the working system and are "
            "supported with clearer explanations in this draft."
        ),
        327: (
            "LiveCode Arena was designed around three connected experiences that "
            "support the movement from learning to assessment:"
        ),
        331: (
            "The current implemented system is C++-first. Users write C++ code in "
            "the browser using Monaco Editor. The backend then routes code through "
            "executionEngineService, which can use the isolated C++ runner, optional "
            "Piston provider, or controlled native C++ development provider depending "
            "on configuration. This keeps the application logic separate from the "
            "compile-and-run boundary."
        ),
        332: (
            "The design intentionally makes practice feed competition readiness. "
            "Practice problems develop concept understanding, while arena rounds test "
            "that understanding under time pressure. Progress, rewards, recovery "
            "signals, match history, and admin analytics connect both sides of the "
            "learning loop."
        ),
        334: (
            "The system follows a layered client-server architecture with a separate "
            "execution boundary. The main layers are presentation, application, "
            "real-time communication, data, queue processing, and code execution. "
            "Figure 4.1 shows how these layers communicate."
        ),
        338: (
            "The presentation layer is implemented using React and Vite. It provides "
            "the browser-based learner and administrator interfaces. Learner routes "
            "include dashboard, practice learning path, practice arena, lobby, live "
            "arena, match result, notifications, and profile. Administrator routes "
            "include dashboard, users, problems, concepts, levels, sessions, analytics, "
            "imports, settings, operations, audit logs, and notifications."
        ),
        347: (
            "The application layer is implemented using Node.js, Express, controllers, "
            "services, models, middleware, queues, and workers. Controllers translate "
            "HTTP requests into service calls. Services enforce the platform rules. "
            "Models and SQL queries handle persistence. This separation keeps the "
            "system easier to reason about and test."
        ),
        353: (
            "Submission Service: Enforces competitive submission rules, idempotency, "
            "queueing, status recovery, result persistence, and round-result updates."
        ),
        357: (
            "Socket.io is used for real-time interaction. This layer supports lobby "
            "presence, challenge notifications, match countdowns, session rooms, "
            "opponent submission notifications, disconnect/reconnect handling, and "
            "match-result events. The backend derives socket identity from verified "
            "JWT data rather than trusting user identifiers from the client."
        ),
        364: (
            "The data layer uses MySQL. It stores user accounts, account security "
            "state, curriculum levels, concepts, problems, test cases, tags, sessions, "
            "rounds, submissions, user statistics, practice progress, concept progress, "
            "notifications, reward events, activity events, audit logs, and game "
            "settings. Foreign keys and indexes support consistency and common query "
            "paths."
        ),
        366: (
            "The code execution layer uses a provider-based design. The normal "
            "production path does not execute submitted code inside the main backend "
            "process. Instead, executionEngineService sends code, problem metadata, "
            "test cases, and execution options to a configured provider such as the "
            "isolated C++ runner or an authorized/self-hosted Piston service."
        ),
        367: (
            "This design improves safety and maintainability because untrusted code is "
            "kept away from application secrets and core API logic. It also creates a "
            "clear future extension point for additional languages, although the "
            "current production-supported language remains C++."
        ),
        369: (
            "The system is composed of cooperating modules rather than one large "
            "program. Each module owns a specific part of the workflow and communicates "
            "through defined API calls, service calls, database records, queue jobs, or "
            "Socket.io events."
        ),
        370: (
            "The main components are the user interface, authentication module, "
            "practice module, lobby and matchmaking module, arena session module, "
            "submission module, execution engine, problem and test-case repository, "
            "progression and reward module, notification module, admin console, "
            "analytics module, and operations/health module."
        ),
        372: (
            "Practice Mode is designed to help users build programming skill before "
            "entering competition. Problems are organized by curriculum level and "
            "concept. Each concept can contain guided, practice, or assessment-style "
            "problems. The system stores attempts, solved status, skipped problems, "
            "last submitted code, accepted code, time spent, and concept progress."
        ),
        375: (
            "Practice mode supports the learning side of the platform. It gives richer "
            "feedback than competitive mode, including visible test information, hints "
            "where allowed, explanations, mastery signals, and recovery guidance. A "
            "solved practice problem remains solved even if a later attempt fails, so "
            "the system does not punish experimentation after success."
        ),
        377: (
            "Competitive Mode allows users to participate in live coding sessions. A "
            "user enters the lobby, challenges another available user or starts a solo "
            "match, and then enters timed arena rounds after session creation. The "
            "server owns match state so that fairness does not depend on client-side "
            "behaviour."
        ),
        386: (
            "These rules encourage careful problem solving instead of unlimited "
            "guessing. They also create realistic competitive pressure while keeping "
            "the game model simple enough for an academic prototype and controlled "
            "school use."
        ),
        388: (
            "The code execution engine processes C++ submissions and returns a "
            "structured verdict. Practice submissions, execution previews, and "
            "competitive submissions all use the same execution abstraction so that "
            "judging behaviour remains consistent across the platform."
        ),
        393: (
            "C++-first support: The production-supported path is C++. The current "
            "deployment-oriented configuration uses the isolated C++ runner, while "
            "Piston remains an optional provider when authorized or self-hosted."
        ),
        399: (
            "The database is designed to support authentication, curriculum structure, "
            "problem management, test-case evaluation, practice progress, competitive "
            "sessions, submissions, statistics, notifications, reward events, audit "
            "logs, analytics, and platform settings. The current schema baseline is "
            "stored in the project database version files."
        ),
        402: (
            "The major database entities include users, user statistics, curriculum "
            "levels, concepts, problems, test cases, tags, problem tags, sessions, "
            "session problems, rounds, submissions, user practice progress, concept "
            "progress, notifications, reward events, activity records, learner support "
            "notes, admin audit logs, and game settings."
        ),
        404: (
            "The primary actors in the system are the learner and the administrator. "
            "The learner uses the platform to register, log in, practise concepts, run "
            "preview code, submit practice solutions, join the lobby, compete in arena "
            "matches, review progress, and manage profile security. The administrator "
            "manages users, curriculum content, problems, test cases, sessions, "
            "analytics, settings, notifications, operations, and audit logs."
        ),
        408: (
            "The use case design shows two major usage paths. The learner path focuses "
            "on programming activity and progress, while the administrator path "
            "focuses on content quality, user support, system monitoring, and "
            "controlled platform governance."
        ),
        410: (
            "The system contains several important data flows. The most important is "
            "the code-submission flow because it connects the editor, API, database, "
            "execution provider, queue, and real-time match logic."
        ),
        412: (
            "In practice mode, the flow ends by updating learner progress, concept "
            "progress, rewards, and feedback. In competitive mode, the flow also "
            "creates or recovers an official submission, processes it through the "
            "queue, updates round and session state, stores the result, and broadcasts "
            "changes to both players through Socket.io."
        ),
        414: (
            "The interface design was organized around the main user journeys in the "
            "requirements. Each major task has a focused interface instead of placing "
            "all functions on one screen. This supports clearer navigation for learners "
            "and a separate operations workspace for administrators."
        ),
        416: (
            "The report retains screenshots of the most important implemented screens. "
            "The recommended figure set is:"
        ),
        432: (
            "These screenshots are taken from the working system and should be retained "
            "because they demonstrate that the design was implemented as a usable "
            "platform, not only as a conceptual model."
        ),
        434: (
            "Several design decisions shaped the final system. The most important "
            "decisions are explained below because they show how the system balances "
            "learning support, competitive fairness, maintainability, and safe code "
            "execution."
        ),
        444: (
            "Provider-based execution was selected because executing user-submitted "
            "code directly inside the backend would be unsafe and difficult to control. "
            "By routing submissions through an execution provider boundary, the system "
            "separates application logic from compile/run work and can support the "
            "isolated C++ runner or an authorized/self-hosted Piston provider."
        ),
        448: (
            "This chapter presented the system design of LiveCode Arena. It described "
            "the system overview, layered architecture, component design, practice mode, "
            "competitive mode, code execution engine, database design, use case model, "
            "data flow design, interface design, and design decisions."
        ),
        449: (
            "The design shows that LiveCode Arena is not only a code execution tool. "
            "It is an integrated platform where structured practice, live competition, "
            "learner progression, automated judging, and school-managed administration "
            "work together. The next chapter discusses how this design was implemented."
        ),
        456: (
            "The system was implemented as a full-stack web application using a "
            "React/Vite frontend, Node.js and Express backend, MySQL for persistent "
            "storage, Socket.io for real-time communication, Redis/BullMQ for queued "
            "submission processing, Monaco Editor for code editing, and provider-based "
            "C++ execution through the isolated C++ runner with optional Piston support."
        ),
        460: (
            "The implementation environment consisted of React, Node.js, Express, "
            "MySQL, Socket.io, Monaco Editor, Redis/BullMQ, the isolated C++ runner, "
            "optional Piston support, npm, Docker, Git, Jest, Supertest, React Testing "
            "Library, and a modern web browser."
        ),
        469: (
            "This separation makes the system easier to maintain. The frontend handles "
            "interaction, the backend handles system rules, the database stores "
            "persistent data, Redis supports queued submission processing, and the "
            "execution providers handle compile/run work."
        ),
        488: (
            "/health/ready checks database connectivity, Redis/queue readiness, worker "
            "visibility, and configured execution-provider readiness."
        ),
        524: (
            "The execution engine selects the configured provider, such as the isolated "
            "C++ runner, Piston, or an automatic fallback order."
        ),
        532: (
            "The execution configuration uses C++ as the production-supported language "
            "and routes submissions through executionEngineService. Depending on "
            "environment settings, the backend can use the isolated C++ runner, an "
            "authorized or self-hosted Piston service, or a controlled native C++ "
            "runner for development."
        ),
        533: (
            "The use of external execution providers means the backend does not "
            "directly execute submitted code in the normal production path. This is an "
            "important implementation decision for safety, maintainability, deployment "
            "flexibility, and future provider expansion."
        ),
        580: (
            "Second, code execution had to be separated from the main backend for "
            "safety. The implementation addressed this by using a provider-based "
            "execution abstraction that can route submissions through the isolated C++ "
            "runner or an authorized/self-hosted Piston provider."
        ),
        616: (
            "The non-functional evaluation showed that the system provides a usable "
            "browser-based interface, separates untrusted code execution from the "
            "backend through a provider boundary, protects administrative functions "
            "through role-based access and step-up authentication, and uses a modular "
            "architecture that is maintainable within the academic prototype scope."
        ),
        635: (
            "Second, the system is currently C++-first. Although the execution design "
            "can be extended to other languages through provider support, the "
            "implemented platform is configured and tested primarily for C++. "
            "Additional languages should not be enabled until editor configuration, "
            "problem content, harnesses, runner/provider configuration, and end-to-end "
            "tests are ready."
        ),
        659: (
            "Design of a real-time multiplayer programming environment: The system was "
            "designed using a layered architecture consisting of a React frontend, "
            "Express backend, Socket.io real-time communication, MySQL database, "
            "Redis/BullMQ queueing, and provider-based C++ execution through the "
            "isolated runner with optional Piston support."
        ),
        662: (
            "Development of automated C++ code evaluation: The system integrates "
            "provider-based C++ execution to compile and run submitted code against "
            "predefined visible and secret test cases. Results are converted into "
            "feedback statuses such as correct, wrong answer, syntax error, runtime "
            "error, timeout, unsupported language, and system error."
        ),
        678: (
            "Third, the system currently supports C++ as the primary production "
            "language. Although the execution engine can be extended to other "
            "languages, multi-language support should not be exposed until editor "
            "configuration, runner/provider support, problem content, harnesses, and "
            "end-to-end tests are ready."
        ),
        692: (
            "Multi-language support can be added in future, but it should be done "
            "carefully. Each new language should include editor support, runtime or "
            "provider verification, problem harnesses, language-specific test cases, "
            "admin content checks, and end-to-end tests."
        ),
    }

    for idx, text in replacements.items():
        set_text(p[idx], text)

    # Insert from highest original index to lowest so earlier insertions do not
    # shift the later anchors.
    insert_after_index(
        doc,
        446,
        [
            ("4.12.7 Queue-Based Competitive Submission Processing", "Heading 3"),
            (
                "Competitive submissions are queued because official arena judging may "
                "take longer than a normal request-response cycle. Queueing also allows "
                "the system to emit progress stages such as queued, compiling, running, "
                "judging, and complete, while still providing an HTTP status endpoint "
                "for recovery.",
                "Normal",
            ),
            ("4.12.8 Admin Governance and Auditability", "Heading 3"),
            (
                "The admin console was included in the design because the platform is "
                "intended to be school-managed. Content changes, user management, "
                "settings changes, imports, archive/restore actions, and sensitive "
                "operations need controlled access and audit records. This makes the "
                "system easier to supervise in an academic environment.",
                "Normal",
            ),
            ("4.12.9 Design Traceability", "Heading 3"),
            (
                "Each major design element maps back to a project requirement: practice "
                "mode supports structured learning, arena mode supports peer "
                "competition, the execution layer supports automated judging, the admin "
                "console supports institutional management, and analytics support "
                "monitoring and content improvement.",
                "Normal",
            ),
        ],
    )

    insert_after_index(
        doc,
        402,
        [
            (
                "The schema also supports auditability and recovery. Problem archiving "
                "uses a soft-delete model so historical submissions, sessions, progress, "
                "test cases, and audit records remain available. Reward events use "
                "stable event keys to prevent duplicate XP awards when operations are "
                "retried.",
                "Normal",
            ),
        ],
    )

    insert_after_index(
        doc,
        397,
        [
            (
                "The design also separates user-code failures from provider-availability "
                "failures. Wrong answers, syntax errors, runtime errors, and timeouts "
                "are treated as judged outcomes and do not trigger fallback to another "
                "provider. Fallback is reserved for provider availability problems so "
                "that judging remains deterministic.",
                "Normal",
            ),
        ],
    )

    insert_after_index(
        doc,
        370,
        [
            (
                "The admin and analytics components are part of the design rather than "
                "afterthoughts. They allow instructors or school operators to maintain "
                "curriculum quality, inspect sessions, review learner progress, and "
                "respond to content issues.",
                "Normal",
            ),
        ],
    )

    insert_after_index(
        doc,
        367,
        [
            (
                "4.3.6 Queue and Worker Layer",
                "Heading 3",
            ),
            (
                "Competitive submissions are queued through Redis/BullMQ rather than "
                "being fully judged inside the initial HTTP request. The queue allows "
                "the system to accept an official submission, process it in the "
                "background, emit progress stages, and recover the result later if a "
                "Socket.io event is missed.",
                "Normal",
            ),
        ],
    )


def footer_xml(cached_value: str = "1") -> bytes:
    return f"""<?xml version='1.0' encoding='UTF-8' standalone='yes'?>
<w:ftr xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">
  <w:p>
    <w:pPr><w:jc w:val=\"center\"/></w:pPr>
    <w:r><w:fldChar w:fldCharType=\"begin\"/></w:r>
    <w:r><w:instrText xml:space=\"preserve\"> PAGE </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType=\"separate\"/></w:r>
    <w:r><w:t>{cached_value}</w:t></w:r>
    <w:r><w:fldChar w:fldCharType=\"end\"/></w:r>
  </w:p>
</w:ftr>""".encode("utf-8")


def patch_page_number_sections(path: Path) -> None:
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    rel_ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    ct_ns = "http://schemas.openxmlformats.org/package/2006/content-types"

    tmp = path.with_suffix(".tmp.docx")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        document_xml = zin.read("word/document.xml")
        rels_xml = zin.read("word/_rels/document.xml.rels")
        ct_xml = zin.read("[Content_Types].xml")

        doc_root = __import__("lxml.etree").etree.fromstring(document_xml)
        body = doc_root.find("w:body", ns)
        paras = body.findall("w:p", ns)
        existing_body_sect = body.find("w:sectPr", ns)
        base_sect = deepcopy(existing_body_sect) if existing_body_sect is not None else OxmlElement("w:sectPr")

        for para in paras:
            ppr = para.find("w:pPr", ns)
            if ppr is not None:
                sect = ppr.find("w:sectPr", ns)
                if sect is not None:
                    ppr.remove(sect)
        if existing_body_sect is not None:
            body.remove(existing_body_sect)

        def clean_sect(sect):
            for child in list(sect):
                if child.tag in {qn("w:footerReference"), qn("w:headerReference"), qn("w:pgNumType")}:
                    sect.remove(child)
            return sect

        def add_sect_to_para(idx: int, sect):
            ppr = paras[idx].find("w:pPr", ns)
            if ppr is None:
                ppr = OxmlElement("w:pPr")
                paras[idx].insert(0, ppr)
            ppr.append(sect)

        def with_footer(sect, rid: str, fmt: str):
            footer_ref = OxmlElement("w:footerReference")
            footer_ref.set(qn("w:type"), "default")
            footer_ref.set(qn("r:id"), rid)
            pg = OxmlElement("w:pgNumType")
            pg.set(qn("w:start"), "1")
            pg.set(qn("w:fmt"), fmt)
            sect.insert(0, footer_ref)
            sect.insert(1, pg)
            return sect

        cover_sect = clean_sect(deepcopy(base_sect))
        prelim_sect = with_footer(clean_sect(deepcopy(base_sect)), "rIdRomanFooterDraft3", "lowerRoman")
        main_sect = with_footer(clean_sect(deepcopy(base_sect)), "rIdArabicFooterDraft3", "decimal")

        add_sect_to_para(9, cover_sect)
        add_sect_to_para(60, prelim_sect)
        body.append(main_sect)

        rel_root = __import__("lxml.etree").etree.fromstring(rels_xml)
        existing_ids = {r.get("Id") for r in rel_root}
        for rid, target in [
            ("rIdRomanFooterDraft3", "footer_draft3_roman.xml"),
            ("rIdArabicFooterDraft3", "footer_draft3_arabic.xml"),
        ]:
            if rid not in existing_ids:
                rel = __import__("lxml.etree").etree.Element(f"{{{rel_ns}}}Relationship")
                rel.set("Id", rid)
                rel.set(
                    "Type",
                    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer",
                )
                rel.set("Target", target)
                rel_root.append(rel)

        ct_root = __import__("lxml.etree").etree.fromstring(ct_xml)
        existing_parts = {o.get("PartName") for o in ct_root}
        for part in ["/word/footer_draft3_roman.xml", "/word/footer_draft3_arabic.xml"]:
            if part not in existing_parts:
                override = __import__("lxml.etree").etree.Element(f"{{{ct_ns}}}Override")
                override.set("PartName", part)
                override.set(
                    "ContentType",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml",
                )
                ct_root.append(override)

        for item in zin.infolist():
            if item.filename in {
                "word/document.xml",
                "word/_rels/document.xml.rels",
                "[Content_Types].xml",
            }:
                continue
            zout.writestr(item, zin.read(item.filename))

        etree = __import__("lxml.etree").etree
        zout.writestr("word/document.xml", etree.tostring(doc_root, xml_declaration=True, encoding="UTF-8", standalone=True))
        zout.writestr("word/_rels/document.xml.rels", etree.tostring(rel_root, xml_declaration=True, encoding="UTF-8", standalone=True))
        zout.writestr("[Content_Types].xml", etree.tostring(ct_root, xml_declaration=True, encoding="UTF-8", standalone=True))
        zout.writestr("word/footer_draft3_roman.xml", footer_xml("i"))
        zout.writestr("word/footer_draft3_arabic.xml", footer_xml("1"))

    tmp.replace(path)


def write_revision_notes() -> None:
    NOTES.write_text(
        """# LiveCode Arena Draft 3 Revision Notes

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
""",
        encoding="utf-8",
    )


def main() -> None:
    shutil.copy2(SRC, OUT)
    doc = Document(str(OUT))
    patch_document_text(doc)
    doc.save(str(OUT))
    del doc
    patch_page_number_sections(OUT)
    write_revision_notes()


if __name__ == "__main__":
    main()
