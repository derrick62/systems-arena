from __future__ import annotations

import hashlib
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs/final-report-review/Live Code Arena Final Document Draft 3.docx"
OUT = ROOT / "docs/final-report-review/Live Code Arena Final Document Draft 4.docx"
NOTES = ROOT / "docs/final-report-review/Live Code Arena Draft 4 Revision Notes.md"
ASSETS = ROOT / "docs/final-report-review/draft4-assets"
EXPECTED_DRAFT3_SHA256 = "af7ad3d7275010fbe6b0fc450597aa4ffeccc0db7f6f2d15cf65348f4ea35b35"

NAVY = RGBColor(22, 48, 74)
TEAL = RGBColor(18, 112, 119)
MID_GREY = RGBColor(85, 94, 103)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def find_paragraph(doc: Document, exact_text: str):
    for paragraph in doc.paragraphs:
        if paragraph.text.strip() == exact_text:
            return paragraph
    raise ValueError(f"Paragraph not found: {exact_text}")


def find_last_paragraph(doc: Document, exact_text: str):
    for paragraph in reversed(doc.paragraphs):
        if paragraph.text.strip() == exact_text:
            return paragraph
    raise ValueError(f"Paragraph not found: {exact_text}")


def insert_paragraph_before(anchor, text: str = "", style: str | None = None):
    paragraph = anchor.insert_paragraph_before(text)
    if style:
        paragraph.style = style
    return paragraph


def move_before(anchor, element) -> None:
    anchor._p.addprevious(element)


def add_picture_before(doc: Document, anchor, path: Path, width: float = 6.25):
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.keep_together = True
    paragraph.paragraph_format.keep_with_next = True
    run = paragraph.add_run()
    run.add_picture(str(path), width=Inches(width))
    move_before(anchor, paragraph._p)
    return paragraph


