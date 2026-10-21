import os
import shutil
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.pdfgen import canvas
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

# --- PDF GENERATION WITH REPORTLAB ---

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super(NumberedCanvas, self).showPage()
        super(NumberedCanvas, self).save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header (pages 2 and 3)
        if self._pageNumber > 1:
            self.drawString(54, 755, "DynamicScheduler — Project Proposal & Technical Specification")
            self.setStrokeColor(colors.HexColor("#CBD5E1"))
            self.setLineWidth(0.5)
            self.line(54, 747, 558, 747)
            
        # Footer (all pages)
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(54, 45, 558, 45)
        page_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(558, 32, page_text)
        self.drawString(54, 32, "Confidential — Academic & Technical Evaluation Document")
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    
    styles = getSampleStyleSheet()
    
    primary = colors.HexColor("#312E81")
    accent = colors.HexColor("#4F46E5")
    dark = colors.HexColor("#0F172A")
    body = colors.HexColor("#334155")
    muted = colors.HexColor("#64748B")
    card_bg = colors.HexColor("#F8FAFC")
    border_c = colors.HexColor("#E2E8F0")

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=primary,
        spaceAfter=4
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10.5,
        leading=14,
        textColor=accent,
        spaceAfter=10
    )
    h1_style = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=15,
        textColor=primary,
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )
    h2_style = ParagraphStyle(
        'Heading2_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=12.5,
        textColor=accent,
        spaceBefore=6,
        spaceAfter=2,
        keepWithNext=True
    )
    body_style = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11.5,
        textColor=body,
        spaceAfter=5
    )
    bullet_style = ParagraphStyle(
        'Bullet_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.2,
        leading=11,
        textColor=body,
        leftIndent=10,
        spaceAfter=3
    )
    box_style = ParagraphStyle(
        'BoxText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=dark
    )
    formula_style = ParagraphStyle(
        'FormulaText',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11.5,
        textColor=primary,
        alignment=1
    )

    story = []

    # ================= PAGE 1 =================
    story.append(Paragraph("DynamicScheduler: Project Proposal", title_style))
    story.append(Paragraph("Intelligent Context-Aware Commute & Physical Alarm Synthesis System", subtitle_style))
    
    meta_table = Table([
        [
            Paragraph("<b>Author / Presenter:</b> Core Development Team", box_style),
            Paragraph("<b>Target Framework:</b> React Native 0.86 / Expo SDK 57 (TypeScript)", box_style),
        ],
        [
            Paragraph("<b>Project Domain:</b> Mobile Systems & Geolocation Intelligence", box_style),
            Paragraph("<b>Status:</b> Working Prototype / Functional MVP", box_style)
        ]
    ], colWidths=[250, 254])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), card_bg),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 8))

    story.append(Paragraph("1. Executive Summary & Problem Motivation", h1_style))
    story.append(Paragraph(
        "Conventional mobile alarms are strictly static: a user setting an alarm for an 8:00 AM class or meeting must manually guess their morning routine length, travel time, and whether traffic or rainstorms will delay transit. Static alarms fail in two critical ways: (1) if overnight rainstorms or road bottlenecks occur, static alarms ring too late, causing severe tardiness; (2) if classes are cancelled or public holidays occur, static alarms ring anyway, disrupting sleep. "
        "<b>DynamicScheduler</b> automates this morning decision pipeline by connecting live phone GPS, road congestion, and precipitation forecasts to deterministically compute the exact departure time and alert window.",
        body_style
    ))

    story.append(Paragraph("2. Chronological Implementation Stages (Starting from the Basics)", h1_style))
    story.append(Paragraph(
        "To build DynamicScheduler reliably, implementation followed four structured development stages:",
        body_style
    ))
    story.append(Paragraph("• <b>Stage 1: Core Scaffolding & Architecture:</b> Initialized a cross-platform mobile architecture using Expo SDK 57 and React Native with strict TypeScript. Built a root-state navigation paradigm (LoginScreen ↔ HomeScreen) to eliminate navigation overhead and ensure clean state teardown.", bullet_style))
    story.append(Paragraph("• <b>Stage 2: Geolocation & Landmark Geocoding:</b> Integrated device GPS hardware access via <code>expo-location</code> to capture latitude, longitude, and reverse geocoded street addresses, supplemented by a local landmark lookup dictionary for instant coordinate resolution.", bullet_style))
    story.append(Paragraph("• <b>Stage 3: Weather & Route Ingestion:</b> Connected the Open-Meteo REST API for zero-key live rain detection and built a traffic modeling service using Google Routes API v2 backed by an algorithmic Haversine city congestion simulator.", bullet_style))
    story.append(Paragraph("• <b>Stage 4: Mathematical Orchestration & Interactive UI:</b> Created the master orchestration service (<code>orchestrator.ts</code>) combining all metrics into pure deterministic departure math, paired with an interactive embedded Google Map route viewer.", bullet_style))

    story.append(Paragraph("3. High-Level Modular Architecture", h1_style))
    arch_data = [
        [Paragraph("<b>Layer</b>", box_style), Paragraph("<b>Components & Responsibilities</b>", box_style)],
        [Paragraph("<b>Presentation Layer</b><br/>(Client Frontend)", box_style), Paragraph("TripPlannerCard (Origin, Destination, Target Arrival, Result), GoogleMapRouteView (embedded map), Header, Calendar Carousel.", box_style)],
        [Paragraph("<b>Orchestration Layer</b><br/>(Business Logic)", box_style), Paragraph("orchestrator.ts coordinates pipeline: queries GPS coords → fetches weather → evaluates traffic delay → computes departure time in raw milliseconds.", box_style)],
        [Paragraph("<b>Services & External APIs</b><br/>(Data Ingestion)", box_style), Paragraph("expo-location (GPS), Open-Meteo REST (Rain forecast), Google Routes v2 (Traffic delay), Google Calendar REST (Schedules), Supabase (PostgreSQL).", box_style)]
    ]
    t_arch = Table(arch_data, colWidths=[130, 374])
    t_arch.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_c),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    story.append(t_arch)

    # ================= PAGE 2 =================
    story.append(PageBreak())
    story.append(Paragraph("4. External APIs & Service Integrations (Which APIs We Added)", h1_style))
    story.append(Paragraph(
        "DynamicScheduler synthesizes five key external services and APIs to maintain high data precision while guaranteeing zero-crash offline resilience:",
        body_style
    ))
    
    api_data = [
        [Paragraph("<b>Service / API</b>", box_style), Paragraph("<b>Primary Function</b>", box_style), Paragraph("<b>Implementation & Fallback Strategy</b>", box_style)],
        [
            Paragraph("<b>expo-location</b><br/>(Native GPS)", box_style),
            Paragraph("Captures phone's live GPS coordinates and resolves street address.", box_style),
            Paragraph("Queries device location sensor with balanced accuracy. Fallback dictionary resolves known Dhaka landmarks instantly.", box_style)
        ],
        [
            Paragraph("<b>Open-Meteo API</b><br/>(Weather & Rain)", box_style),
            Paragraph("Queries live precipitation, rain intensity (mm), and WMO codes.", box_style),
            Paragraph("Zero-key global REST endpoint queried via coordinates. WMO parser flags rain and precipitation probability.", box_style)
        ],
        [
            Paragraph("<b>Google Routes API v2</b><br/>(Traffic & Routing)", box_style),
            Paragraph("Computes driving distance and live traffic transit duration.", box_style),
            Paragraph("Modern REST POST requesting TRAFFIC_AWARE driving duration. Heuristic Haversine rush-hour simulator acts as fallback.", box_style)
        ],
        [
            Paragraph("<b>Google Calendar API</b><br/>(Schedule Ingestion)", box_style),
            Paragraph("Ingests user events, start times, and destination locations.", box_style),
            Paragraph("OAuth 2.0 with calendar.readonly scope. Fallback generates realistic student academic capstone schedule.", box_style)
        ],
        [
            Paragraph("<b>Supabase / Postgres</b><br/>(Data Persistence)", box_style),
            Paragraph("Stores departure plans, user profiles, and alert records.", box_style),
            Paragraph("PostgreSQL with Row Level Security (RLS). Fallback persists data locally via non-volatile AsyncStorage.", box_style)
        ],
    ]
    t_api = Table(api_data, colWidths=[105, 175, 224])
    t_api.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_c),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    story.append(t_api)
    story.append(Spacer(1, 6))

    story.append(Paragraph("5. Hardware Geolocation & Real-Time Positioning (How We Get Location)", h1_style))
    story.append(Paragraph(
        "Real-time location extraction is implemented in <code>src/services/location.ts</code> via a robust three-tier sequence:",
        body_style
    ))
    story.append(Paragraph("• <b>Hardware Permission Request:</b> Executes <code>Location.requestForegroundPermissionsAsync()</code>. If granted, queries phone hardware with balanced battery-friendly accuracy (<code>Location.Accuracy.Balanced</code>).", bullet_style))
    story.append(Paragraph("• <b>Reverse Geocoding:</b> Passes raw latitude and longitude to <code>Location.reverseGeocodeAsync()</code> to translate raw numbers into a clean street name (e.g., <i>Bashundhara R/A, Dhaka</i>).", bullet_style))
    story.append(Paragraph("• <b>Deterministic Landmark Fallback:</b> Because GPS signals can fail indoors or on web browsers, a built-in coordinate index maps regional institutions (North South University, Dhanmondi 27, Mirpur 10, Uttara, Gulshan 2, AIUB) to exact coordinates, guaranteeing instant routing.", bullet_style))

    story.append(Paragraph("6. Live Interactive Map Feed (How We Added the Live Maps Feed)", h1_style))
    story.append(Paragraph(
        "The live map is integrated through a dedicated custom component, <code>GoogleMapRouteView.tsx</code>:",
        body_style
    ))
    story.append(Paragraph("• <b>Dynamic Route Embedding:</b> Renders an embedded Google Maps Directions feed that dynamically binds the phone's origin coordinates and the selected destination coordinates into an active transit view.", bullet_style))
    story.append(Paragraph("• <b>Cross-Platform Compatibility:</b> On web browsers, the component renders a secure sandboxed <code>&lt;iframe&gt;</code> view with live zoom, pan, and satellite toggles. On native Android/iOS devices, it mounts via <code>react-native-webview</code>.", bullet_style))
    story.append(Paragraph("• <b>Real-Time Synchronization:</b> Tapping any quick destination chip or typing a new location immediately recalculates the bounding box and updates the route view without reloading the application.", bullet_style))

    # ================= PAGE 3 =================
    story.append(PageBreak())
    story.append(Paragraph("7. Frontend Architecture & User Interface Design", h1_style))
    story.append(Paragraph(
        "The frontend is built with React Native 0.86 and Expo SDK 57, prioritizing high legibility, clean native controls, and responsive feedback:",
        body_style
    ))
    story.append(Paragraph("• <b>TripPlannerCard Component:</b> The primary interaction hub. Displays the phone's starting location, quick destination chips, target arrival time input, and quick time chips (08:00 AM, 09:30 AM, etc.).", bullet_style))
    story.append(Paragraph("• <b>Intelligent Date Rollover:</b> If a user plans an 8:00 AM trip in the evening (e.g., at 10:00 PM), the system automatically advances the date to <b>Tomorrow</b>, preventing past-time subtraction errors and displaying an explicit day indicator.", bullet_style))
    story.append(Paragraph("• <b>Design System & Theme:</b> Styling constants in <code>src/config/theme.ts</code> enforce a clean aesthetic—Indigo primary color (<code>#4F46E5</code>), Slate background (<code>#F8FAFC</code>), card elevations, and human-first typography that avoids artificial AI jargon.", bullet_style))

    story.append(Paragraph("8. Backend & Deterministic Departure Math (How Calculation Works)", h1_style))
    story.append(Paragraph(
        "To guarantee 100% mathematical reliability, departure calculation is performed strictly through deterministic arithmetic in raw milliseconds within <code>src/services/orchestrator.ts</code> rather than relying on error-prone generative AI arithmetic:",
        body_style
    ))

    # Formula Box
    f_box = [
        [Paragraph("<b>Step 1: Commute Lead Time</b><br/>Lead Time = Duration in Live Traffic + Rain Buffer + Arrival Cushion", formula_style)],
        [Paragraph("<b>Step 2: Recommended Departure Time</b><br/>Departure Timestamp = Target Arrival Timestamp − (Lead Time × 60 × 1,000 ms)", formula_style)]
    ]
    t_f = Table(f_box, colWidths=[504])
    t_f.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EEF2FF")),
        ('BOX', (0, 0), (-1, -1), 1, accent),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#C7D2FE")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(t_f)
    story.append(Spacer(1, 4))

    story.append(Paragraph("• <b>Transit Duration:</b> Evaluated via distance and rush-hour city speed (20 km/h rush hour vs. 30 km/h normal flow).", bullet_style))
    story.append(Paragraph("• <b>Dynamic Rain Buffer:</b> +15 mins if heavy rain (&gt;3 mm/h); +10 mins if moderate rain or precipitation probability ≥60%; 0 mins if dry.", bullet_style))
    story.append(Paragraph("• <b>Arrival Cushion:</b> +10 mins safety buffer to park, walk to class, and find seating.", bullet_style))
    story.append(Paragraph("• <b>Concrete Example:</b> To reach North South University by <b>08:00 AM</b> tomorrow with 25 mins transit and 10 mins cushion: <i>08:00 AM − 35 mins lead = <b>07:25 AM Departure</b></i>. The exact formula is printed transparently on screen.", bullet_style))

    story.append(Paragraph("9. Project Deliverables & 4-Week Schedule (1 Month Remaining)", h1_style))
    schedule_data = [
        [Paragraph("<b>Week</b>", box_style), Paragraph("<b>Key Milestone & Deliverables</b>", box_style), Paragraph("<b>Verification Criteria</b>", box_style)],
        [
            Paragraph("<b>Week 1</b>", box_style),
            Paragraph("Core Pipeline Validation: Finalize deterministic departure math, GPS geocoding, and Open-Meteo rain parser.", box_style),
            Paragraph("Automated unit test suite verifies 100% departure accuracy across diverse Dhaka routes.", box_style)
        ],
        [
            Paragraph("<b>Week 2</b>", box_style),
            Paragraph("Google Calendar & Recess Sync: Integrate calendar ingestion and academic holiday / cancelled session suppression.", box_style),
            Paragraph("App successfully silences alarm on simulated holidays and auto-schedules next active class.", box_style)
        ],
        [
            Paragraph("<b>Week 3</b>", box_style),
            Paragraph("Native Android Alarm & Notification: Configure Android WorkManager early morning background trigger and AlarmManager.", box_style),
            Paragraph("Device alarm successfully sounds at computed departure time while phone is in sleep/idle mode.", box_style)
        ],
        [
            Paragraph("<b>Week 4</b>", box_style),
            Paragraph("Field Testing, Optimization, & Presentation: Complete real-world commute benchmarking and compile final report.", box_style),
            Paragraph("Release candidate debug APK compiled; presentation slides and live demonstration verified.", box_style)
        ],
    ]
    t_sched = Table(schedule_data, colWidths=[60, 260, 184])
    t_sched.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_c),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    story.append(t_sched)

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF successfully built: {filename}")


