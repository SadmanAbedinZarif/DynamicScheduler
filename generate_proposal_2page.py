import os
import shutil
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.pdfgen import canvas
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

# --- PDF GENERATION (EXACTLY 2 PAGES) ---

class TwoPageCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(TwoPageCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_decorations(num_pages)
            super(TwoPageCanvas, self).showPage()
        super(TwoPageCanvas, self).save()

    def draw_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header (Page 2)
        if self._pageNumber == 2:
            self.drawString(54, 755, "DynamicScheduler — Concise Project Proposal")
            self.drawRightString(558, 755, "Technical Specification")
            self.setStrokeColor(colors.HexColor("#CBD5E1"))
            self.setLineWidth(0.5)
            self.line(54, 747, 558, 747)
            
        # Footer
        self.setFont("Helvetica", 8)
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(54, 45, 558, 45)
        self.drawString(54, 32, "DynamicScheduler: Context-Aware Mobile Commute & Alarm System")
        self.drawRightString(558, 32, f"Page {self._pageNumber} of {page_count}")
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=50,
        bottomMargin=50
    )
    
    styles = getSampleStyleSheet()
    primary = colors.HexColor("#312E81")
    accent = colors.HexColor("#4F46E5")
    dark = colors.HexColor("#0F172A")
    body = colors.HexColor("#334155")
    card_bg = colors.HexColor("#F8FAFC")
    border_c = colors.HexColor("#E2E8F0")

    t_style = ParagraphStyle('T', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=18, leading=22, textColor=primary)
    sub_style = ParagraphStyle('Sub', parent=styles['Normal'], fontName='Helvetica', fontSize=10, leading=13, textColor=accent, spaceAfter=8)
    h1 = ParagraphStyle('H1', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=11, leading=14, textColor=primary, spaceBefore=8, spaceAfter=3, keepWithNext=True)
    b = ParagraphStyle('B', parent=styles['Normal'], fontName='Helvetica', fontSize=8.5, leading=11.5, textColor=body, spaceAfter=4)
    bp = ParagraphStyle('BP', parent=styles['Normal'], fontName='Helvetica', fontSize=8.2, leading=11, textColor=body, leftIndent=8, spaceAfter=2.5)
    tbl_hdr = ParagraphStyle('TH', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=8, leading=10.5, textColor=primary)
    tbl_cell = ParagraphStyle('TC', parent=styles['Normal'], fontName='Helvetica', fontSize=7.8, leading=10, textColor=dark)
    f_box = ParagraphStyle('FB', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=8.5, leading=11.5, textColor=primary, alignment=1)

    story = []

    # ================= PAGE 1 =================
    story.append(Paragraph("DynamicScheduler: Project Proposal", t_style))
    story.append(Paragraph("Context-Aware Mobile Commute & Smart Departure Alarm System", sub_style))

    story.append(Paragraph("1. Project Motivation (In Brief)", h1))
    story.append(Paragraph(
        "Standard phone alarms are completely static—they ring at the exact same minute whether roads are clear or blocked by heavy morning traffic and rainstorms, causing users to arrive late. Conversely, static alarms ring during holidays and cancelled sessions, unnecessarily disrupting sleep. "
        "<b>DynamicScheduler</b> connects real-time GPS, road traffic delays, and rain forecasts to automatically calculate the exact departure time and trigger alarms only when needed.",
        b
    ))

    story.append(Paragraph("2. Chronological Implementation (What We Built First)", h1))
    story.append(Paragraph("• <b>Step 1 (Scaffolding):</b> Initialized React Native on Expo SDK 57 with TypeScript. Configured root-state navigation between LoginScreen and HomeScreen.", bp))
    story.append(Paragraph("• <b>Step 2 (Location Engine):</b> Added <code>expo-location</code> to capture phone GPS coordinates and reverse-geocode street addresses, plus a local landmark fallback.", bp))
    story.append(Paragraph("• <b>Step 3 (APIs & Services):</b> Connected Open-Meteo REST API for live rain data and Google Routes API v2 / Haversine formula for transit traffic delays.", bp))
    story.append(Paragraph("• <b>Step 4 (Calculation Pipeline):</b> Built <code>orchestrator.ts</code> to calculate departure timestamps deterministically in raw milliseconds.", bp))
    story.append(Paragraph("• <b>Step 5 (Frontend UI & Map):</b> Created <code>TripPlannerCard</code> and embedded <code>GoogleMapRouteView</code> to show the route and departure time clearly.", bp))

    story.append(Paragraph("3. Technology Stack: What is Used in What", h1))
    t_stack_data = [
        [Paragraph("Technology / Tool", tbl_hdr), Paragraph("Where It Is Used in Code", tbl_hdr), Paragraph("Exact Purpose & Function", tbl_hdr)],
        [Paragraph("<b>React Native 0.86 + Expo 57</b>", tbl_cell), Paragraph("<code>App.tsx</code>, <code>src/screens/</code>", tbl_cell), Paragraph("Cross-platform client frontend running on Web and Android.", tbl_cell)],
        [Paragraph("<b>TypeScript 5.x</b>", tbl_cell), Paragraph("Entire codebase (<code>src/types/</code>)", tbl_cell), Paragraph("Strict static typing preventing runtime errors and data mismatch.", tbl_cell)],
        [Paragraph("<b>expo-location</b>", tbl_cell), Paragraph("<code>src/services/location.ts</code>", tbl_cell), Paragraph("Hardware GPS coordinate extraction and street address geocoding.", tbl_cell)],
        [Paragraph("<b>Open-Meteo REST API</b>", tbl_cell), Paragraph("<code>src/services/weather.ts</code>", tbl_cell), Paragraph("Zero-key API fetching precipitation probability and rain intensity.", tbl_cell)],
        [Paragraph("<b>Google Routes API v2</b>", tbl_cell), Paragraph("<code>src/services/googleMaps.ts</code>", tbl_cell), Paragraph("Live traffic driving duration and congestion delay evaluation.", tbl_cell)],
        [Paragraph("<b>Google Maps Embed</b>", tbl_cell), Paragraph("<code>GoogleMapRouteView.tsx</code>", tbl_cell), Paragraph("Interactive on-screen map displaying the route from origin to destination.", tbl_cell)],
        [Paragraph("<b>Google Calendar API</b>", tbl_cell), Paragraph("<code>src/services/googleCalendar.ts</code>", tbl_cell), Paragraph("Ingests lecture start times and locations via OAuth 2.0.", tbl_cell)],
        [Paragraph("<b>Supabase (PostgreSQL)</b>", tbl_cell), Paragraph("<code>src/services/supabase.ts</code>", tbl_cell), Paragraph("Persists user profiles and departure alert records in cloud database.", tbl_cell)],
        [Paragraph("<b>AsyncStorage</b>", tbl_cell), Paragraph("<code>src/services/storage.ts</code>", tbl_cell), Paragraph("Local non-volatile cache for offline storage and zero-key demo mode.", tbl_cell)],
    ]
    t_stack = Table(t_stack_data, colWidths=[120, 140, 244])
    t_stack.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_c),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(t_stack)

    # ================= PAGE 2 =================
    story.append(PageBreak())

    story.append(Paragraph("4. Core Features: How They Work (Short & Direct)", h1))
    
    story.append(Paragraph("A. How We Get Current Location", ParagraphStyle('SH', fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=accent, spaceBefore=3, spaceAfter=2)))
    story.append(Paragraph("• <b>Native Sensor:</b> <code>Location.requestForegroundPermissionsAsync()</code> requests permission; <code>Location.getCurrentPositionAsync()</code> reads latitude and longitude.", bp))
    story.append(Paragraph("• <b>Reverse Geocoding:</b> <code>Location.reverseGeocodeAsync()</code> converts raw GPS numbers into readable street text (e.g., <i>Bashundhara R/A, Dhaka</i>).", bp))
    story.append(Paragraph("• <b>Landmark Fallback:</b> If GPS is unavailable indoors or on web, a built-in coordinate index resolves Dhaka landmarks (NSU, Dhanmondi, Mirpur, Uttara, Gulshan) instantly.", bp))

    story.append(Paragraph("B. How We Built the Frontend", ParagraphStyle('SH', fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=accent, spaceBefore=3, spaceAfter=2)))
    story.append(Paragraph("• <b>TripPlannerCard Hub:</b> Provides origin GPS row, destination input with quick buttons, target arrival time chips (08:00 AM, 09:30 AM), and departure results.", bp))
    story.append(Paragraph("• <b>Intelligent Date Rollover:</b> If a user picks 08:00 AM at night, the app automatically advances the target to <b>Tomorrow</b>, preventing past-time subtraction bugs.", bp))
    story.append(Paragraph("• <b>Clean UI Theme:</b> Styled with <code>src/config/theme.ts</code> using an Indigo/Slate palette, clear metrics, and minimal text to avoid an artificial AI appearance.", bp))

    story.append(Paragraph("C. How We Added the Live Maps Feed", ParagraphStyle('SH', fontName='Helvetica-Bold', fontSize=9, leading=12, textColor=accent, spaceBefore=3, spaceAfter=2)))
    story.append(Paragraph("• <b>Embedded View (<code>GoogleMapRouteView.tsx</code>):</b> Generates an embedded Google Maps Directions feed dynamically binding the user's GPS origin and destination coordinates.", bp))
    story.append(Paragraph("• <b>Live Interaction:</b> On web browsers, renders via a responsive sandboxed <code>&lt;iframe&gt;</code> (on mobile via <code>WebView</code>) with interactive zoom, pan, and real-time route pathing.", bp))

    story.append(Paragraph("5. Backend Calculation: How the Math Works", h1))
    story.append(Paragraph("Calculations are strictly <b>deterministic</b> in raw milliseconds inside <code>src/services/orchestrator.ts</code> (preventing generative AI arithmetic hallucinations):", b))

    # Formula Box
    f_data = [
        [Paragraph("<b>Total Lead Time</b> = Duration in Traffic + Rain Buffer + Arrival Cushion", f_box)],
        [Paragraph("<b>Departure Timestamp</b> = Target Arrival Timestamp − (Total Lead Time × 60 × 1,000 ms)", f_box)]
    ]
    t_form = Table(f_data, colWidths=[504])
    t_form.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EEF2FF")),
        ('BOX', (0, 0), (-1, -1), 0.75, accent),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#C7D2FE")),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    story.append(t_form)
    story.append(Spacer(1, 3))

    story.append(Paragraph("• <b>Transit Duration:</b> Evaluated via distance and rush-hour speeds (20 km/h rush hour vs. 30 km/h off-peak).", bp))
    story.append(Paragraph("• <b>Rain Buffer:</b> +15 mins if heavy rain (&gt;3 mm/h); +10 mins if moderate rain or precipitation probability ≥60%; 0 mins if dry.", bp))
    story.append(Paragraph("• <b>Arrival Cushion:</b> +10 mins standard safety buffer for parking and walking into the classroom.", bp))
    story.append(Paragraph("• <b>Working Example:</b> 8:00 AM class at NSU (25m drive + 0m rain + 10m cushion = 35m lead time) $\\to$ <b>Leave at 07:25 AM</b>. The app displays this exact breakdown on screen.", bp))

    story.append(Paragraph("6. Project Deliverables & 4-Week Schedule (1 Month Left)", h1))
    sch_data = [
        [Paragraph("Week", tbl_hdr), Paragraph("Milestone & Deliverable", tbl_hdr), Paragraph("Verification Criteria", tbl_hdr)],
        [Paragraph("<b>Week 1</b>", tbl_cell), Paragraph("Core Pipeline & Transit Math Validation: Finalize GPS geocoding, Open-Meteo parser, and formula.", tbl_cell), Paragraph("Unit test suite confirms 100% calculation accuracy.", tbl_cell)],
        [Paragraph("<b>Week 2</b>", tbl_cell), Paragraph("Google Calendar & Holiday Sync: Automate class schedule ingestion and recess/holiday alarm silence.", tbl_cell), Paragraph("Alarms automatically suppress on simulated holidays.", tbl_cell)],
        [Paragraph("<b>Week 3</b>", tbl_cell), Paragraph("Native Android Background Alarm: Configure Android WorkManager and AlarmManager trigger.", tbl_cell), Paragraph("Audible alarm rings at calculated departure time in idle/sleep mode.", tbl_cell)],
        [Paragraph("<b>Week 4</b>", tbl_cell), Paragraph("Field Testing & Final Submission: Real-world commute benchmarking, final report, and presentation slides.", tbl_cell), Paragraph("Release-candidate debug APK compiled and presentation verified.", tbl_cell)],
    ]
    t_sch = Table(sch_data, colWidths=[55, 275, 174])
    t_sch.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2F6")),
        ('BOX', (0, 0), (-1, -1), 0.5, border_c),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_c),
        ('TOPPADDING', (0, 0), (-1, -1), 2),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    story.append(t_sch)

    doc.build(story, canvasmaker=TwoPageCanvas)
    print(f"2-Page PDF successfully built: {filename}")


