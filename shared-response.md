# DynamicScheduler — Comprehensive Technical Project Report

---

## Executive Summary of Completed Work

```mermaid
flowchart TD
    subgraph ClientLayer["1. Presentation & Mobile Client Layer"]
        UI_Home["HomeScreen Dashboard"]
        UI_Plan["TripPlannerCard (7-Day Strip + 'Go Right Now')"]
        UI_Alarm["DepartureAlarmCard & Ringing Modal (Audio + Vibration)"]
        UI_Forecast["CommuteForecastCard (Transparent Math & Data Breakdown)"]
        UI_Map["GoogleMapRouteView (Interactive Route Map)"]
    end

    subgraph IntelligenceLayer["2. Commute Intelligence & Orchestration (orchestrator.ts)"]
        MATH["Deterministic Departure Math Engine"]
        GEMINI["Gemini 2.5 Flash Contextual Reasoning Engine"]
    end

    subgraph ServiceLayer["3. Data Ingestion & Integration Services"]
        AUTH["Supabase & Google OAuth 2.0 (supabase.ts)"]
        LOC["Expo Location & Geocoding (location.ts)"]
        AUTO["Place Autocomplete Engine (places.ts)"]
        WEATH["Open-Meteo 7-Day Hourly Forecast + BMD Climate (weather.ts)"]
        TRAFF["Google Routes v2 + Dhaka Workweek Congestion (googleMaps.ts)"]
        CAL["Google Calendar REST API v3 (googleCalendar.ts)"]
        NOTIF["Expo Notifications & Web Audio Chimes (alarmAudio.ts, notifications.ts)"]
    end

    ClientLayer <--> IntelligenceLayer
    IntelligenceLayer <--> ServiceLayer
```

---

## Question 1: What is Used in the Google Sign-In?

### Technical Implementation
* **Primary Authentication Broker**: **Supabase Auth** (`@supabase/supabase-js`) integrating Google OAuth 2.0.
* **Native Browser Flow**: **Expo WebBrowser** (`expo-web-browser`) combined with **Expo AuthSession / Crypto** (`expo-auth-session`, `expo-crypto`).
* **Source Files**: [`src/services/supabase.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/supabase.ts), [`src/screens/LoginScreen.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/screens/LoginScreen.tsx).

### How It Works Under the Hood
1. **OAuth 2.0 Handshake**: When the user taps **"Sign in with Google"**, the app invokes:
   ```typescript
   supabase.auth.signInWithOAuth({
     provider: 'google',
     options: {
       redirectTo: AuthSession.makeRedirectUri(),
       scopes: 'openid email profile https://www.googleapis.com/auth/calendar.readonly',
       queryParams: { access_type: 'offline', prompt: 'consent' },
     },
   });
   ```
2. **Deep-Link Redirection**: The browser opens Google’s OAuth consent screen. Upon approval, Google redirects back to the app via deep-link scheme.
3. **Session Persistence**: Supabase parses the returned authorization code, establishes a verified PostgreSQL user profile in the database, and caches the `googleAccessToken` and session tokens in device `AsyncStorage`.
4. **Keyless Demo Mode Bypass**: For academic evaluation, examiners can bypass OAuth by tapping **"Continue as Guest (Demo Mode)"**, initializing an authenticated mock commuter session (`demo_token_active`) without needing active Google Cloud credentials.

### Contribution to the Full Project
* Provides secure, passwordless authentication.
* Automatically authorizes the app to ingest the user's real class schedule from **Google Calendar** without building a custom backend server.

---

## Question 2: How We Are Getting the Current Location?