# --- DOCX GENERATION WITH PYTHON-DOCX ---

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill_hex)
    tcPr.append(shd)

def build_docx(filename):
    doc = docx.Document()
    
    # 0.75 in margins
    for sec in doc.sections:
        sec.top_margin = Inches(0.75)
        sec.bottom_margin = Inches(0.75)
        sec.left_margin = Inches(0.75)
        sec.right_margin = Inches(0.75)

    primary_hex = RGBColor(49, 46, 129)
    accent_hex = RGBColor(79, 70, 229)
    dark_hex = RGBColor(15, 23, 42)
    body_hex = RGBColor(51, 65, 85)

    # PAGE 1
    p_title = doc.add_paragraph()
    r_title = p_title.add_run("DynamicScheduler: Project Proposal")
    r_title.bold = True
    r_title.font.size = Pt(20)
    r_title.font.color.rgb = primary_hex
    p_title.paragraph_format.space_after = Pt(2)

    p_sub = doc.add_paragraph()
    r_sub = p_sub.add_run("Intelligent Context-Aware Commute & Physical Alarm Synthesis System")
    r_sub.font.size = Pt(11)
    r_sub.font.color.rgb = accent_hex
    p_sub.paragraph_format.space_after = Pt(10)

    # Metadata Table
    t_meta = doc.add_table(rows=2, cols=2)
    t_meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_meta.rows[0].cells[0].paragraphs[0].add_run("Author / Presenter: Core Development Team").bold = True
    t_meta.rows[0].cells[1].paragraphs[0].add_run("Target Framework: React Native 0.86 / Expo SDK 57 (TypeScript)").bold = True
    t_meta.rows[1].cells[0].paragraphs[0].add_run("Project Domain: Mobile Systems & Geolocation Intelligence").bold = True
    t_meta.rows[1].cells[1].paragraphs[0].add_run("Status: Working Prototype / Functional MVP").bold = True
    for row in t_meta.rows:
        for cell in row.cells:
            set_cell_background(cell, "F8FAFC")
            cell.paragraphs[0].runs[0].font.size = Pt(8.5)
            cell.paragraphs[0].runs[0].font.color.rgb = dark_hex

    doc.add_paragraph().paragraph_format.space_after = Pt(4)

    # Section 1
    p_h1 = doc.add_paragraph()
    r = p_h1.add_run("1. Executive Summary & Problem Motivation")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h1.paragraph_format.space_after = Pt(4)

    p_body = doc.add_paragraph()
    p_body.paragraph_format.space_after = Pt(8)
    p_body.add_run(
        "Conventional mobile alarms are strictly static: a student or professional setting an alarm for an 8:00 AM class must manually guess their morning preparation time, standard driving time, and whether morning traffic or sudden rainstorms will cause delays. Static alarms fail in two critical ways: (1) if bad weather or heavy traffic emerges overnight, a static alarm fails to adapt, causing tardiness; (2) if classes are cancelled or public holidays occur, static alarms ring anyway, disrupting sleep. "
        "DynamicScheduler automates this morning decision pipeline by querying destination coordinates, live traffic congestion, and meteorological rain forecasts to dynamically compute the exact departure time and alert window."
    ).font.size = Pt(9)

    # Section 2
    p_h2 = doc.add_paragraph()
    r = p_h2.add_run("2. Chronological Implementation Stages (Starting from the Basics)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h2.paragraph_format.space_after = Pt(4)

    stages = [
        ("Stage 1: Core Scaffolding & Architecture", "Initialized a cross-platform mobile architecture using Expo SDK 57 and React Native with strict TypeScript. Built a root-state navigation paradigm (LoginScreen ↔ HomeScreen) to eliminate navigation overhead and ensure clean state teardown."),
        ("Stage 2: Geolocation & Landmark Geocoding", "Integrated device GPS hardware access via expo-location to capture latitude, longitude, and reverse geocoded street addresses, supplemented by a local landmark lookup dictionary for instant coordinate resolution."),
        ("Stage 3: Weather & Route Ingestion", "Connected the Open-Meteo REST API for zero-key live rain detection and built a traffic modeling service using Google Routes API v2 backed by an algorithmic Haversine city congestion simulator."),
        ("Stage 4: Mathematical Orchestration & Interactive UI", "Created the master orchestration service (orchestrator.ts) combining all metrics into pure deterministic departure math, paired with an interactive embedded Google Map route viewer.")
    ]
    for title, desc in stages:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(3)
        r_b = bp.add_run(f"{title}: ")
        r_b.bold = True
        r_b.font.size = Pt(8.5)
        r_d = bp.add_run(desc)
        r_d.font.size = Pt(8.5)

    # Section 3
    p_h3 = doc.add_paragraph()
    r = p_h3.add_run("3. System Architecture & Component Interaction")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h3.paragraph_format.space_after = Pt(4)

    t_arch = doc.add_table(rows=4, cols=2)
    t_arch.alignment = WD_TABLE_ALIGNMENT.CENTER
    arch_rows = [
        ("Layer", "Components & Responsibilities"),
        ("Presentation Layer\n(Client Frontend)", "TripPlannerCard (Origin, Destination, Target Arrival, Result), GoogleMapRouteView (embedded map), Header, Calendar Carousel."),
        ("Orchestration Layer\n(Business Logic)", "orchestrator.ts coordinates pipeline: queries GPS coords → fetches weather → evaluates traffic delay → computes departure time in raw milliseconds."),
        ("Services & APIs\n(Data Ingestion)", "expo-location (GPS), Open-Meteo REST (Rain forecast), Google Routes v2 (Traffic delay), Google Calendar REST (Schedules), Supabase (PostgreSQL).")
    ]
    for i, (col1, col2) in enumerate(arch_rows):
        r1 = t_arch.rows[i].cells[0].paragraphs[0].add_run(col1)
        r2 = t_arch.rows[i].cells[1].paragraphs[0].add_run(col2)
        r1.font.size = Pt(8)
        r2.font.size = Pt(8)
        if i == 0:
            r1.bold = True
            r2.bold = True
            set_cell_background(t_arch.rows[i].cells[0], "EEF2F6")
            set_cell_background(t_arch.rows[i].cells[1], "EEF2F6")

    # PAGE 2
    doc.add_page_break()

    p_h4 = doc.add_paragraph()
    r = p_h4.add_run("4. External APIs & Service Integrations (Which APIs We Added)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h4.paragraph_format.space_after = Pt(4)

    t_apis = doc.add_table(rows=6, cols=3)
    t_apis.alignment = WD_TABLE_ALIGNMENT.CENTER
    api_rows = [
        ("Service / API", "Primary Function", "Implementation & Fallback Strategy"),
        ("expo-location\n(Native GPS)", "Captures phone's live GPS coordinates and resolves street address.", "Queries device location sensor with balanced accuracy. Fallback dictionary resolves known Dhaka landmarks instantly."),
        ("Open-Meteo API\n(Weather & Rain)", "Queries live precipitation, rain intensity (mm), and WMO codes.", "Zero-key global REST endpoint queried via coordinates. WMO parser flags rain and precipitation probability."),
        ("Google Routes API v2\n(Traffic & Routing)", "Computes driving distance and live traffic transit duration.", "Modern REST POST requesting TRAFFIC_AWARE driving duration. Heuristic Haversine rush-hour simulator acts as fallback."),
        ("Google Calendar API\n(Schedule Ingestion)", "Ingests user events, start times, and destination locations.", "OAuth 2.0 with calendar.readonly scope. Fallback generates realistic student academic schedule."),
        ("Supabase / Postgres\n(Data Persistence)", "Stores departure plans, user profiles, and alert records.", "PostgreSQL with Row Level Security (RLS). Fallback persists data locally via non-volatile AsyncStorage.")
    ]
    for i, (c1, c2, c3) in enumerate(api_rows):
        r1 = t_apis.rows[i].cells[0].paragraphs[0].add_run(c1)
        r2 = t_apis.rows[i].cells[1].paragraphs[0].add_run(c2)
        r3 = t_apis.rows[i].cells[2].paragraphs[0].add_run(c3)
        r1.font.size = Pt(8)
        r2.font.size = Pt(8)
        r3.font.size = Pt(8)
        if i == 0:
            r1.bold = True
            r2.bold = True
            r3.bold = True
            for c in t_apis.rows[i].cells:
                set_cell_background(c, "EEF2F6")

    doc.add_paragraph().paragraph_format.space_after = Pt(6)

    # Section 5
    p_h5 = doc.add_paragraph()
    r = p_h5.add_run("5. Hardware Geolocation & Real-Time Positioning (How We Get Location)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h5.paragraph_format.space_after = Pt(4)

    loc_points = [
        ("Hardware Permission Request", "Executes Location.requestForegroundPermissionsAsync(). If granted, queries phone hardware with balanced battery-friendly accuracy (Location.Accuracy.Balanced)."),
        ("Reverse Geocoding", "Passes raw latitude and longitude to Location.reverseGeocodeAsync() to translate raw numbers into a clean street name (e.g., Bashundhara R/A, Dhaka)."),
        ("Deterministic Landmark Fallback", "Because GPS signals can fail indoors or on web browsers, a built-in coordinate index maps regional institutions (North South University, Dhanmondi 27, Mirpur 10, Uttara, Gulshan 2, AIUB) to exact coordinates, guaranteeing instant routing.")
    ]
    for title, desc in loc_points:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(3)
        r_b = bp.add_run(f"{title}: ")
        r_b.bold = True
        r_b.font.size = Pt(8.5)
        r_d = bp.add_run(desc)
        r_d.font.size = Pt(8.5)

    # Section 6
    p_h6 = doc.add_paragraph()
    r = p_h6.add_run("6. Live Interactive Map Feed (How We Added the Live Maps Feed)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h6.paragraph_format.space_after = Pt(4)

    map_points = [
        ("Dynamic Route Embedding", "Renders an embedded Google Maps Directions feed that dynamically binds the phone's origin coordinates and the selected destination coordinates into an active transit view."),
        ("Cross-Platform Compatibility", "On web browsers, the component renders a secure sandboxed <iframe> view with live zoom, pan, and satellite toggles. On native Android/iOS devices, it mounts via react-native-webview."),
        ("Real-Time Synchronization", "Tapping any quick destination chip or typing a new location immediately recalculates the bounding box and updates the route view without reloading the application.")
    ]
    for title, desc in map_points:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(3)
        r_b = bp.add_run(f"{title}: ")
        r_b.bold = True
        r_b.font.size = Pt(8.5)
        r_d = bp.add_run(desc)
        r_d.font.size = Pt(8.5)

    # PAGE 3
    doc.add_page_break()

    # Section 7
    p_h7 = doc.add_paragraph()
    r = p_h7.add_run("7. Frontend Architecture & User Interface Design")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h7.paragraph_format.space_after = Pt(4)

    fe_points = [
        ("TripPlannerCard Component", "The primary interaction hub. Displays the phone's starting location, quick destination chips, target arrival time input, and quick time chips (08:00 AM, 09:30 AM, etc.)."),
        ("Intelligent Date Rollover", "If a user plans an 8:00 AM trip in the evening (e.g., at 10:00 PM), the system automatically advances the date to Tomorrow, preventing past-time subtraction errors and displaying an explicit day indicator."),
        ("Design System & Theme", "Styling constants in src/config/theme.ts enforce a clean aesthetic—Indigo primary color (#4F46E5), Slate background (#F8FAFC), card elevations, and human-first typography that avoids artificial AI jargon.")
    ]
    for title, desc in fe_points:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(3)
        r_b = bp.add_run(f"{title}: ")
        r_b.bold = True
        r_b.font.size = Pt(8.5)
        r_d = bp.add_run(desc)
        r_d.font.size = Pt(8.5)

    # Section 8
    p_h8 = doc.add_paragraph()
    r = p_h8.add_run("8. Backend & Deterministic Departure Math (How Calculation Works)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h8.paragraph_format.space_after = Pt(4)

    t_fbox = doc.add_table(rows=2, cols=1)
    t_fbox.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_fbox.rows[0].cells[0].paragraphs[0].add_run("Step 1: Commute Lead Time = Duration in Live Traffic + Rain Buffer + Arrival Cushion").bold = True
    t_fbox.rows[1].cells[0].paragraphs[0].add_run("Step 2: Recommended Departure Timestamp = Target Arrival Timestamp − (Lead Time × 60 × 1,000 ms)").bold = True
    for row in t_fbox.rows:
        set_cell_background(row.cells[0], "EEF2FF")
        row.cells[0].paragraphs[0].runs[0].font.size = Pt(8.5)
        row.cells[0].paragraphs[0].runs[0].font.color.rgb = primary_hex

    doc.add_paragraph().paragraph_format.space_after = Pt(4)

    math_points = [
        ("Transit Duration", "Evaluated via distance and rush-hour city speed (20 km/h rush hour vs. 30 km/h normal flow)."),
        ("Dynamic Rain Buffer", "+15 mins if heavy rain (>3 mm/h); +10 mins if moderate rain or precipitation probability ≥60%; 0 mins if dry."),
        ("Arrival Cushion", "+10 mins safety buffer to park, walk to class, and find seating."),
        ("Concrete Example", "To reach North South University by 08:00 AM tomorrow with 25 mins transit and 10 mins cushion: 08:00 AM − 35 mins lead = 07:25 AM Departure. The exact formula is printed transparently on screen.")
    ]
    for title, desc in math_points:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(3)
        r_b = bp.add_run(f"{title}: ")
        r_b.bold = True
        r_b.font.size = Pt(8.5)
        r_d = bp.add_run(desc)
        r_d.font.size = Pt(8.5)

    # Section 9
    p_h9 = doc.add_paragraph()
    r = p_h9.add_run("9. Project Deliverables & 4-Week Schedule (1 Month Remaining)")
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = primary_hex
    p_h9.paragraph_format.space_after = Pt(4)

    t_sch = doc.add_table(rows=5, cols=3)
    t_sch.alignment = WD_TABLE_ALIGNMENT.CENTER
    sch_rows = [
        ("Week", "Key Milestone & Deliverables", "Verification Criteria"),
        ("Week 1", "Core Pipeline Validation: Finalize deterministic departure math, GPS geocoding, and Open-Meteo rain parser.", "Automated unit test suite verifies 100% departure accuracy across diverse Dhaka routes."),
        ("Week 2", "Google Calendar & Recess Sync: Integrate calendar ingestion and academic holiday / cancelled session suppression.", "App successfully silences alarm on simulated holidays and auto-schedules next active class."),
        ("Week 3", "Native Android Alarm & Notification: Configure Android WorkManager early morning background trigger and AlarmManager.", "Device alarm successfully sounds at computed departure time while phone is in sleep/idle mode."),
        ("Week 4", "Field Testing, Optimization, & Presentation: Complete real-world commute benchmarking and compile final report.", "Release candidate debug APK compiled; presentation slides and live demonstration verified.")
    ]
    for i, (c1, c2, c3) in enumerate(sch_rows):
        r1 = t_sch.rows[i].cells[0].paragraphs[0].add_run(c1)
        r2 = t_sch.rows[i].cells[1].paragraphs[0].add_run(c2)
        r3 = t_sch.rows[i].cells[2].paragraphs[0].add_run(c3)
        r1.font.size = Pt(8)
        r2.font.size = Pt(8)
        r3.font.size = Pt(8)
        if i == 0:
            r1.bold = True
            r2.bold = True
            r3.bold = True
            for c in t_sch.rows[i].cells:
                set_cell_background(c, "EEF2F6")

    doc.save(filename)
    print(f"DOCX successfully built: {filename}")


if __name__ == "__main__":
    pdf_path = "/Users/zadarist/Documents/GitHub/DynamicScheduler/DynamicScheduler_3Page_Project_Proposal.pdf"
    docx_path = "/Users/zadarist/Documents/GitHub/DynamicScheduler/DynamicScheduler_3Page_Project_Proposal.docx"
    
    build_pdf(pdf_path)
    build_docx(docx_path)
    
    downloads_dir = os.path.expanduser("~/Downloads")
    if os.path.exists(downloads_dir):
        shutil.copy(pdf_path, os.path.join(downloads_dir, "DynamicScheduler_3Page_Project_Proposal.pdf"))
        shutil.copy(docx_path, os.path.join(downloads_dir, "DynamicScheduler_3Page_Project_Proposal.docx"))
        print(f"Copied proposal files to {downloads_dir}")