# --- DOCX GENERATION (EXACTLY 2 PAGES) ---

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill_hex)
    tcPr.append(shd)

def build_docx(filename):
    doc = docx.Document()
    for sec in doc.sections:
        sec.top_margin = Inches(0.65)
        sec.bottom_margin = Inches(0.65)
        sec.left_margin = Inches(0.7)
        sec.right_margin = Inches(0.7)

    primary_hex = RGBColor(49, 46, 129)
    accent_hex = RGBColor(79, 70, 229)
    body_hex = RGBColor(51, 65, 85)

    # --- PAGE 1 ---
    p = doc.add_paragraph()
    r = p.add_run("DynamicScheduler: Project Proposal")
    r.bold = True
    r.font.size = Pt(18)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(1)

    p = doc.add_paragraph()
    r = p.add_run("Context-Aware Mobile Commute & Smart Departure Alarm System")
    r.font.size = Pt(10)
    r.font.color.rgb = accent_hex
    p.paragraph_format.space_after = Pt(8)

    # 1. Motivation
    p = doc.add_paragraph()
    r = p.add_run("1. Project Motivation (In Brief)")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    p = doc.add_paragraph()
    p.add_run(
        "Standard phone alarms are completely static—they ring at the exact same minute whether roads are clear or blocked by heavy morning traffic and rainstorms, causing users to arrive late. Conversely, static alarms ring during holidays and cancelled sessions, disrupting sleep. "
        "DynamicScheduler connects real-time GPS, road traffic delays, and rain forecasts to automatically calculate the exact departure time and trigger alarms only when needed."
    ).font.size = Pt(8.5)
    p.paragraph_format.space_after = Pt(6)

    # 2. Chronological
    p = doc.add_paragraph()
    r = p.add_run("2. Chronological Implementation (What We Built First)")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    steps = [
        ("Step 1 (Scaffolding)", "Initialized React Native on Expo SDK 57 with TypeScript. Configured root-state navigation between LoginScreen and HomeScreen."),
        ("Step 2 (Location Engine)", "Added expo-location to capture phone GPS coordinates and reverse-geocode street addresses, plus a local landmark fallback."),
        ("Step 3 (APIs & Services)", "Connected Open-Meteo REST API for live rain data and Google Routes API v2 / Haversine formula for transit traffic delays."),
        ("Step 4 (Calculation Pipeline)", "Built orchestrator.ts to calculate departure timestamps deterministically in raw milliseconds."),
        ("Step 5 (Frontend UI & Map)", "Created TripPlannerCard and embedded GoogleMapRouteView to show the route and departure time clearly.")
    ]
    for title, desc in steps:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(2)
        r1 = bp.add_run(f"{title}: ")
        r1.bold = True
        r1.font.size = Pt(8.5)
        r2 = bp.add_run(desc)
        r2.font.size = Pt(8.5)

    # 3. What is used in what
    p = doc.add_paragraph()
    r = p.add_run("3. Technology Stack: What is Used in What")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    t_stack = doc.add_table(rows=10, cols=3)
    t_stack.alignment = WD_TABLE_ALIGNMENT.CENTER
    stack_rows = [
        ("Technology / Tool", "Where It Is Used in Code", "Exact Purpose & Function"),
        ("React Native 0.86 + Expo 57", "App.tsx, src/screens/", "Cross-platform client frontend running on Web and Android."),
        ("TypeScript 5.x", "Entire codebase (src/types/)", "Strict static typing preventing runtime errors and data mismatch."),
        ("expo-location", "src/services/location.ts", "Hardware GPS coordinate extraction and street address geocoding."),
        ("Open-Meteo REST API", "src/services/weather.ts", "Zero-key API fetching precipitation probability and rain intensity."),
        ("Google Routes API v2", "src/services/googleMaps.ts", "Live traffic driving duration and congestion delay evaluation."),
        ("Google Maps Embed", "GoogleMapRouteView.tsx", "Interactive on-screen map displaying the route from origin to destination."),
        ("Google Calendar API", "src/services/googleCalendar.ts", "Ingests lecture start times and locations via OAuth 2.0."),
        ("Supabase (PostgreSQL)", "src/services/supabase.ts", "Persists user profiles and departure alert records in cloud database."),
        ("AsyncStorage", "src/services/storage.ts", "Local non-volatile cache for offline storage and zero-key demo mode.")
    ]
    for i, (c1, c2, c3) in enumerate(stack_rows):
        r1 = t_stack.rows[i].cells[0].paragraphs[0].add_run(c1)
        r2 = t_stack.rows[i].cells[1].paragraphs[0].add_run(c2)
        r3 = t_stack.rows[i].cells[2].paragraphs[0].add_run(c3)
        r1.font.size = Pt(8)
        r2.font.size = Pt(8)
        r3.font.size = Pt(8)
        if i == 0:
            r1.bold = True
            r2.bold = True
            r3.bold = True
            for c in t_stack.rows[i].cells:
                set_cell_background(c, "EEF2F6")

    # --- PAGE 2 ---
    doc.add_page_break()

    p = doc.add_paragraph()
    r = p.add_run("4. Core Features: How They Work (Short & Direct)")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    feats = [
        ("A. How We Get Current Location", [
            ("Native Sensor", "Location.requestForegroundPermissionsAsync() requests permission; Location.getCurrentPositionAsync() reads latitude and longitude."),
            ("Reverse Geocoding", "Location.reverseGeocodeAsync() converts raw GPS numbers into readable street text (e.g., Bashundhara R/A, Dhaka)."),
            ("Landmark Fallback", "If GPS is unavailable indoors or on web, a built-in coordinate index resolves Dhaka landmarks (NSU, Dhanmondi, Mirpur, Uttara, Gulshan) instantly.")
        ]),
        ("B. How We Built the Frontend", [
            ("TripPlannerCard Hub", "Provides origin GPS row, destination input with quick buttons, target arrival time chips (08:00 AM, 09:30 AM), and departure results."),
            ("Intelligent Date Rollover", "If a user picks 08:00 AM at night, the app automatically advances the target to Tomorrow, preventing past-time subtraction bugs."),
            ("Clean UI Theme", "Styled with src/config/theme.ts using an Indigo/Slate palette, clear metrics, and minimal text to avoid an artificial AI appearance.")
        ]),
        ("C. How We Added the Live Maps Feed", [
            ("Embedded View (GoogleMapRouteView.tsx)", "Generates an embedded Google Maps Directions feed dynamically binding the user's GPS origin and destination coordinates."),
            ("Live Interaction", "On web browsers, renders via a responsive sandboxed <iframe> (on mobile via WebView) with interactive zoom, pan, and real-time route pathing.")
        ])
    ]
    for sec_title, items in feats:
        sp = doc.add_paragraph()
        r = sp.add_run(sec_title)
        r.bold = True
        r.font.size = Pt(9.5)
        r.font.color.rgb = accent_hex
        sp.paragraph_format.space_after = Pt(1)
        for label, txt in items:
            bp = doc.add_paragraph(style='List Bullet')
            bp.paragraph_format.space_after = Pt(1.5)
            r1 = bp.add_run(f"{label}: ")
            r1.bold = True
            r1.font.size = Pt(8.5)
            r2 = bp.add_run(txt)
            r2.font.size = Pt(8.5)

    # 5. Math
    p = doc.add_paragraph()
    r = p.add_run("5. Backend Calculation: How the Math Works")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    t_form = doc.add_table(rows=2, cols=1)
    t_form.alignment = WD_TABLE_ALIGNMENT.CENTER
    t_form.rows[0].cells[0].paragraphs[0].add_run("Total Lead Time = Duration in Traffic + Rain Buffer + Arrival Cushion").bold = True
    t_form.rows[1].cells[0].paragraphs[0].add_run("Departure Timestamp = Target Arrival Timestamp − (Total Lead Time × 60 × 1,000 ms)").bold = True
    for row in t_form.rows:
        set_cell_background(row.cells[0], "EEF2FF")
        row.cells[0].paragraphs[0].runs[0].font.size = Pt(8.5)
        row.cells[0].paragraphs[0].runs[0].font.color.rgb = primary_hex

    math_bullets = [
        ("Transit Duration", "Evaluated via distance and rush-hour speeds (20 km/h rush hour vs. 30 km/h off-peak)."),
        ("Rain Buffer", "+15 mins if heavy rain (>3 mm/h); +10 mins if moderate rain or precipitation probability ≥60%; 0 mins if dry."),
        ("Arrival Cushion", "+10 mins standard safety buffer for parking and walking into the classroom."),
        ("Working Example", "8:00 AM class at NSU (25m drive + 0m rain + 10m cushion = 35m lead time) -> Leave at 07:25 AM. The app displays this exact breakdown on screen.")
    ]
    for label, txt in math_bullets:
        bp = doc.add_paragraph(style='List Bullet')
        bp.paragraph_format.space_after = Pt(1.5)
        r1 = bp.add_run(f"{label}: ")
        r1.bold = True
        r1.font.size = Pt(8.5)
        r2 = bp.add_run(txt)
        r2.font.size = Pt(8.5)

    # 6. Schedule
    p = doc.add_paragraph()
    r = p.add_run("6. Project Deliverables & 4-Week Schedule (1 Month Left)")
    r.bold = True
    r.font.size = Pt(11)
    r.font.color.rgb = primary_hex
    p.paragraph_format.space_after = Pt(3)

    t_sch = doc.add_table(rows=5, cols=3)
    t_sch.alignment = WD_TABLE_ALIGNMENT.CENTER
    sch_rows = [
        ("Week", "Milestone & Deliverable", "Verification Criteria"),
        ("Week 1", "Core Pipeline & Transit Math Validation: Finalize GPS geocoding, Open-Meteo parser, and formula.", "Unit test suite confirms 100% calculation accuracy."),
        ("Week 2", "Google Calendar & Holiday Sync: Automate class schedule ingestion and recess/holiday alarm silence.", "Alarms automatically suppress on simulated holidays."),
        ("Week 3", "Native Android Background Alarm: Configure Android WorkManager and AlarmManager trigger.", "Audible alarm rings at calculated departure time in idle/sleep mode."),
        ("Week 4", "Field Testing & Final Submission: Real-world commute benchmarking, final report, and presentation slides.", "Release-candidate debug APK compiled and presentation verified.")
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
    print(f"2-Page DOCX successfully built: {filename}")

if __name__ == "__main__":
    pdf_p = "/Users/zadarist/Documents/GitHub/DynamicScheduler/DynamicScheduler_2Page_Project_Proposal.pdf"
    docx_p = "/Users/zadarist/Documents/GitHub/DynamicScheduler/DynamicScheduler_2Page_Project_Proposal.docx"
    build_pdf(pdf_p)
    build_docx(docx_p)
    dl = os.path.expanduser("~/Downloads")
    if os.path.exists(dl):
        shutil.copy(pdf_p, os.path.join(dl, "DynamicScheduler_2Page_Project_Proposal.pdf"))
        shutil.copy(docx_p, os.path.join(dl, "DynamicScheduler_2Page_Project_Proposal.docx"))
        print(f"Copied 2-page files to {dl}")