### Technical Implementation
* **Primary Package**: **`expo-location`** (`Location.requestForegroundPermissionsAsync`, `Location.getCurrentPositionAsync`, `Location.reverseGeocodeAsync`).
* **Source File**: [`src/services/location.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/location.ts).

### How It Works Step-by-Step
1. **Permission Request**: At app startup, the app checks and requests operating system foreground location permissions:
   ```typescript
   const { status } = await Location.requestForegroundPermissionsAsync();
   ```
2. **Balanced GPS Query**: If granted, it requests device GPS coordinates using balanced accuracy (`Location.Accuracy.Balanced`) to minimize battery consumption:
   ```typescript
   const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
   ```
3. **Reverse Geocoding**: The raw numerical coordinates $(\text{latitude}, \text{longitude})$ are passed to `Location.reverseGeocodeAsync` to resolve human-readable street and city names (e.g., *"Dhanmondi, Dhaka"* or *"Bashundhara R/A, Dhaka"*).
4. **Resilient Dhaka Fallback**: If permissions are denied, the phone GPS is disabled, or the app runs in an emulator, the system gracefully falls back to default Dhaka metropolitan coordinates ($23.8103^\circ\text{ N}, 90.4125^\circ\text{ E}$ — Bashundhara R/A) so the departure calculator never crashes.

### Contribution to the Full Project
* Supplies the spatial starting point $(x_0, y_0)$ from which route distance, free-flow drive duration, and corridor traffic bottlenecks are calculated.

---

## Question 3: How We Added the Live Maps & Place Autocomplete?

### Technical Implementation
* **Embedded Route Map View**: [`src/components/GoogleMapRouteView.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/components/GoogleMapRouteView.tsx).
* **Live Autocomplete Engine**: [`src/services/places.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/places.ts), [`src/components/TripPlannerCard.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/components/TripPlannerCard.tsx).

```mermaid
flowchart LR
    A["User types in Destination (e.g. 'debe')"] --> B["1. Instant Local Landmark Database (0ms latency)"]
    A --> C["2. Live Photon OpenStreetMap API (Biased to Dhaka)"]
    A --> D["3. Google Places API (if API Key provided)"]
    B & C & D --> E["Dropdown with Pin Icon, Bold Name & Suburb"]
    E --> F["One-Tap Selection -> Coordinates -> Map Route View"]
```

