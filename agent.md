# DynamicScheduler — Agent & Collaborator Guide (`agent.md`)

Welcome to **DynamicScheduler**! This document provides complete, high-fidelity context for human collaborators and autonomous AI coding agents (such as Antigravity, Cursor, GitHub Copilot, Windsurf, Claude Code, and Devin) to understand, develop, debug, and extend this codebase efficiently.

---

## 📌 Executive Summary & Architecture Overview

**DynamicScheduler** is an intelligent mobile executive assistant built with **React Native (0.86)** and **Expo SDK 57**. It solves the problem of late arrivals by continuously orchestrating calendar events, real-time GPS locations, live road traffic, and adverse weather conditions (specifically rainfall and precipitation). It feeds this multidimensional context into **Google Gemini AI** to produce human-readable, context-aware departure advisories and schedule precise device notifications.

### Core Value Proposition
Instead of a simple static reminder like *"Meeting at 2:00 PM"*, DynamicScheduler provides proactive intelligence:
> *"Depart by 1:18 PM (22 minutes earlier than standard) because moderate rain combined with a 14-minute traffic bottleneck on Route 4 increases total transit time to 42 minutes."*

### Key Architectural Pillars
1. **Multi-Source Context Ingestion**:
   - **Google Calendar**: Upcoming meetings, start/end timestamps, and destination locations.
   - **Phone GPS**: High-precision device coordinates and reverse-geocoded addresses via `expo-location`.
   - **Open-Meteo & OpenWeatherMap**: Real-time precipitation, rain intensity (mm/h), weather codes, and probability.
   - **Google Maps Routes & Directions**: Live traffic congestion, duration in traffic, and bottlenecks.
2. **Gemini AI Reasoning Engine**:
   - Synthesizes all data vectors into a structured departure plan with personalized reasoning and urgency levels.
   - Generates executive welcome briefings upon sign-in.
3. **Android Advance Notifications**:
   - Configured Android notification channels (`departure-alerts`) with HIGH importance, sound, and custom vibration.
   - Schedules alerts at the computed alert time and offers one-tap instant test alerts.
4. **Resilient Fallback Design (Zero-Key Readiness)**:
   - Built to run seamlessly immediately upon cloning: includes a one-tap **Demo Mode**, fallback mock calendar events, zero-key weather via Open-Meteo, algorithmic traffic calculation via Haversine distance, and rule-based heuristic explanations if external API keys are unavailable.
5. **Supabase Integration**:
   - Cloud user authentication (Google OAuth) and PostgreSQL persistence with Row-Level Security (RLS) for departure alerts and user profiles.

---

## 🛠️ Technology Stack & Versions

| Layer | Technology | Version / Details |
|---|---|---|
| **Framework** | Expo (Managed Native Prebuild) | SDK `~57.0.26` |
| **Runtime** | React Native | `0.86.3` (React `19.2.3`) |
| **Language** | TypeScript | `~6.0.3` (Strict mode enabled) |
| **Navigation** | State-driven Root Navigator | Custom switch in [`App.tsx`](./App.tsx) *(Note: NOT Expo Router)* |
| **Backend & Auth** | Supabase | `@supabase/supabase-js` `^2.117.2`, `expo-auth-session`, `expo-web-browser` |
| **Storage** | AsyncStorage | `@react-native-async-storage/async-storage` `^3.1.1` |
| **Location & Maps** | `expo-location` + Google Routes API v2 | Google Directions API + Open-Meteo geocoding |
| **AI / LLM** | Google Gemini API | REST model `gemini-flash-latest:generateContent` |
| **Notifications** | `expo-notifications` | `^57.0.21` (High-importance Android channels) |
| **Orientation & Safe Area** | `expo-screen-orientation` + `react-native-safe-area-context` | Locked to `PORTRAIT_UP`; edge-to-edge room for status bar & 3-button nav bar |
| **CI / CD** | GitHub Actions | Android Debug APK automated build pipeline |

---

## 📁 Repository Directory Structure

