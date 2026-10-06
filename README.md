# DynamicScheduler 🚀

An intelligent React Native Android app that synchronizes with your **Google Calendar**, tracks your **phone's GPS location**, queries **live weather (rain/precipitation)** and **Google Maps live traffic**, and leverages **Gemini AI** to calculate optimal advance departure times with full context awareness.

---

## 🌟 Key Features

1. **Supabase & Google Auth**:
   - Secure login via Google OAuth requesting Google Calendar read scopes (`https://www.googleapis.com/auth/calendar.readonly`).
   - Built-in instant **Demo Mode** for evaluation without external credentials.
   - Profile & departure alert history saved to Supabase Postgres with Row Level Security (RLS).

2. **Google Calendar Event Extraction**:
   - Scans upcoming meetings and events.
   - Extracts destination locations and scheduled start times.

3. **Phone GPS Location**:
   - Real-time device location tracking via `expo-location`.
   - Reverse-geocoding for clear street and city origin coordinates.

4. **Live Weather & Rain Guard**:
   - High-precision weather forecasting via Open-Meteo (zero API key needed) and OpenWeatherMap.
   - Detects active rainfall, precipitation probability, and intensity.
   - Automatically factors extra travel buffers during wet road conditions.

5. **Google Maps Live Traffic**:
   - Google Directions & Traffic APIs query live route bottlenecks, distances, and delays.
   - Fallback traffic simulation engine when running offline.

6. **Gemini AI Context-Aware Departure Intelligence**:
   - Personalized executive assistant welcome message upon login.
   - Multimodal contextual reasoning explaining *why* you need to depart early:
     > *"Depart by 1:18 PM (22 minutes earlier than standard) because moderate rain combined with a 14-minute traffic bottleneck on Route 4 increases total transit time to 42 minutes."*

7. **Android Advance Notifications**:
   - Configured Android notification channels (`departure-alerts`) with high priority, sound, and vibration.
   - Schedules alerts at the calculated departure time.
   - Includes a **"Test Alert"** button for immediate verification on your device.

---

## 🛠️ Tech Stack

- **Framework**: React Native 0.86 / Expo SDK 57 (Managed Native Prebuild)
- **Language**: TypeScript (100% strict typecheck verified)
- **Database & Auth**: Supabase (`@supabase/supabase-js`, `expo-auth-session`)
- **AI Engine**: Google Gemini API (`gemini-1.5-flash`)
- **Mapping & Traffic**: Google Maps Directions API & `expo-location`
- **Weather**: Open-Meteo REST API & OpenWeatherMap
- **Notifications**: `expo-notifications`
- **CI/CD**: GitHub Actions Android APK Builder (`.github/workflows/build-android.yml`)

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Verify TypeScript
```bash
npm run typecheck
```

### 3. Run Locally
```bash
# Start Expo development server
npm start

# Run on Android emulator or connected device
npm run android
```

---

## ⚙️ Configuration & API Keys

You can supply API keys either via an `.env` file or directly through the in-app **Settings Modal** (gear icon):

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set your keys:
   - `EXPO_PUBLIC_SUPABASE_URL`: Your Supabase Project URL
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase Anon Public Key
   - `EXPO_PUBLIC_GEMINI_API_KEY`: Google AI Studio Gemini API Key
   - `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`: Google Cloud Maps Directions API Key
   - `EXPO_PUBLIC_OPENWEATHER_API_KEY`: (Optional)

3. For Supabase Database tables, run the contents of [supabase_schema.sql](./supabase_schema.sql) in your Supabase SQL Editor.

---

## 🤖 GitHub Actions APK Build

The project includes an automated GitHub Actions CI/CD workflow at [`.github/workflows/build-android.yml`](./.github/workflows/build-android.yml):

- Runs **TypeScript typecheck** (`npm run typecheck`)
- Sets up **JDK 17** & **Android SDK**
- Executes clean native prebuild (`npx expo prebuild --platform android --clean`)
- Compiles the Android debug APK (`./gradlew assembleDebug`)
- Uploads the installable APK directly to GitHub Actions build artifacts for one-click download!