### How Live Maps Work Across Platforms
1. **Web Platform**: Embeds a responsive Google Maps iframe using dynamic URL encoding:
   ```typescript
   const mapUrl = `https://www.google.com/maps?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}&output=embed`;
   ```
   Renders the exact route geometry, flyovers, and turns directly inside the app.
2. **Mobile Platform (Android / iOS)**: Provides a native deep-linking card that invokes the external Google Maps application (`Linking.openURL('https://www.google.com/maps/dir/?api=1&origin=...&destination=...')`).

### How Google Maps-Style Autocomplete Works
* As the user types into the destination field, a debounced search (180ms) queries:
  * **Instant Bangladesh Local Catalog**: NSU, Govt. Debendra College Manikganj, AIUB, BRACU, BUET, DU, Dhanmondi 27, Mirpur 10, Uttara, etc.
  * **OpenStreetMap Photon Geocoder**: Public zero-key search biased to Bangladesh coordinates (`lat: 23.81, lon: 90.41`).
* Renders a suggestion box displaying the **location pin icon (`📍`)**, **bold place name**, and **district/city subtext** matching the Google Maps mobile interface.

### Contribution to the Full Project
* Eliminates user destination typing errors, resolves landmark coordinates accurately, and provides visual confirmation of the transit corridor.

---

## Question 4: How We Added the Alarm?

### Technical Implementation
* **Audio Synthesis Engine**: [`src/services/alarmAudio.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/alarmAudio.ts) (Web Audio API).
* **System Notification Engine**: [`src/services/notifications.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/notifications.ts) (`expo-notifications`).
* **Foreground Polling & UI**: [`src/components/DepartureAlarmCard.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/components/DepartureAlarmCard.tsx), [`src/components/AlarmRingingModal.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/components/AlarmRingingModal.tsx), [`src/screens/HomeScreen.tsx`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/screens/HomeScreen.tsx).

### How the Alarm Operates
1. **Automatic Scheduling First**: As soon as a trip is calculated, `orchestrator.ts` computes the exact departure timestamp and automatically schedules an alarm for that moment.
2. **Dual-Trigger Architecture**:
   * **Background System Notification**: On Android, schedules a local notification on a dedicated high-priority channel (`NOTIFICATION_CHANNELS.DEPARTURE_ALARM`) with maximum importance and custom vibration patterns.
   * **Foreground 1-Second Precision Poller**: An active `setInterval` evaluates every $1,000\text{ms}$ in `HomeScreen.tsx`. If the current time reaches or exceeds the calculated departure time, it immediately fires the full-screen ringing modal:
     ```typescript
     if (now >= triggerTime && !ringingModalVisible && lastRungAlarmIdRef.current !== activeAlarm.id) {
       triggerAlarmRing(activeAlarm);
     }
     ```
3. **Harmonic Audio Chimes (Zero-Asset Web Audio API)**: Uses native `AudioContext`, `OscillatorNode`, and `GainNode` to synthesize harmonic melodies on the fly without loading heavy MP3 assets:
   * *Gentle Chime* (Sine waves: E5, G#5, B5, E6).
   * *Radar Pulse* (Triangle waves: 880Hz $\rightarrow$ 1760Hz double-blips).
   * *Digital Classic* (Square waves: arpeggiated wake-up sequence).
4. **Physical Device Haptic Vibration**: Triggers device motor vibration pulses (`Vibration.vibrate([0, 500, 250, 500], true)`).
5. **Interactive Controls**: Users can tweak the alarm forward or backward by **$\pm 1$ minute**, manually type hours/minutes, toggle **AM/PM**, or select **Snooze (+5m)** and **"I'm Leaving"**.

### Contribution to the Full Project
* Transforms passive calculation numbers into an active, audible alert that physically prompts the commuter to step out the door on time.

---

## Question 5: How We Added the APIs, All Sources & Their Roles

| API / Data Source | Provider & Official Source | Access Protocol & Parameters | Purpose & Contribution to Project |
| :--- | :--- | :--- | :--- |
| **Open-Meteo High-Resolution Weather API** | [Open-Meteo Open Data Initiative](https://open-meteo.com) (Backed by ECMWF ERA5 & NOAA GFS models) | **REST GET** (Public, Zero-Key)<br>`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=precipitation_probability,rain,weather_code&timezone=Asia/Dhaka&forecast_days=7` | Fetches future hour-by-hour rain probability (%), rainfall intensity (mm/h), and WMO codes up to 7 days ahead for `Asia/Dhaka`. Powers the waterlogging buffer. |
| **Bangladesh Meteorological Department (BMD) Climate Baseline** | Bangladesh Meteorological Department, Ministry of Defence (Agargaon, Dhaka) | **Built-in Empirical Dataset**<br>(Based on BMD 30-Year Climatological Normals 1991–2020) | Identifies Dhaka seasonal climate baselines: Monsoon (Jun–Oct, ~55% rainy days, waterlogging), Pre-Monsoon (Mar–May, Kalbaishakhi squalls), and Dry Winter (Nov–Feb fog). |
| **Google Routes API v2** | Google Cloud Platform ([Google Maps Platform](https://developers.google.com/maps/documentation/routes)) | **REST POST** (API Key header)<br>`POST https://routes.googleapis.com/directions/v2:computeRoutes`<br>Payload: `{ origin, destination, departureTime: ISO_TIMESTAMP }` | Evaluates travel duration by passing future departure timestamps, triggering Google's multi-year historical day-of-week road telemetry models. |
| **Google Calendar REST API v3** | Google Workspace APIs | **REST GET** (Bearer token via Google OAuth 2.0)<br>`GET https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=...` | Ingests the student's scheduled classes, exams, and university meetings directly into the dynamic trip queue. |
| **Google Gemini 2.5 Flash AI API** | Google DeepMind / Google AI Studio | **REST POST** (Gemini API Key)<br>`POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` | Performs contextual natural language reasoning, urgency classification, and generates human commute briefings. |
| **OpenStreetMap & Komoot Photon Geocoder** | OpenStreetMap Foundation & Komoot | **REST GET** (Public, Zero-Key)<br>`GET https://photon.komoot.io/api/?q={query}&lat=23.81&lon=90.41&limit=5` | Powers live Google Maps-style place autocomplete across all Bangladesh districts without requiring paid billing keys. |
| **Supabase Postgres Database & Auth** | Supabase Cloud | **REST / WebSocket** (Anon Key)<br>`supabase.auth` and `supabase.from('trip_departure_alerts')` | Manages user authentication sessions and persists calculated commute plans to the cloud database. |

---

## Question 6: Full Explanation of How the Calculator Calculates

The core departure engine resides in [`src/services/orchestrator.ts`](file:///Users/zadarist/Documents/GitHub/DynamicScheduler/src/services/orchestrator.ts). It executes a **deterministic backward-scheduling algorithm**:

```mermaid
flowchart TD
    TargetArrival["1. Target Arrival Time (T_arrival, e.g. Sunday 8:00 AM)"]
    
    subgraph StepA["Step A: Predictive Transit Time"]
        Dist["Road Distance = Haversine × 1.38 (Dhaka Detour)"]
        BaseSpeed["Free-Flow Duration = Distance / 30 km/h"]
        RushModel["Dhaka Workweek Profile (Sun-Thu 7:30-10:30 AM = 1.65x delay)"]
        TransitTime["T_transit = 41 minutes"]
        Dist --> BaseSpeed --> RushModel --> TransitTime
    end

    subgraph StepB["Step B: Environmental Weather Penalty"]
        RainForecast["Open-Meteo Hourly Forecast: 3.2 mm/h Rain (65% prob)"]
        WaterlogCalc["Dhaka Waterlogging Penalty Function: Rain > 3mm/h"]
        RainBuffer["Buffer_rain = +20 minutes"]
        RainForecast --> WaterlogCalc --> RainBuffer
    end

    subgraph StepC["Step C: Human Preparation Buffer"]
        Cushion["Safety Cushion Buffer (Parking & Walking)"]
        CushionBuffer["Buffer_cushion = +10 minutes"]
        Cushion --> CushionBuffer
    end

    TargetArrival --> StepA
    TargetArrival --> StepB
    TargetArrival --> StepC

    TransitTime & RainBuffer & CushionBuffer --> SumLead["Total Lead Minutes = 41m + 20m + 10m = 71 minutes"]
    SumLead --> FinalCalc["Recommended Departure = 8:00 AM - 71m = 6:49 AM"]
    FinalCalc --> AlarmOutput["Automated Alarm Triggers at exactly 6:49 AM"]
```

### The Step-by-Step Mathematical Equations

#### 1. Destination Distance & Detour Factor ($D_{\text{road}}$)
Direct line-of-sight distance is calculated using the Haversine equation:
$$\Delta\sigma = 2 \arcsin \left( \sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos\phi_1\cos\phi_2\sin^2\left(\frac{\Delta\lambda}{2}\right)} \right), \quad D_{\text{Haversine}} = R \cdot \Delta\sigma$$
Because Dhaka's street network lacks a grid system and requires extensive flyover detours and U-turns, we apply Dhaka's empirical detour multiplier ($1.38\times$):
$$D_{\text{road}} = \max\left(2.2\text{ km}, \; D_{\text{Haversine}} \times 1.38\right)$$

#### 2. Free-Flow Duration ($T_{\text{free\_flow}}$)
Assuming an optimal city free-flow speed ($v_{\text{base}} \approx 30\text{ km/h}$):
$$T_{\text{free\_flow}} = \max\left(6\text{ min}, \; \frac{D_{\text{road}}}{30\text{ km/h}} \times 60\right)$$

#### 3. Predictive Traffic Duration ($T_{\text{transit}}$)
Evaluates the day of the week and hour:
$$T_{\text{transit}} = T_{\text{free\_flow}} \times \text{CongestionRatio}_{\text{Dhaka}}(\text{Day}, \text{Hour})$$
* **Sunday – Thursday Morning Rush (7:30–10:30 AM)**: $\text{CongestionRatio} = \mathbf{1.65}$
* **Sunday – Thursday Evening Rush (4:30–8:30 PM)**: $\text{CongestionRatio} = \mathbf{1.70}$
* **Friday Juma Prayer Flow (1:00–3:00 PM)**: $\text{CongestionRatio} = \mathbf{1.25}$

#### 4. Dhaka Road Waterlogging Rain Buffer ($\text{Buffer}_{\text{rain}}$)
Converts forecasted precipitation intensity ($I_{\text{rain}}$ in mm/h) into physical waterlogging delay minutes:
$$\text{Buffer}_{\text{rain}} = 
\begin{cases} 
20\text{ minutes}, & \text{if } I_{\text{rain}} > 3.0\text{ mm/h (Severe storm / road waterlogging)} \\
15\text{ minutes}, & \text{if } I_{\text{rain}} > 1.0\text{ mm/h (Moderate steady rain)} \\
10\text{ minutes}, & \text{if } I_{\text{rain}} > 0.1\text{ mm/h or } P_{\text{rain}} \ge 40\% \text{ (Passing showers)} \\
0\text{ minutes}, & \text{otherwise (Dry road conditions)}
\end{cases}$$

#### 5. Master Departure Time Equation
$$\text{Total Lead Minutes} = T_{\text{transit}} + \text{Buffer}_{\text{rain}} + \text{Buffer}_{\text{cushion}} \quad (\text{Buffer}_{\text{cushion}} = 10\text{ min default})$$

$$T_{\text{departure}} = T_{\text{arrival}} - \text{Total Lead Minutes}$$

$$T_{\text{alarm}} = T_{\text{departure}} - \text{UserPreparationOffset}$$

---

## Question 7: How We Are Utilizing All the Variables

| Variable Name | Symbol | Data Type | Extracted From | Mathematical Role in Calculator | Real-World Commute Impact |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Origin Coordinates** | $(x_0, y_0)$ | Float Pair | Phone GPS (`expo-location`) | Starting point for Haversine distance and Google Routes origin query. | Ensures calculation adapts if the student is at home, in a library, or at a café. |
| **Destination Coordinates** | $(x_1, y_1)$ | Float Pair | Autocomplete / Landmark Geocoder (`places.ts`) | Terminal point for distance and routing. | Accurately targets campus gates (e.g. NSU Bashundhara vs AIUB Kuratoli). |
| **Target Arrival Time** | $T_{\text{arrival}}$ | ISO Date | Google Calendar Event start / Trip Planner input | Base deadline from which all lead time minutes are subtracted backwards. | Defines the immutable arrival deadline (e.g. 8:00 AM class start). |
| **Target Day of Week** | $\text{Day}$ | Integer (0–6) | Extracted from $T_{\text{arrival}}$ (`date.getDay()`) | Dictates whether to apply Bangladesh workweek (Sun–Thu) or weekend (Fri/Sat) profiles. | Prevents treating Sunday morning as a quiet Western weekend. |
| **Target Hour Window** | $\text{Hour}$ | Float (0–23.9) | Extracted from $T_{\text{arrival}}$ (`hour + min/60`) | Selects the active rush hour multiplier ($\text{CongestionRatio}$). | Scales travel time higher during 7:30–10:30 AM and 4:30–8:30 PM peaks. |
| **Rain Intensity** | $I_{\text{rain}}$ | Float (mm/h) | Open-Meteo Hourly Forecast API | Directly determines the waterlogging penalty ($0\text{m}, 10\text{m}, 15\text{m}, \text{or } 20\text{m}$). | Prevents commuter stranding caused by submerged roads in Dhaka. |
| **Precipitation Probability** | $P_{\text{rain}}$ | Integer (0–100%) | Open-Meteo Hourly Forecast API | Secondary trigger for rain buffer if intensity is low but likelihood is high ($\ge 40\%$). | Accounts for passing squalls that slow rickshaw and bus transit. |
| **Climate Month** | $\text{Month}$ | Integer (0–11) | Extracted from $T_{\text{arrival}}$ (`date.getMonth()`) | Selects BMD historical baseline (Monsoon, Kalbaishakhi, or Dry Winter). | Provides seasonal context and risk assessment for Gemini AI briefings. |
| **Safety Cushion** | $\text{Buffer}_{\text{cushion}}$ | Integer (min) | User Settings (`AsyncStorage`, default: 10m) | Added directly to total lead time. | Covers walking from the car/rickshaw to the classroom, parking, and elevator wait. |
| **Alarm Offset** | $\text{Offset}$ | Integer (min) | User Alarm card stepper ($0, 5, 10\dots$) | Subtracted from departure time: $T_{\text{alarm}} = T_{\text{departure}} - \text{Offset}$. | Gives the commuter advance notice to put on shoes, grab their backpack, and lock up. |

---

### Academic Presentation Summary

If presenting this to your professors, you can conclude:

> *"DynamicScheduler moves beyond simplistic reactive alerting by formulating commute scheduling as an applied optimization problem. By linking Google OAuth identity and phone GPS with forward-looking Numerical Weather Prediction (Open-Meteo) and day-of-week historical traffic models calibrated to Bangladesh's Sunday–Thursday calendar, our system accurately predicts multi-day transit requirements and automatically dispatches precision alarms—ensuring students and commuters arrive punctually despite Dhaka's challenging urban infrastructure."*