```text
DynamicScheduler/
├── .github/
│   └── workflows/
│       └── build-android.yml    # CI/CD: Automated Android Debug APK builder
├── android/                     # Generated native Android project (Prebuild)
├── assets/                      # App icons, splash screens, and adaptive icons
├── src/
│   ├── components/              # Modular UI components
│   │   ├── AiWelcomeCard.tsx    # Executive briefing card powered by Gemini
│   │   ├── CurrentLocationCard.tsx # Real-time device GPS coordinates & reverse geocoding
│   │   ├── DepartureAdvisoryCard.tsx # Detailed departure plan, weather pills, traffic badge, test alert
│   │   ├── EventCard.tsx        # Calendar event selector card
│   │   ├── Header.tsx           # Dashboard app bar with avatar, settings gear, and sign-out
│   │   └── SettingsModal.tsx    # In-app API keys & buffer configuration modal
│   ├── config/
│   │   ├── constants.ts         # Default keys, storage keys, notification channel IDs
│   │   └── theme.ts             # Centralized design tokens (colors, radii, shadows)
│   ├── screens/
│   │   ├── HomeScreen.tsx       # Primary dashboard with pull-to-refresh & event carousel
│   │   └── LoginScreen.tsx      # Google OAuth login & 1-tap instant Demo Mode
│   ├── services/
│   │   ├── gemini.ts            # Gemini API integration & context prompt engineering
│   │   ├── googleCalendar.ts    # Google Calendar REST API & mock event generator
│   │   ├── googleMaps.ts        # Google Routes v2 / Directions & Haversine fallback
│   │   ├── location.ts          # Device location fetching & address geocoding
│   │   ├── notifications.ts     # Expo notifications & Android notification channel setup
│   │   ├── orchestrator.ts      # Core pipeline binding location, weather, traffic, AI & alerts
│   │   ├── storage.ts           # AsyncStorage abstraction for user, settings, & tokens
│   │   ├── supabase.ts          # Supabase client, Google OAuth session handler, DB persistence
│   │   └── weather.ts           # Open-Meteo REST API, WMO rain mapping, OpenWeather fallback
│   └── types/
│       └── index.ts             # Strict TypeScript models for the entire app
├── .env.example                 # Environment variables template
├── App.tsx                      # App entry point, auth bootstrap, and root navigation
├── AGENTS.md                    # Project instructions recognized by agentic systems
├── agent.md                     # Agent & collaborator context documentation (this file)
├── app.json                     # Expo configuration, permissions, plugins, bundle ID
├── index.ts                     # Expo root register component
├── package.json                 # Dependency manifest and scripts
├── supabase_schema.sql          # PostgreSQL schema and RLS policies for Supabase
└── tsconfig.json                # TypeScript compiler configuration
```

---

## 🔄 Core Pipeline & Data Flow

The entire dynamic scheduling engine revolves around [`src/services/orchestrator.ts`](./src/services/orchestrator.ts). When the user selects an event on [`src/screens/HomeScreen.tsx`](./src/screens/HomeScreen.tsx), the following sequence executes:

```mermaid
flowchart TD
    A["Event Selected (CalendarEvent)"] --> B["1. Resolve Destination Coordinates (location.ts)"]
    B --> C["2. Fetch Weather & Rain Status (weather.ts)"]
    B --> D["3. Fetch Live Traffic & Delays (googleMaps.ts)"]
    C --> E["4. Synthesize Context with Gemini AI (gemini.ts)"]
    D --> E
    E --> F["5. Compute Recommended Departure & Alert Time"]
    F --> G["6. Schedule Android Notification (notifications.ts)"]
    F --> H["7. Record Plan to Supabase Database (supabase.ts)"]
    G --> I["UI Updated with DepartureAdvisoryCard"]
    H --> I
```

### Departure Calculation Algorithm
1. **Standard Transit Time**: Obtained from Google Maps Routes API (or Haversine distance simulation).
2. **Traffic Bottlenecks**: Added via `trafficDelayMinutes`.
3. **Dynamic Rain Guard**:
   - If rainfall is detected via Open-Meteo WMO codes (`51-67`, `80-82`, `95-99`):
   - Rain intensity > 3 mm/h adds **+15 minutes buffer**.
   - Light rain / drizzle adds **+10 minutes buffer**.
