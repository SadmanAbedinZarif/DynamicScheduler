# DynamicScheduler — Complete Project Handover & Conversation History

This document contains the complete context, conversation history, design decisions, and technical implementation details of **DynamicScheduler**. It is prepared so that your friend or collaborator (running Google Antigravity & Gemini Pro) can immediately understand everything accomplished and continue development seamlessly.

---

## 1. Project Overview & Current State

* **App Name**: DynamicScheduler
* **Platform**: React Native (Expo SDK 57, React Native 0.86)
* **Target Operating System**: Android, iOS, and Web
* **Target Geographic Region**: Bangladesh (Dhaka Metropolitan Area, BST / UTC+6)
* **Core Function**: Intelligent, context-aware departure time calculation and automated departure alarm that calculates when a commuter must leave to arrive at their destination on time.

---

## 2. Academic Feedback Received from Course Instructor

During the project evaluation, the instructor provided the following feedback:

> *"You are not focusing on the real challenges yet. For instance, what sort of traffic and weather data from the past can be accessed with some API, or what forecasts are available publicly and can be used in your calculation. For the next week's update, work on these things and update your slides with a solid understanding of the data you can utilize. Also show how you can access and process those data. Thanks."*

---

## 3. How the Teacher's Feedback Was Fully Implemented

### A. Weather: Future Numerical Forecasts + Historical Climate Baseline
1. **Public Future Forecast API (`src/services/weather.ts`)**:
   * Integrated **Open-Meteo High-Resolution NWP API** (`forecast_days=7`, `timezone=Asia/Dhaka`).
   * Fetches hour-by-hour future precipitation probability (`%`), rainfall intensity (`mm/h`), and WMO weather codes up to 7 days ahead without requiring any API key.
   * Converted rain intensity into dynamic road waterlogging delay:
     * Heavy storm ($> 3\text{ mm/h}$): **+20 minutes** buffer.
     * Moderate rain ($1 - 3\text{ mm/h}$): **+15 minutes** buffer.
     * Light rain ($< 1\text{ mm/h}$): **+10 minutes** buffer.
2. **Historical Climate Baseline (`src/services/weather.ts`)**:
   * Grounded in 30-year empirical records from the **Bangladesh Meteorological Department (BMD)**.
   * Recognizes Monsoon season (June–October, ~55% rainy days), Pre-Monsoon Kalbaishakhi squalls (March–May), and Dry Winter fog (November–February).

### B. Traffic: Past Recurrence Models + Dhaka Workweek Calibration
1. **Google Routes API v2 with Future `departureTime` (`src/services/googleMaps.ts`)**:
   * Passes the future departure timestamp (`departureTime: ISO_TIMESTAMP`) to query Google's historical day-of-week traffic database rather than live road sensors.
2. **Dhaka Urban Traffic Congestion Model (`src/services/googleMaps.ts`)**:
   * Calibrated for Bangladesh's **Sunday–Thursday workweek**:
     * Weekday Morning Rush (7:30 AM – 10:30 AM): **1.65×** delay factor.
     * Weekday Midday Flow (11:00 AM – 4:00 PM): **1.20×** delay factor.
     * Weekday Evening Return Rush (4:30 PM – 8:30 PM): **1.70×** delay factor.
     * Friday Juma Prayer Peak (1:00 PM – 3:00 PM): **1.25×** delay near major mosques.
     * Saturday Commercial Flow: **1.25×** delay.
   * Includes a **1.38× road detour multiplier** on Haversine distance for Dhaka street geometry and flyovers.

### C. Live Place Autocomplete Suggestions (`src/services/places.ts`)
* Implemented Google Maps-style place suggestions with location pin icons, bold names, and district subheadings.
* Backed by:
  1. Built-in instant local database for Bangladesh (NSU, Debendra College Manikganj, UIU, AIUB, BUET, DU, Dhanmondi, Mirpur, Uttara, etc.).
  2. Live OpenStreetMap Photon geocoder biased to Bangladesh coordinates (`lat: 23.81, lon: 90.41`) for zero-key autocomplete across any street/college in Bangladesh.
  3. Google Places API fallback if a Google key is provided.

### D. Interactive 7-Day Planning & "Go Right Now" Engine (`src/components/TripPlannerCard.tsx`)
* **Upcoming 7-Day Date Strip**: Pick any day from Today, Tomorrow, up to 7 days ahead.
* **"⚡ Go Right Now" Button**: 1-tap calculation for immediate trips using live real-time traffic and current weather.
* **Immediate Departure Banner**: Prominently shows `⚡ LEAVE NOW (IMMEDIATE)` if departure time is now or within 2–3 minutes.
* **Precision Time Controls**: Arrow steppers for ±1-minute adjustments, direct manual number input, and segmented AM/PM toggles.

### E. Departure Alarm & Hardware Haptics (`src/components/DepartureAlarmCard.tsx`, `src/services/alarmAudio.ts`)
* Automatically schedules an alarm at calculated departure time.
* Web Audio API synthesized harmonic chimes (Gentle Chime, Radar Pulse, Digital Classic, Breeze Melody).
* Native device vibration rhythms on Android/iOS.
* Snooze (5m) and Dismiss handling with loop-prevention locks.

---

## 4. Master Departure Calculation Equation

$$\text{Recommended Departure Time} = \text{Target Arrival Time} - \text{Total Lead Time}$$

$$\text{Total Lead Time} = \underbrace{\text{Transit Duration (with traffic)}}_{\text{Google Routes + Dhaka Model}} + \underbrace{\text{Rain Waterlogging Buffer}}_{\text{Open-Meteo + BMD Baseline}} + \underbrace{\text{Safety Buffer (10m)}}_{\text{Parking & Walking}}$$

---

## 5. Presentation Slides Prepared for the Instructor

The requested 4-slide presentation deck is ready in two formats in the repository:
1. **Interactive HTML / PDF**: [`PRESENTATION_SLIDES.html`](./PRESENTATION_SLIDES.html) (open in browser and click "Print / Save as PDF").
2. **Markdown Format**: [`PRESENTATION_SLIDES.md`](./PRESENTATION_SLIDES.md) (copy directly into Google Slides or PowerPoint).

---

## 6. How Your Collaborator Can Run the Project in Antigravity

1. Clone or open the project folder in Antigravity:
   ```bash
   cd DynamicScheduler
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Verify TypeScript check (must be 0 errors):
   ```bash
   npm run typecheck
   ```
4. Start the development server:
   ```bash
   npm start
   # or for web testing:
   npx expo start --web
   ```

Antigravity will automatically read [`AGENTS.md`](./AGENTS.md) and [`PROJECT_HANDOVER.md`](./PROJECT_HANDOVER.md) to understand all architectural guidelines, zero-key fallbacks, and design standards!