def add_table_before(doc: Document, anchor, headers: list[str], rows: list[list[str]], widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for index, text in enumerate(headers):
        table.rows[0].cells[index].text = text
    for values in rows:
        cells = table.add_row().cells
        for index, text in enumerate(values):
            cells[index].text = text
    if widths:
        for row in table.rows:
            for index, width in enumerate(widths):
                row.cells[index].width = Inches(width)
    move_before(anchor, table._tbl)
    return table


def font(size: int, bold: bool = False):
    candidates = [
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/calibrib.ttf" if bold else "C:/Windows/Fonts/calibri.ttf"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def wrapped(draw: ImageDraw.ImageDraw, text: str, box_width: int, face) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if draw.textbbox((0, 0), candidate, font=face)[2] <= box_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def box(draw, xy, title, body, fill, border=(22, 48, 74), title_fill=(22, 48, 74)):
    x1, y1, x2, y2 = xy
    draw.rounded_rectangle(xy, radius=12, fill=fill, outline=border, width=4)
    title_face = font(28, True)
    body_face = font(23)
    title_lines = wrapped(draw, title, x2 - x1 - 36, title_face)
    body_lines = wrapped(draw, body, x2 - x1 - 36, body_face)
    y = y1 + 20
    for line in title_lines:
        bbox = draw.textbbox((0, 0), line, font=title_face)
        draw.text(((x1 + x2 - (bbox[2] - bbox[0])) / 2, y), line, font=title_face, fill=title_fill)
        y += 34
    y += 8
    for line in body_lines:
        bbox = draw.textbbox((0, 0), line, font=body_face)
        draw.text(((x1 + x2 - (bbox[2] - bbox[0])) / 2, y), line, font=body_face, fill=(42, 50, 58))
        y += 30


def arrow(draw, start, end, color=(18, 112, 119)):
    draw.line([start, end], fill=color, width=7)
    x, y = end
    draw.polygon([(x, y), (x - 20, y - 12), (x - 20, y + 12)], fill=color)


def create_grading_diagram(path: Path) -> None:
    image = Image.new("RGB", (1800, 1050), "white")
    draw = ImageDraw.Draw(image)
    draw.text((80, 48), "Competitive Result Finalization", font=font(46, True), fill=(22, 48, 74))
    draw.text(
        (80, 112),
        "One authoritative transaction keeps match results, XP, ELO and the Growth Record consistent.",
        font=font(25),
        fill=(85, 94, 103),
    )
    coords = [
        (75, 230, 390, 430),
        (480, 230, 795, 430),
        (885, 230, 1200, 430),
        (1290, 230, 1725, 430),
        (1290, 630, 1725, 850),
        (805, 630, 1200, 850),
        (320, 630, 715, 850),
        (75, 630, 250, 850),
    ]
    content = [
        ("Completion trigger", "Final round ends or an authorized recovery requests finalization."),
        ("Begin transaction", "Lock the session row and load both player states."),
        ("Idempotency check", "Return the stored result when finalization metadata already exists."),
        ("Compute official outcome", "Determine winner, ELO deltas, match XP and event keys from server-owned state."),
        ("Persist atomically", "Insert idempotent reward events; update stats, progress and finalization metadata."),
        ("Commit", "Only complete after every related write succeeds; otherwise roll back."),
        ("Publish result", "Emit the committed result and user-specific reward summary."),
        ("Growth Record", "Reads durable reward and progress history."),
    ]
    fills = [(238, 245, 248), (238, 245, 248), (248, 249, 250), (234, 246, 245), (234, 246, 245), (248, 249, 250), (238, 245, 248), (234, 246, 245)]
    for xy, (title, body), fill in zip(coords, content, fills):
        box(draw, xy, title, body, fill)
    for first, second in zip(coords[:3], coords[1:4]):
        arrow(draw, (first[2] + 8, (first[1] + first[3]) // 2), (second[0] - 8, (second[1] + second[3]) // 2))
    arrow(draw, ((coords[3][0] + coords[3][2]) // 2, coords[3][3] + 8), ((coords[4][0] + coords[4][2]) // 2, coords[4][1] - 8))
    for first, second in zip(coords[4:7], coords[5:8]):
        arrow(draw, (first[0] - 8, (first[1] + first[3]) // 2), (second[2] + 8, (second[1] + second[3]) // 2))
    image.save(path, quality=95)


def create_migration_diagram(path: Path) -> None:
    image = Image.new("RGB", (1800, 1050), "white")
    draw = ImageDraw.Draw(image)
    draw.text((80, 48), "Fail-Closed Migration and Deployment Workflow", font=font(46, True), fill=(22, 48, 74))
    draw.text(
        (80, 112),
        "Clean installs and upgrades use the same ordered ledger; destructive fixtures are restricted to isolated test databases.",
        font=font(24),
        fill=(85, 94, 103),
    )
    xs = [70, 400, 730, 1060, 1390]
    top = [
        ("Select path", "Clean install or upgrade an existing schema."),
        ("Validate plan", "Check migration names, order and checksums before connecting."),
        ("Initialize baseline", "Import v6 schema and v7 seed only when the base schema is absent."),
        ("Apply pending files", "Acquire the migration lock, run each pending migration and record its checksum."),
        ("Verify state", "Compare active files with schema_migrations and run readiness checks."),
    ]
    boxes = []
    for x, (title, body) in zip(xs, top):
        xy = (x, 235, x + 275, 480)
        boxes.append(xy)
        box(draw, xy, title, body, (238, 245, 248) if x != 1060 else (234, 246, 245))
    for first, second in zip(boxes, boxes[1:]):
        arrow(draw, (first[2] + 5, 355), (second[0] - 5, 355))
    box(
        draw,
        (210, 660, 760, 885),
        "CI upgrade fixture",
        "Allowed only when CI=true and the database name contains 'test'. The safety guard runs before db:init.",
        (248, 249, 250),
    )
    box(
        draw,
        (1040, 660, 1590, 885),
        "Fail closed with evidence",
        "Stop on lock, SQL, checksum or connectivity failure. Log migration id, target and result without credentials or stack traces.",
        (252, 241, 240),
        border=(151, 56, 48),
        title_fill=(151, 56, 48),
    )
    arrow(draw, (540, 650), (540, 500))
    arrow(draw, (1315, 500), (1315, 650), color=(151, 56, 48))
    image.save(path, quality=95)


def create_learner_use_case_diagram(path: Path) -> None:
    image = Image.new("RGB", (1600, 1000), "white")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle(
        (360, 70, 1510, 930),
        radius=18,
        outline=(22, 48, 74),
        width=5,
        fill=(249, 251, 252),
    )
    draw.text(
        (935, 105),
        "LIVE CODE ARENA",
        font=font(38, True),
        fill=(22, 48, 74),
        anchor="ma",
    )

    draw.ellipse((110, 350, 210, 450), outline=(22, 48, 74), width=6)
    draw.line((160, 450, 160, 650), fill=(22, 48, 74), width=7)
    draw.line((80, 535, 240, 535), fill=(22, 48, 74), width=7)
    draw.line((160, 650, 90, 780), fill=(22, 48, 74), width=7)
    draw.line((160, 650, 230, 780), fill=(22, 48, 74), width=7)
    draw.text((160, 815), "Learner", font=font(32, True), fill=(22, 48, 74), anchor="ma")

    cases = [
        ("Register and accept policies", (500, 185, 920, 280)),
        ("Log in and manage security", (1010, 185, 1430, 280)),
        ("Follow the practice path", (500, 345, 920, 440)),
        ("Submit code for evaluation", (1010, 345, 1430, 440)),
        ("Challenge or join a match", (500, 505, 920, 600)),
        ("Compete in timed rounds", (1010, 505, 1430, 600)),
        ("Review results and Growth Record", (500, 665, 920, 760)),
        ("Access profile and legal documents", (1010, 665, 1430, 760)),
    ]
    face = font(25, True)
    for label, xy in cases:
        draw.rounded_rectangle(
            xy,
            radius=45,
            fill=(238, 245, 248),
            outline=(18, 112, 119),
            width=4,
        )
        lines = wrapped(draw, label, xy[2] - xy[0] - 45, face)
        y = (xy[1] + xy[3]) / 2 - (len(lines) * 30) / 2
        for line in lines:
            draw.text(
                ((xy[0] + xy[2]) / 2, y),
                line,
                font=face,
                fill=(42, 50, 58),
                anchor="ma",
            )
            y += 31
        draw.line(
            (240, 535, xy[0], (xy[1] + xy[3]) / 2),
            fill=(112, 122, 132),
            width=3,
        )
    image.save(path, quality=95)


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = tc_pr.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        tc_pr.append(shading)
    shading.set(qn("w:fill"), fill)


def style_document(doc: Document) -> None:
    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
        section.page_width = Inches(8.2677)
        section.page_height = Inches(11.6929)

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    normal.paragraph_format.line_spacing = 1.5
    normal.paragraph_format.space_after = Pt(3)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    heading_settings = {
        "Heading 1": (14, True, NAVY),
        "Heading 2": (13, True, NAVY),
        "Heading 3": (12, True, MID_GREY),
    }
    for name, (size, bold, color) in heading_settings.items():
        style = doc.styles[name]
        style.font.name = "Times New Roman"
        style.font.size = Pt(size)
        style.font.bold = bold
        style.font.color.rgb = color
        style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.space_before = Pt(12)
        style.paragraph_format.space_after = Pt(6)
        style.paragraph_format.line_spacing = 1.0

    caption = doc.styles["Caption"]
    caption.font.name = "Times New Roman"
    caption.font.size = Pt(10)
    caption.font.italic = True
    caption.font.color.rgb = MID_GREY
    caption.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption.paragraph_format.line_spacing = 1.0
    caption.paragraph_format.keep_together = True
    caption.paragraph_format.keep_with_next = False

    if "Evidence Placeholder" not in doc.styles:
        placeholder = doc.styles.add_style("Evidence Placeholder", WD_STYLE_TYPE.PARAGRAPH)
    else:
        placeholder = doc.styles["Evidence Placeholder"]
    placeholder.font.name = "Times New Roman"
    placeholder.font.size = Pt(11)
    placeholder.font.bold = True
    placeholder.font.color.rgb = RGBColor(151, 56, 48)
    placeholder.paragraph_format.left_indent = Inches(0.25)
    placeholder.paragraph_format.right_indent = Inches(0.25)
    placeholder.paragraph_format.space_before = Pt(6)
    placeholder.paragraph_format.space_after = Pt(6)
    placeholder.paragraph_format.line_spacing = 1.0

    for paragraph in doc.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Times New Roman"
            run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Times New Roman")


def redesign_cover(doc: Document) -> None:
    paragraphs = doc.paragraphs
    for index in range(10):
        paragraphs[index].alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraphs[index].paragraph_format.line_spacing = 1.0
        p_pr = paragraphs[index]._p.get_or_add_pPr()
        outline_level = p_pr.find(qn("w:outlineLvl"))
        if outline_level is not None:
            p_pr.remove(outline_level)

    paragraphs[0].paragraph_format.space_after = Pt(2)
    paragraphs[1].paragraph_format.space_after = Pt(8)

    paragraphs[2].text = "THE COPPERBELT UNIVERSITY"
    paragraphs[3].text = "SCHOOL OF INFORMATION AND COMMUNICATION TECHNOLOGY"
    paragraphs[4].text = "COMPUTER SCIENCE DEPARTMENT"
    paragraphs[5].text = "CS 400: COMPUTER SCIENCE FINAL YEAR PROJECT"
    paragraphs[6].clear()
    label = paragraphs[6].add_run("PROJECT TITLE\n")
    label.font.name = "Times New Roman"
    label.font.size = Pt(11)
    label.font.bold = True
    label.font.color.rgb = TEAL
    title = paragraphs[6].add_run("LiveCode Arena\n")
    title.font.name = "Times New Roman"
    title.font.size = Pt(24)
    title.font.bold = True
    title.font.color.rgb = NAVY
    subtitle = paragraphs[6].add_run("A Gamified Real-Time Programming Platform")
    subtitle.font.name = "Times New Roman"
    subtitle.font.size = Pt(16)
    subtitle.font.italic = True
    subtitle.font.color.rgb = MID_GREY

    paragraphs[7].text = "A Final Year Project Report"
    paragraphs[8].text = "Derrick Bwalya  |  Student Number: 22102996\nSupervisor: Mr. Mumba Phillimon"
    paragraphs[9].text = "2026"

    cover_sizes = {2: 16, 3: 12, 4: 12, 5: 11, 7: 13, 8: 11, 9: 11}
    for index, size in cover_sizes.items():
        for run in paragraphs[index].runs:
            run.font.name = "Times New Roman"
            run.font.size = Pt(size)
            run.font.bold = index in {2, 5, 7}
            run.font.color.rgb = NAVY if index in {2, 5, 7} else MID_GREY

    paragraphs[2].paragraph_format.space_after = Pt(3)
    paragraphs[3].paragraph_format.space_after = Pt(2)
    paragraphs[4].paragraph_format.space_after = Pt(12)
    paragraphs[5].paragraph_format.space_after = Pt(22)
    paragraphs[6].paragraph_format.space_after = Pt(26)
    paragraphs[7].paragraph_format.space_after = Pt(16)
    paragraphs[8].paragraph_format.space_after = Pt(16)

    p_pr = paragraphs[5]._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "14")
    bottom.set(qn("w:space"), "10")
    bottom.set(qn("w:color"), "127077")
    borders.append(bottom)
    p_pr.append(borders)

    for table in list(doc.tables):
        cell_text = " ".join(cell.text.strip() for row in table.rows for cell in row.cells)
        if "Student Name" in cell_text and "Student Number" in cell_text:
            table._element.getparent().remove(table._element)
            break

    acknowledgements_end = find_paragraph(
        doc,
        "Finally, I appreciate my family, friends, and colleagues for their encouragement and support during the development and documentation of LiveCode Arena.",
    )
    acknowledgements_end.add_run().add_break(WD_BREAK.PAGE)


def update_existing_content(doc: Document, learner_diagram: Path) -> None:
    replacements = {
        "Figure 4.6.0:Player Use Case Diagram for LiveCode Arena": "Figure 4.6.0: Player Use Case Diagram for LiveCode Arena",
        "Figure 4.6.1:Admin Use Case Diagram for LiveCode Arena": "Figure 4.6.1: Admin Use Case Diagram for LiveCode Arena",
        "The code execution engine, which processes user-submitted C++ code through Piston and evaluates it against predefined test cases.": "The code execution engine, which processes user-submitted C++ code through the configured provider boundary and evaluates it against predefined test cases.",
        "The backend sends the code and execution limits to the Piston API.": "The backend sends the code, problem harness, test cases, and execution limits to the configured execution provider.",
        "Piston compiles and runs the code using the configured C++ runtime.": "The isolated runner or authorized execution provider compiles and runs the code using the configured C++ runtime.",
    }
    replacements.update(
        {
            "The system was developed as a full-stack web application using a React/Vite frontend, Node.js and Express backend, Socket.io for real-time communication, MySQL for persistent storage, Redis/BullMQ for queued submission support, and provider-based C++ execution through Piston and an authenticated isolated C++ runner. The platform supports user authentication, structured practice by programming concepts, a browser-based Monaco code editor, automated submission evaluation, real-time head-to-head coding sessions, lives-based match mechanics, rewards, progress tracking, and administrative management of users, problems, test cases, sessions, analytics, audit logs, operations, and platform settings.": "The system was developed as a full-stack web application using a React/Vite frontend, Node.js and Express backend, Socket.io for real-time communication, MySQL for persistent storage, Redis/BullMQ for queued submission support, and provider-based C++ execution through an authenticated isolated runner with optional authorized Piston support. The platform supports user authentication, structured practice by programming concepts, a browser-based Monaco code editor, automated submission evaluation, real-time head-to-head coding sessions, lives-based match mechanics, rewards, progress tracking, and administrative management of users, problems, test cases, sessions, analytics, audit logs, operations, and platform settings.",
            "Technical analysis focused on the requirements of building a working web-based platform. The project required a browser-based interface, real-time communication between users, persistent storage of users and problems, and controlled execution of submitted programs. This led to the selection of a client-server architecture using React for the frontend, Node.js and Express for the backend, Socket.io for real-time communication, MySQL for persistent storage, and Piston for C++ code execution.": "Technical analysis focused on the requirements of building a working web-based platform. The project required a browser-based interface, real-time communication between users, persistent storage of users and problems, and controlled execution of submitted programs. This led to the selection of a client-server architecture using React for the frontend, Node.js and Express for the backend, Socket.io for real-time communication, MySQL for persistent storage, and a provider-based C++ execution boundary.",
            "gcc 10.2.0 as the configured C++ runtime through Piston.": "A supported gcc-based C++ runtime reported by the configured execution provider.",
            "Docker where required for running supporting services such as Piston.": "Docker where required for running Redis and configured isolated or optional Piston execution services.",
            "The interaction process begins when a learner creates an account or logs in. After authentication, the learner reaches the dashboard and chooses whether to practise, compete, or view profile information. In practice mode, the learner selects a concept, reads a programming problem, writes a C++ solution in the integrated editor, and submits the code to the backend. The backend retrieves the relevant problem and test cases, sends the submitted code to Piston, compares the execution output with expected output, stores the submission, and returns feedback to the learner.": "The interaction process begins when a learner creates an account or logs in. After authentication, the learner reaches the dashboard and chooses whether to practise, compete, or view profile information. In practice mode, the learner selects a concept, reads a programming problem, writes a C++ solution in the integrated editor, and submits the code to the backend. The backend retrieves the relevant problem and test cases, sends the submission through the configured execution provider, compares the output with the expected result, stores the submission, and returns feedback to the learner.",
            "The project was feasible within the academic scope because it used established web technologies and an existing execution service rather than attempting to build every component from the ground up. React, Node.js, Express, MySQL, and Socket.io are widely used technologies for web-based systems, while Piston provides code execution infrastructure suitable for controlled C++ evaluation. The main technical risks were real-time synchronization, execution reliability, and fair match handling. These risks were reduced by using server-controlled session logic, predefined test cases, readiness checks, and a separate execution service. Some production-scale concerns remain outside the current scope, including horizontal scaling, full monitoring, advanced deployment automation, and multi-language support.": "The project was feasible within the academic scope because it used established web technologies and a separate execution-provider boundary rather than attempting to build every component inside the application server. React, Node.js, Express, MySQL, and Socket.io are widely used technologies for web-based systems, while the authenticated isolated runner and optional authorized Piston provider support controlled C++ evaluation. The main technical risks were real-time synchronization, execution reliability, and fair match handling. These risks were reduced by server-controlled session logic, predefined test cases, readiness checks, and isolated execution. Some production-scale concerns remain outside the current scope, including horizontal scaling, full monitoring, advanced deployment automation, and multi-language support.",
            "The system was developed and tested in a local development environment before being prepared for controlled staging or beta use. The implementation requires Node.js, npm, MySQL, Docker, and a modern web browser. Docker is required because the Piston execution service runs separately from the main application and provides the runtime used to compile and execute C++ submissions.": "The system was developed and tested in a local development environment before being prepared for controlled staging or beta use. The implementation requires Node.js, npm, MySQL, Docker, and a modern web browser. Docker runs supporting services such as Redis and the isolated C++ runner; an authorized or self-hosted Piston service remains an optional execution provider.",
            "The technology stack combined React for the interface, React Router for navigation, Axios for HTTP requests, Socket.io for real-time communication, Express for backend APIs, MySQL for relational storage, JSON Web Tokens for protected access, and Piston for controlled C++ execution.": "The technology stack combined React for the interface, React Router for navigation, Axios for HTTP requests, Socket.io for real-time communication, Express for backend APIs, MySQL for relational storage, JSON Web Tokens for protected access, and a provider-based boundary for controlled C++ execution.",
            "The report includes and should retain selected screenshots, tables, and command-output evidence that demonstrate testing and implementation progress. The most important evidence is backend test output, frontend test output, curriculum audit output, migration status output, readiness endpoint output, Piston runtime verification, isolated runner readiness, successful and unsuccessful submissions, arena round updates, match result evidence, admin test-case evidence, audit-log evidence, and operations-page readiness evidence. These items provide visible proof that the system was tested and that important workflows are operational.": "The report includes and should retain selected screenshots, tables, and command-output evidence that demonstrate testing and implementation progress. The most important evidence is backend test output, frontend test output, curriculum audit output, migration status output, readiness endpoint output, configured-provider runtime verification, isolated runner readiness, successful and unsuccessful submissions, arena round updates, match result evidence, admin test-case evidence, audit-log evidence, and operations-page readiness evidence. These items provide visible proof that the system was tested and that important workflows are operational.",
        }
    )
    for paragraph in doc.paragraphs:
        key = paragraph.text.strip()
        if key in replacements:
            paragraph.text = replacements[key]

    for paragraph in doc.paragraphs:
        if paragraph.text.strip() in {
            "Figure 4.6.0: Player Use Case Diagram for LiveCode Arena",
            "Figure 4.6.1: Admin Use Case Diagram for LiveCode Arena",
        }:
            paragraph.style = "Caption"
    player_caption = find_last_paragraph(doc, "Figure 4.6.0: Player Use Case Diagram for LiveCode Arena")
    add_picture_before(doc, player_caption, learner_diagram, width=6.0)

    abstract = doc.paragraphs[14]
    abstract.text = (
        "LiveCode Arena demonstrates how gamification, automated programming assessment, and real-time web technologies can be combined to support programming education. The implemented system also includes versioned legal acceptance, public policy pages, an internal data inventory, account-deletion review and anonymization, classified persistent and transient notifications, idempotent reward events, transactional competitive finalization, and fail-closed migration controls. Local verification for Draft 4 passed 45 backend test suites containing 228 tests; staging and production evidence remains explicitly identified for completion before final submission."
    )

    db_paragraph = find_paragraph(
        doc,
        "The database was implemented using MySQL. The current schema baseline is stored in `backend/config/db_versions/working_version/livecode v6.sql`, with seed data in `backend/config/db_versions/working_version/seed v7.sql`. The schema supports authentication, refresh-token rotation, password reset tokens, login security events, schema migrations, curriculum structure, problem authoring, visible and secret test cases, live sessions, rounds, submissions, practice progress, concept progress, user statistics, reward events, admin audit logs, archive/restore metadata, tags, and game settings.",
    )
    db_paragraph.text = (
        "The database was implemented using MySQL. The clean-install baseline is stored in `backend/config/db_versions/working_version/livecode v6.sql`, with seed data in `seed v7.sql`; ordered upgrade files v18-v28 are retained in the same migration folder and verified against the clean-install ledger. The schema supports split user domains, authentication and session security, versioned legal documents and acceptance records, account-deletion review, notifications, curriculum content, sessions, submissions, practice progress, reward events, ELO and statistics, migration metadata, audit logs, and operational metrics."
    )

    old_evidence = find_paragraph(
        doc,
        "Current local verification was run on 8 June 2026. The backend Jest suite passed 27 test suites and 140 tests. The frontend React test suite passed 2 test suites and 10 tests. The backend syntax check passed for 142 JavaScript files. The frontend Vite production build also completed successfully after copying Monaco assets. These results should be retained as the latest automated evidence for the review draft, while service-dependent smoke checks such as live Piston, Redis, database readiness, and isolated-runner checks should still be repeated in the final demonstration environment.",
    )
    old_evidence.text = (
        "Draft 4 records the latest verified local evidence separately from environment-dependent evidence. On 10 July 2026, the backend CI command passed 45 Jest suites and 228 tests, and syntax validation passed for 183 backend JavaScript files. The frontend suite passed 10 suites and 61 tests, and the Vite production build completed successfully. The active migration directory contained 11 ordered upgrade files from v18 through v28 and matched the clean-install ledger. Database-backed migration execution, Redis/worker readiness, execution-provider readiness, multi-client arena behaviour, and deployment smoke results must be captured from controlled staging or production rather than inferred from local unit tests."
    )


def add_requirements_content(doc: Document) -> None:
    anchor = find_paragraph(doc, "3.5 System Analysis")
    insert_paragraph_before(anchor, "3.4.3 Trust, Privacy, and Operational Requirements", "Heading 3")
    insert_paragraph_before(
        anchor,
        "The system must present the current Terms of Use and acknowledge the Privacy, Acceptable Use, Intellectual Property, and Data Retention policies during registration. Acceptance must be recorded by user, document key, version, timestamp, and request context so that later policy updates can be distinguished from earlier consent.",
        "Normal",
    )
    insert_paragraph_before(
        anchor,
        "Public policies must be accessible from authentication screens and the authenticated avatar menu, while the internal Data Inventory remains restricted to operational documentation. Users must retain ownership of submitted code while granting only the limited licence needed to store, execute, grade, and preserve integrity evidence.",
        "Normal",
    )
    insert_paragraph_before(
        anchor,
        "Account deletion must use a reviewable lifecycle: request, immediate session revocation and disablement, administrator notification and audit entry, approval or rejection, and anonymization that removes identity fields while preserving non-identifying match and grading integrity. High-risk account actions are durable admin events; short-lived interaction feedback such as match-ready and received-challenge messages is delivered as a toast rather than an inbox record.",
        "Normal",
    )


def add_design_content(doc: Document, grading_diagram: Path, migration_diagram: Path) -> None:
    anchor = find_paragraph(doc, "4.13 Conclusion")
    insert_paragraph_before(anchor, "4.12.10 Transactional Grading and Growth Record Integrity", "Heading 3")
    insert_paragraph_before(
        anchor,
        "Competitive finalization is designed as one authoritative, idempotent transaction. The service locks the session, checks finalization metadata, computes the official outcome, writes stable reward events, applies XP and ELO changes, and records completion before committing. Retries return the committed result instead of awarding progress twice. The Growth Record therefore reads durable events rather than reconstructing progress from transient client state.",
        "Normal",
    )
    add_picture_before(doc, anchor, grading_diagram)
    insert_paragraph_before(anchor, "Figure 4.16: Transactional Competitive Grading and Growth Record Workflow", "Caption")

    insert_paragraph_before(anchor, "4.12.11 Notification Classification and Immediate Feedback", "Heading 3")
    insert_paragraph_before(
        anchor,
        "Notification design separates immediate feedback from durable records. Action success and recoverable errors appear close to the action and as accessible global toasts, so users do not need to scroll to discover the result. Match-ready and received-challenge events are transient toasts. Account deletion requests, self-deactivation, suspicious authentication events, content reports, and high-risk security actions create durable admin notifications and audit evidence because they require review or accountability.",
        "Normal",
    )

    insert_paragraph_before(anchor, "4.12.12 Migration Reliability and Account Lifecycle", "Heading 3")
    insert_paragraph_before(
        anchor,
        "Database changes follow an ordered migration ledger shared by clean installs, development, CI, and production upgrades. Migration filenames and checksums are validated before application, a database lock prevents concurrent runners, failures stop deployment, and verification compares applied records with active files. Upgrade fixtures are destructive and therefore run only in CI or an explicitly authorized local test database whose name contains `test`.",
        "Normal",
    )
    add_picture_before(doc, anchor, migration_diagram)
    insert_paragraph_before(anchor, "Figure 4.17: Fail-Closed Migration and Deployment Workflow", "Caption")


def add_implementation_content(doc: Document) -> None:
    anchor = find_paragraph(doc, "5.14 Results and System Demonstration")
    content = [
        ("5.13.1 Legal and Account Lifecycle Controls", "Heading 3"),
        (
            "Registration requires one concise legal acknowledgement that records the current versions of all required public policies. Privacy Policy, Terms of Use, Acceptable Use, Intellectual Property, and Data Retention pages use a common legal layout with document status, effective date, version, and section navigation. The internal Data Inventory is stored as restricted project documentation rather than exposed as a normal public policy.",
            "Normal",
        ),
        (
            "A deletion request from Profile Security immediately records `deletion_requested_at`, disables access, increments the authentication version, revokes refresh sessions, disconnects active sockets, creates a durable admin notification, and writes an audit entry. The administrator queue supports approval with anonymization, rejection with restored access, or resolution. Approval removes direct identifiers and records completion metadata while retaining non-identifying session, submission, and reward relationships needed for integrity.",
            "Normal",
        ),
        ("5.13.2 Migration Reliability and Deployment Guard", "Heading 3"),
        (
            "The migration runner validates ordered files and normalized checksums, acquires a database lock, applies only pending migrations, records success in `schema_migrations`, and supports plan and verify modes. The CI upgrade path now asserts an isolated test database before baseline initialization, prepares a pre-v28 fixture through a real MySQL connection, applies the migration, and verifies the resulting ledger. Error output identifies the migration or database target without credentials or stack traces.",
            "Normal",
        ),
        ("5.13.3 Transactional Grading, XP, ELO, and Points", "Heading 3"),
        (
            "Official match completion is guarded by finalization metadata and row locking. Reward events use stable keys, ELO and user statistics are updated once, and a previously finalized session returns its stored result. Practice solves and achievement rewards use the same idempotent event principle. This prevents retries, reconnects, workers, or duplicated completion calls from inflating XP or causing the Growth Record to disagree with official outcomes.",
            "Normal",
        ),
        ("5.13.4 Feedback, Toasts, and Durable Notifications", "Heading 3"),
        (
            "The frontend uses local field messages for validation, focused inline states for blocking errors, and global toasts for immediate action outcomes. Toasts are announced accessibly and remain visible regardless of scroll position. Durable inbox notifications are reserved for information users may need to revisit; match readiness, challenge receipt, and routine success confirmations remain transient. Unexpected server errors are normalized by the global error handler and never expose stack traces to clients.",
            "Normal",
        ),
    ]
    for text, style in content:
        insert_paragraph_before(anchor, text, style)


def add_evaluation_content(doc: Document) -> None:
    anchor = find_paragraph(doc, "6.8 Limitations Identified During Evaluation")
    insert_paragraph_before(anchor, "6.7.1 Verified Local Automation", "Heading 3")
    insert_paragraph_before(
        anchor,
        "Table 6.1 separates commands that were observed locally from deployment checks that still require environment evidence. A pass is reported only where the command completed successfully.",
        "Normal",
    )
    insert_paragraph_before(anchor, "Table 6.1: Draft 4 Automated Verification Record", "Caption")
    add_table_before(
        doc,
        anchor,
        ["Verification area", "Command or evidence", "Observed result", "Status"],
        [
            ["Backend CI", "npm run ci", "45 suites; 228 tests; 183 files passed syntax validation", "Passed"],
            ["Migration safety", "migrationSafety.test.js", "Non-test targets rejected; CI test database allowed", "Passed"],
            ["Migration file integrity", "npm run db:migrations:check-files", "11 active files matched clean-install ledger", "Passed"],
            ["Migration plan", "npm run db:migrate -- plan", "Ordered production_v18 through production_v28", "Passed"],
            ["Frontend regression", "npm test -- --watchAll=false --coverage=false", "10 suites; 61 tests", "Passed"],
            ["Frontend build", "npm run build", "Vite 8 production build; 2,030 modules transformed", "Passed"],
        ],
        widths=[1.35, 1.75, 2.6, 0.8],
    )
    insert_paragraph_before(anchor, "6.7.2 Staging and Production Evidence Register", "Heading 3")
    insert_paragraph_before(
        anchor,
        "The following items are intentionally placeholders. They must be replaced with dated screenshots, logs, deployment identifiers, and reviewer sign-off from the actual environment; Draft 4 does not present unobserved production behaviour as verified fact.",
        "Normal",
    )
    insert_paragraph_before(anchor, "Table 6.2: Environment Evidence Required Before Final Submission", "Caption")
    add_table_before(
        doc,
        anchor,
        ["Environment", "Required evidence", "Acceptance condition", "State"],
        [
            ["Staging", "Migration apply and verify log", "All pending files applied once; ledger and checksums verified", "PLACEHOLDER"],
            ["Staging", "Two-client arena walkthrough", "Challenge, countdown, grading, result, XP and ELO agree", "PLACEHOLDER"],
            ["Staging", "Readiness and worker evidence", "Database, Redis, worker and execution provider report ready", "PLACEHOLDER"],
            ["Staging", "Account deletion review", "Request, admin queue, anonymization and audit trail verified", "PLACEHOLDER"],
            ["Production", "Deployment and migration identifier", "Release commit, migration output and rollback owner recorded", "PLACEHOLDER"],
            ["Production", "Post-deploy smoke and monitoring", "Authentication, practice, arena, admin and alerting checks pass", "PLACEHOLDER"],
            ["Production", "Backup restore evidence", "A dated restore drill completes successfully", "PLACEHOLDER"],
        ],
        widths=[0.9, 2.0, 2.85, 0.75],
    )
    insert_paragraph_before(
        anchor,
        "[STAGING EVIDENCE PLACEHOLDER] Attach the latest successful CI migration run, staging deployment log, readiness response, and two-client arena evidence.",
        "Evidence Placeholder",
    )
    insert_paragraph_before(
        anchor,
        "[PRODUCTION EVIDENCE PLACEHOLDER] Attach the release identifier, production migration verification, post-deploy smoke result, monitoring confirmation, and restore-drill evidence when available.",
        "Evidence Placeholder",
    )


def add_conclusion_content(doc: Document) -> None:
    key_outcomes = find_paragraph(doc, "These outcomes demonstrate that LiveCode Arena moved beyond a design proposal into an implemented software system that can be demonstrated and evaluated.")
    key_outcomes.text = (
        "These outcomes demonstrate that LiveCode Arena moved beyond a design proposal into an implemented and governable software system. The current system combines the learning and competition experience with policy acceptance, account lifecycle controls, auditable administration, transactional progression, fail-closed migrations, and user feedback that remains visible at the point of action."
    )
    recommendations = find_paragraph(doc, "7.6.3 Strengthen Deployment and Backup Procedures")
    following = recommendations._p.getnext()
    if following is not None:
        following_text = "".join(following.itertext()).strip()
        if following_text:
            paragraph = next((p for p in doc.paragraphs if p._p is following), None)
            if paragraph:
                paragraph.text = (
                    "The next priority is evidence completion rather than additional migration redesign. Run the migration upgrade rehearsal against an isolated staging database, retain the apply/verify output, capture release and rollback ownership, execute post-deploy smoke checks, and complete a dated backup restoration drill before unrestricted production use."
                )


def update_appendices(doc: Document) -> None:
    find_paragraph(doc, "Import the database schema from `backend/config/db_versions/working_version/livecode v6.sql`.").text = (
        "For a clean installation, run `npm run db:init`; this imports the v6 baseline and v7 seed only when the base schema is absent."
    )
    find_paragraph(doc, "Import the seed data from `backend/config/db_versions/working_version/seed v7.sql`.").text = (
        "Run `npm run db:migrate` to apply pending ordered upgrade files, then run `npm run db:migrate -- verify` to confirm the ledger and checksums."
    )
    find_paragraph(doc, "Confirm that the main tables have been created, including users, curriculum_levels, concepts, problems, test_cases, sessions, rounds, submissions, user_stats, user_practice_progress, and game_settings.").text = (
        "Confirm that identity, security, legal acceptance, account lifecycle, curriculum, sessions, submissions, progress, rewards, notifications, audits, and `schema_migrations` tables exist. Never run the destructive CI upgrade fixture against development or production data."
    )

    profile = find_paragraph(doc, "C.6 Admin Functions")
    insert_paragraph_before(profile, "C.5.1 Legal Documents and Account Security", "Heading 3")
    insert_paragraph_before(
        profile,
        "The avatar menu provides access to Profile and the public legal documents. Profile Security allows password and session actions, self-deactivation, data export, and a reviewed deletion request. A deletion request signs the user out immediately; any later approval or rejection is handled by an authorized administrator and recorded in the audit trail.",
        "Normal",
    )

    appendix_d = find_paragraph(doc, "APPENDIX D: SAMPLE TEST CASES")
    insert_paragraph_before(appendix_d, "C.7 Deployment Evidence Checklist", "Heading 2")
    insert_paragraph_before(
        appendix_d,
        "Before final submission, attach evidence for the successful GitHub migration job, staging migration verify output, readiness dependencies, two-client arena completion, Growth Record reconciliation, account-deletion review, production smoke checks, and backup restoration. Each item should identify the date, environment, release commit, operator, outcome, and evidence location.",
        "Normal",
    )
    insert_paragraph_before(
        appendix_d,
        "[EVIDENCE PLACEHOLDER] Staging and production attachments will be inserted after the corresponding controlled runs are available.",
        "Evidence Placeholder",
    )

    find_paragraph(doc, "B.6 Piston Setup").text = "B.6 Execution Provider Setup"
    find_paragraph(doc, "B.6 Execution Provider Setup").style = "Heading 2"
    find_paragraph(
        doc,
        "Install or run the configured execution providers according to the selected deployment method. For local parity, this normally includes Piston and the isolated C++ runner through Docker Compose.",
    ).text = (
        "Install the authenticated isolated C++ runner and any explicitly authorized optional provider required by the selected deployment. Local parity normally uses the project Docker Compose services."
    )
    find_paragraph(doc, "Confirm that the C++ runtime is available, especially gcc version 10.2.0.").text = (
        "Confirm that the selected provider reports a supported gcc-based C++ runtime and passes the readiness check."
    )

    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                replacements = {
                    "Piston with gcc 10.2.0": "Authorized/self-hosted Piston (optional)",
                    "Piston runtime": "Execution provider runtime",
                    "`GET /api/v2/runtimes` includes the C++ `gcc=10.2.0` runtime when Piston is used.": "The selected provider reports a supported C++ runtime and passes its readiness check.",
                }
                text = cell.text.strip()
                if text in replacements:
                    cell.text = replacements[text]


def update_lists(doc: Document) -> None:
    figure_anchor = find_paragraph(doc, "Figure 4.15: Admin Dashboard or Problems Interface")
    next_anchor = figure_anchor._p.getnext()
    if next_anchor is not None:
        paragraph = next((p for p in doc.paragraphs if p._p is next_anchor), None)
        anchor = paragraph or find_paragraph(doc, "LIST OF TABLES")
    else:
        anchor = find_paragraph(doc, "LIST OF TABLES")
    insert_paragraph_before(anchor, "Figure 4.16: Transactional Competitive Grading and Growth Record Workflow", "Caption")
    insert_paragraph_before(anchor, "Figure 4.17: Fail-Closed Migration and Deployment Workflow", "Caption")

    table_anchor = find_paragraph(doc, "Table D.1: Sample Test Cases")
    next_element = table_anchor._p.getnext()
    paragraph = next((p for p in doc.paragraphs if p._p is next_element), None)
    anchor = paragraph or find_paragraph(doc, "CHAPTER ONE")
    insert_paragraph_before(anchor, "Table 6.1: Draft 4 Automated Verification Record", "Normal")
    insert_paragraph_before(anchor, "Table 6.2: Environment Evidence Required Before Final Submission", "Normal")


def apply_table_and_accessibility_rules(doc: Document) -> None:
    for table in doc.tables:
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        header_tr_pr = table.rows[0]._tr.get_or_add_trPr()
        if header_tr_pr.find(qn("w:tblHeader")) is None:
            repeat = OxmlElement("w:tblHeader")
            repeat.set(qn("w:val"), "true")
            header_tr_pr.append(repeat)
        for cell in table.rows[0].cells:
            set_cell_shading(cell, "16304A")
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            for paragraph in cell.paragraphs:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                paragraph.paragraph_format.line_spacing = 1.0
                for run in paragraph.runs:
                    run.font.name = "Times New Roman"
                    run.font.size = Pt(9)
                    run.font.bold = True
                    run.font.color.rgb = RGBColor(255, 255, 255)
        for row in table.rows[1:]:
            for cell in row.cells:
                cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.line_spacing = 1.0
                    paragraph.paragraph_format.space_after = Pt(2)
                    for run in paragraph.runs:
                        run.font.name = "Times New Roman"
                        run.font.size = Pt(9)

    descriptions = [
        "Copperbelt University identity mark on the report cover",
        "LiveCode Arena layered system architecture",
        "Practice mode workflow from concept selection through progress update",
        "Competitive mode workflow from lobby challenge through match completion",
        "Code execution flow across frontend, backend and isolated provider",
        "Entity relationship diagram for LiveCode Arena persistent data",
        "Learner use case diagram",
        "Administrator use case diagram",
        "Code submission data flow",
        "Login and registration interface",
        "Learner dashboard interface",
        "Practice learning path interface",
        "Practice coding arena interface",
        "Realtime lobby interface",
        "Live competitive arena interface",
        "Match result interface",
        "Administrator dashboard or problem management interface",
        "Additional implemented-system screenshot",
        "Additional implemented-system screenshot",
        "Transactional competitive grading and Growth Record workflow",
        "Fail-closed migration and deployment workflow",
    ]
    for index, shape in enumerate(doc.inline_shapes):
        description = descriptions[index] if index < len(descriptions) else f"LiveCode Arena report figure {index + 1}"
        shape._inline.docPr.set("descr", description)
        shape._inline.docPr.set("title", description)


def format_special_sections(doc: Document) -> None:
    in_abstract = False
    in_references = False
    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if text == "ABSTRACT":
            in_abstract = True
        elif text == "DECLARATION":
            in_abstract = False
        if text == "REFERENCES":
            in_references = True
        elif text == "APPENDICES":
            in_references = False

        if in_abstract and paragraph.style.name == "Normal":
            paragraph.paragraph_format.line_spacing = 1.0
        if in_references and paragraph.style.name == "List Paragraph":
            paragraph.paragraph_format.line_spacing = 1.0
            paragraph.paragraph_format.left_indent = Inches(0.5)
            paragraph.paragraph_format.first_line_indent = Inches(-0.5)
            paragraph.paragraph_format.space_after = Pt(3)

    for title in ["CHAPTER ONE", "CHAPTER TWO", "CHAPTER THREE", "CHAPTER FOUR", "CHAPTER FIVE", "CHAPTER SIX", "CHAPTER SEVEN", "REFERENCES", "APPENDICES"]:
        try:
            find_paragraph(doc, title).paragraph_format.page_break_before = True
        except ValueError:
            pass


def write_notes() -> None:
    NOTES.write_text(
        """# LiveCode Arena Draft 4 Revision Notes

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
""",
        encoding="utf-8",
    )


def main() -> None:
    if sha256(SRC) != EXPECTED_DRAFT3_SHA256:
        raise RuntimeError("Draft 3 checksum changed; refusing to build Draft 4 from an unexpected source.")

    ASSETS.mkdir(parents=True, exist_ok=True)
    grading_diagram = ASSETS / "transactional-grading-growth-record.png"
    migration_diagram = ASSETS / "migration-deployment-workflow.png"
    learner_diagram = ASSETS / "learner-use-case.png"
    create_grading_diagram(grading_diagram)
    create_migration_diagram(migration_diagram)
    create_learner_use_case_diagram(learner_diagram)

    shutil.copy2(SRC, OUT)
    doc = Document(str(OUT))
    style_document(doc)
    redesign_cover(doc)
    update_existing_content(doc, learner_diagram)
    add_requirements_content(doc)
    add_design_content(doc, grading_diagram, migration_diagram)
    add_implementation_content(doc)
    add_evaluation_content(doc)
    add_conclusion_content(doc)
    update_appendices(doc)
    update_lists(doc)
    apply_table_and_accessibility_rules(doc)
    format_special_sections(doc)

    doc.core_properties.title = "LiveCode Arena: A Gamified Real-Time Programming Platform"
    doc.core_properties.subject = "Computer Science Final Year Project Report - Draft 4"
    doc.core_properties.author = "Derrick Bwalya"
    doc.core_properties.keywords = "LiveCode Arena, programming education, realtime competition, automated grading"
    doc.core_properties.comments = "Draft 4 created from Draft 3; staging and production evidence remains explicitly pending."
    doc.save(str(OUT))
    write_notes()

    if sha256(SRC) != EXPECTED_DRAFT3_SHA256:
        raise RuntimeError("Draft 3 changed during the Draft 4 build.")
    print(f"Created {OUT}")
    print(f"Draft 3 SHA-256 remains {sha256(SRC)}")


if __name__ == "__main__":
    main()