4. **Advance Notice Buffer**: User-configured cushion (default: **15 minutes**).
5. **Formulas**:
   $$\text{Total Lead Minutes} = \text{durationInTrafficMinutes} + \text{dynamicBufferMinutes}$$
   $$\text{Recommended Departure} = \text{Event Start Time} - \text{Total Lead Minutes}$$
   $$\text{Alert Time} = \text{Recommended Departure} - \text{Advance Notice Minutes}$$

---

## 🌐 External Services & Fallback Architecture

DynamicScheduler is engineered with a **zero-failure policy**: missing API keys or offline states will never crash the application.

### 1. Authentication & User Session (`supabase.ts`)
- **Primary**: Supabase Google OAuth with requested scopes:
  - `https://www.googleapis.com/auth/calendar.readonly`
  - `https://www.googleapis.com/auth/userinfo.email`
  - `https://www.googleapis.com/auth/userinfo.profile`
- **Fallback**: **One-Tap Demo Mode** creates a mock authenticated profile (`Demo Executive`, ID `demo-user-12345`) and stores mock credentials in AsyncStorage.

### 2. Google Calendar (`googleCalendar.ts`)
- **Primary**: Queries `https://www.googleapis.com/calendar/v3/calendars/primary/events` with the OAuth `provider_token`.
- **Fallback**: Returns structured mock calendar events covering current day and next morning with realistic meeting addresses.

### 3. Weather & Rain Detection (`weather.ts`)
- **Primary**: **Open-Meteo REST API** (`https://api.open-meteo.com/v1/forecast?latitude=...&longitude=...&current=temperature_2m,precipitation,weather_code,wind_speed_10m`).
  - **Does NOT require any API key.** Free, high-accuracy, and globally available.
  - Maps WMO numeric weather codes to human conditions and boolean `hasRain`.
- **Optional**: OpenWeatherMap API (used if user provides `EXPO_PUBLIC_OPENWEATHER_API_KEY`).

### 4. Google Maps & Traffic (`googleMaps.ts`)
- **Primary**: Modern Google Routes API v2 (`https://routes.googleapis.com/directions/v2:computeRoutes`), falling back to Directions API (`https://maps.googleapis.com/maps/api/directions/json`).
- **Fallback**: Haversine formula calculates geographical distance; an intelligent traffic simulator introduces realistic urban rush-hour delays (5–18 minutes) and routes.

### 5. Gemini AI Intelligence (`gemini.ts`)
- **Primary**: Calls Google Generative Language API endpoint:
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=<KEY>`
  - Generates context-aware executive welcome greetings.
  - Synthesizes departure recommendations into clean JSON objects with reasoning statements and urgency levels (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
- **Fallback**: Algorithmic rules engine generates natural-language departure explanations directly on the client device.

### 6. Notifications (`notifications.ts`)
- Registers Android notification channel:
  - ID: `departure-alerts`
  - Name: `Context-Aware Departure Alerts`
  - Importance: `AndroidImportance.HIGH`
  - Vibration pattern: `[0, 250, 250, 250]`
  - Color: `#6366F1`
- Supports both **scheduled notifications** (triggers at calculated departure alert time) and an **immediate test notification** button in the UI.

---

## ⚙️ Environment Variables & Settings

The project supports configuration both through `.env` files and through the in-app **Settings Modal** (accessible via the gear icon in the header or on the login screen):

```bash
# Supabase Configuration
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Google & Gemini AI Studio Keys
EXPO_PUBLIC_GEMINI_API_KEY=AIzaSyYourGeminiApiKey
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=AIzaSyYourGoogleMapsApiKey

# Optional Weather API (Open-Meteo works without any key)
EXPO_PUBLIC_OPENWEATHER_API_KEY=
```

