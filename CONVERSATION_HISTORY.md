# DynamicScheduler — Conversation History & Decision Log

This log chronicles all prompts, requirements, academic feedback, technical discussions, and code updates between the user and Antigravity.

---

### Step 1: UI Polish & Alarm Renaming
* **User Request**:
  * Rename "Departure Alarm" to simply **"Alarm"**.
  * Add quick time box with AM/PM options instead of only manual typing.
  * Tweak minutes by 1 minute on each up/down arrow press, with manual input flexibility for both hours and minutes.
* **Implementation**:
  * Updated [`src/components/DepartureAlarmCard.tsx`](./src/components/DepartureAlarmCard.tsx) to label the card as **Alarm**.
  * Built dual-control time steppers (arrows for ±1 min / ±1 hr alongside direct numeric typing).
  * Added AM/PM segmented controls and context-aware quick chips.

---

### Step 2: Addressing Instructor Feedback
* **User Request**:
  * Instructor's feedback: *"You are not focusing on the real challenges yet. For instance, what sort of traffic and weather data from the past can be accessed with some API, or what forecasts are available publicly and can be used in your calculation... update your slides... show how you can access and process those data."*
  * Instruction: Calibrate specifically for **Bangladesh / Dhaka metropolitan area**.
* **Implementation**:
  * **Weather Intelligence**: Integrated **Open-Meteo High-Resolution NWP API** (`timezone=Asia/Dhaka`, 7-day hourly forecast) + **Bangladesh Meteorological Department (BMD)** 30-year seasonal historical baseline.
  * **Traffic Intelligence**: Connected **Google Routes API v2** passing future `departureTime` to query historical day-of-week road telemetry + built the **Dhaka Urban Traffic Congestion Model** modeling Bangladesh's Sunday–Thursday workweek (1.65× morning rush, 1.70× evening rush, 1.25× Friday Juma).
  * **Commute Forecast Card**: Built [`src/components/CommuteForecastCard.tsx`](./src/components/CommuteForecastCard.tsx) to transparently show the forecast, historical notes, traffic pattern, and math breakdown.

---

### Step 3: Predictive Planning vs. Present Time
* **User Request**:
  * Confirmed that future trip calculations use **future weather forecasts** (atmospheric physics simulations) and **past traffic patterns** (day-of-week recurrent human commute habits).

---

### Step 4: Today's Time & "Go Right Now" Engine
* **User Request**:
  * Allow planning for today or immediate departure: *"i should be able to inpute todays time also, say I wanna go there right now"*.
* **Implementation**:
  * Added a dedicated **"⚡ Go Right Now"** button in [`src/components/TripPlannerCard.tsx`](./src/components/TripPlannerCard.tsx) that immediately switches calculation to **live real-time conditions** (live weather + live traffic).
  * Added an `⚡ LEAVE NOW (IMMEDIATE)` banner when departure is due within 2–3 minutes.

---

### Step 5: Multi-Day Planning (Upcoming 7 Days)
* **User Request**:
  * *"I should be able to add. date, time of upcoming 7 days, the app should let me input destination and time or date to go there up to upcoming 7 days"*.
* **Implementation**:
  * Built a horizontal scrollable **7-Day Date Strip** in [`src/components/TripPlannerCard.tsx`](./src/components/TripPlannerCard.tsx) (Today, Tomorrow, +2..+6 days) that seamlessly binds with Open-Meteo's 168-hour forecast and Dhaka's day-of-week traffic model.

---

### Step 6: Presentation Slides for the Instructor
* **User Request**:
  * Create a concise 4-page slide deck explaining the variables considered, the APIs used, how data is accessed and processed, and a real-world Dhaka calculation example.
* **Implementation**:
  * Created [`PRESENTATION_SLIDES.md`](./PRESENTATION_SLIDES.md) for Google Slides / PowerPoint.
  * Created [`PRESENTATION_SLIDES.html`](./PRESENTATION_SLIDES.html) with a built-in "Print / Save as PDF" button.

---

### Step 7: Deep Audit & Edge-Case Hardening
* **User Request**:
  * Double-check the departure calculator, verify alarm triggering, and fix any flaws.
* **Implementation**:
  * Fixed an Open-Meteo timestamp timezone bug by enforcing `+06:00` parsing.
  * Clamped immediate departure alarms (`triggerDate <= Date.now()`) to ring within 1.5 seconds instead of being skipped by the 2-minute foreground window check.
  * Enhanced foreground monitoring to 1-second intervals with `useRef` loop-prevention locks.
  * Added native hardware `Vibration` patterns alongside synthesized audio chimes.

---

### Step 8: Google Maps-Style Place Autocomplete
* **User Request**:
  * When typing destinations, show place suggestions with location pin icons and city details just like the Google Maps app (provided screenshot searching `"debe"`).
* **Implementation**:
  * Built [`src/services/places.ts`](./src/services/places.ts) integrating:
    1. Built-in instant local database for Bangladesh (NSU, Govt. Debendra College Manikganj, UIU, AIUB, BUET, DU, Dhanmondi, etc.).
    2. OpenStreetMap Photon geocoder biased to Bangladesh for zero-key, live autocomplete across Bangladesh.
    3. Google Places API fallback.
  * Updated [`src/components/TripPlannerCard.tsx`](./src/components/TripPlannerCard.tsx) with a dropdown containing location pin icons, bold names, area subheadings, and a clear `✕` button.