### Database Schema
If connecting a real Supabase backend, execute [`supabase_schema.sql`](./supabase_schema.sql) in your Supabase SQL Editor. It creates:
- `public.user_profiles` (with RLS)
- `public.trip_departure_alerts` (with RLS and indexes on `user_id` and `alert_time`)

---

## 💻 Developer Commands & Verification Runbook

Always follow these command guidelines when running or modifying the project:

```bash
# 1. Install dependencies (standard npm)
npm install

# 2. Strict TypeScript typechecking (ALWAYS run before concluding tasks)
npm run typecheck

# 3. Start Expo development server
npm start

# 4. Run on Android device or emulator
npm run android

# 5. Clean native Android prebuild (if updating native plugins/permissions)
npx expo prebuild --platform android --clean
```

> [!IMPORTANT]
> **Navigation Note**: This app does **NOT** use Expo Router or file-based routing. Do not create routes in `src/app/`. Navigation is handled directly in [`App.tsx`](./App.tsx) based on user authentication state.

---

## 🎨 Design System & UI Patterns

All styling references design tokens in [`src/config/theme.ts`](./src/config/theme.ts). Never hardcode random hex colors in components.

### Palette Reference
- **Background**: `theme.colors.background` (`#F8FAFC`, Crisp light slate base)
- **Surfaces**: `theme.colors.surface` (`#FFFFFF`), `theme.colors.surfaceMuted` (`#F1F5F9`)
- **Primary / Brand**: `theme.colors.primary` (`#4F46E5`, Indigo), `theme.colors.primaryLight` (`#EEF2FF`)
- **Text**: `theme.colors.textPrimary` (`#0F172A`), `theme.colors.textSecondary` (`#475569`), `theme.colors.textMuted` (`#94A3B8`)
- **Semantic States**:
  - Success: `theme.colors.success` (`#059669`, Emerald)
  - Warning / Moderate Traffic: `theme.colors.warning` (`#D97706`, Amber)
  - Danger / Heavy Traffic: `theme.colors.danger` (`#DC2626`, Crimson)
  - Info / Weather: `theme.colors.info` (`#0284C7`, Sky Blue)

---

## 📋 Common Collaborator / Agent Tasks

### 1. Adding a New Service or API
- Define interfaces in [`src/types/index.ts`](./src/types/index.ts).
- Create the service module under [`src/services/`](./src/services/).
- Ensure every external call has a fallback in case the API key is missing or the network fails.
- Wire the service into [`src/services/orchestrator.ts`](./src/services/orchestrator.ts) or [`src/screens/HomeScreen.tsx`](./src/screens/HomeScreen.tsx).

### 2. Modifying Gemini AI Prompts
- Edit [`src/services/gemini.ts`](./src/services/gemini.ts).
- Ensure the prompt requests JSON or parses cleanly using regex/try-catch.
- Always preserve the heuristic algorithmic fallback so offline/keyless users still receive rich advice.

### 3. Adding Native Android Permissions
- Modify `android.permissions` and `plugins` in [`app.json`](./app.json).
- Run `npx expo prebuild --platform android --clean` to re-sync the native `android/` directory.

### 4. Updating GitHub Actions CI/CD
- Inspect [`.github/workflows/build-android.yml`](./.github/workflows/build-android.yml).
- The workflow compiles a clean Android debug APK with Node 20, Java 17, and Gradle `assembleDebug`.


---

## 🚀 Automated Production Release Workflow ("Push to Production")

Whenever the user states **"push to production"**, **"release update"**, or **"deploy to production"**, the assistant MUST automatically execute the following 4-step pipeline:

1. **Verify Code & Types**: `npm run typecheck && npm run build:web`
2. **Synchronize & Bump Version**: `npm run version:bump`
3. **Stage, Commit & Push to Main with Release Tag**:
   ```bash
   NEW_VER=$(node -p "require('./package.json').version")
   git add .
   git commit -m "release: v${NEW_VER} - production update"
   git tag "v${NEW_VER}"
   git push origin main --tags
   ```
4. **Confirm to User & Provide Links**: Provide GitHub Actions tracking URL and release notes.
