-- Supabase Database Schema for DynamicScheduler

-- 1. Create User Profiles Table
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for user profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = id);

-- 2. Create Trip Departure Alerts Table
CREATE TABLE IF NOT EXISTS public.trip_departure_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_title TEXT NOT NULL,
  destination TEXT NOT NULL,
  departure_time TIMESTAMPTZ NOT NULL,
  alert_time TIMESTAMPTZ NOT NULL,
  buffer_minutes INT NOT NULL DEFAULT 15,
  weather_has_rain BOOLEAN DEFAULT FALSE,
  weather_summary TEXT,
  traffic_delay_minutes INT DEFAULT 0,
  context_explanation TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for trip departure alerts
ALTER TABLE public.trip_departure_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can access their own departure alerts" ON public.trip_departure_alerts;
CREATE POLICY "Users can access their own departure alerts"
  ON public.trip_departure_alerts FOR ALL
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123')
  WITH CHECK (auth.uid()::text = user_id OR user_id = 'demo-user-123');

-- Indexing for fast retrieval
CREATE INDEX IF NOT EXISTS idx_departure_alerts_user_id ON public.trip_departure_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_departure_alerts_alert_time ON public.trip_departure_alerts(alert_time);


-- 3. Create In-App Updates Table (OTA updates)
CREATE TABLE IF NOT EXISTS public.app_updates (
  id SERIAL PRIMARY KEY,
  latest_version TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  download_url TEXT NOT NULL,
  release_notes TEXT,
  apk_size_mb TEXT,
  published_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

ALTER TABLE public.app_updates ENABLE ROW LEVEL SECURITY;

-- Allow public read access to app_updates so any client can check for updates
DROP POLICY IF EXISTS "Allow public read access to app_updates" ON public.app_updates;
CREATE POLICY "Allow public read access to app_updates"
  ON public.app_updates FOR SELECT
  TO public
  USING (true);

-- Allow authenticated/service role/CI to insert updates
DROP POLICY IF EXISTS "Allow service role to manage app_updates" ON public.app_updates;
DROP POLICY IF EXISTS "Allow release publishers to manage app_updates" ON public.app_updates;
CREATE POLICY "Allow release publishers to manage app_updates"
  ON public.app_updates FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_app_updates_published_at ON public.app_updates(published_at DESC);

-- 4. Create Public Storage Bucket for App Releases
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-releases',
  'app-releases',
  true,
  52428800,
  ARRAY['application/vnd.android.package-archive', 'application/json']
)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage RLS Policies
DROP POLICY IF EXISTS "Public Access to App Releases" ON storage.objects;
CREATE POLICY "Public Access to App Releases"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'app-releases');

DROP POLICY IF EXISTS "Publishers Upload to App Releases" ON storage.objects;
CREATE POLICY "Publishers Upload to App Releases"
  ON storage.objects FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'app-releases');

DROP POLICY IF EXISTS "Publishers Update App Releases" ON storage.objects;
CREATE POLICY "Publishers Update App Releases"
  ON storage.objects FOR UPDATE
  TO public
  USING (bucket_id = 'app-releases');


-- 5. Create User Events Table (Persistent Chatbot & Calendar Schedules)
CREATE TABLE IF NOT EXISTS public.user_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  destination TEXT NOT NULL,
  event_datetime TIMESTAMPTZ NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('one_time', 'repetitional')),
  recurrence_rule TEXT,
  google_event_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure column exists if table was previously created
ALTER TABLE public.user_events ADD COLUMN IF NOT EXISTS google_event_id TEXT;

-- Enable RLS for user_events
ALTER TABLE public.user_events ENABLE ROW LEVEL SECURITY;

-- Drop previous policies if re-running
DROP POLICY IF EXISTS "Users can select own events" ON public.user_events;
DROP POLICY IF EXISTS "Users can insert own events" ON public.user_events;
DROP POLICY IF EXISTS "Users can update own events" ON public.user_events;
DROP POLICY IF EXISTS "Users can delete own events" ON public.user_events;

-- RLS Policies: Authenticated users view/manage their own rows; Demo Mode also supported
CREATE POLICY "Users can select own events"
  ON public.user_events FOR SELECT
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123');

CREATE POLICY "Users can insert own events"
  ON public.user_events FOR INSERT
  WITH CHECK (auth.uid()::text = user_id OR user_id = 'demo-user-123');

CREATE POLICY "Users can update own events"
  ON public.user_events FOR UPDATE
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123');

CREATE POLICY "Users can delete own events"
  ON public.user_events FOR DELETE
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123');

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_events_user_id ON public.user_events(user_id);
CREATE INDEX IF NOT EXISTS idx_user_events_datetime ON public.user_events(event_datetime);


-- 6. Create User Settings Table (Home Location & Departure Prep Buffer)
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id TEXT PRIMARY KEY,
  home_location TEXT DEFAULT 'Bashundhara R/A, Dhaka',
  prep_buffer INT DEFAULT 15,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for user_settings
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own settings" ON public.user_settings;
CREATE POLICY "Users can manage own settings"
  ON public.user_settings FOR ALL
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123')
  WITH CHECK (auth.uid()::text = user_id OR user_id = 'demo-user-123');

CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON public.user_settings(user_id);


-- 7. Create User Trip History Table (Past Trips, Alarm Dispatches & Commute Telemetry)
CREATE TABLE IF NOT EXISTS public.user_trip_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_id TEXT,
  event_title TEXT NOT NULL,
  destination TEXT NOT NULL,
  origin_address TEXT,
  origin_lat DOUBLE PRECISION,
  origin_lng DOUBLE PRECISION,
  destination_lat DOUBLE PRECISION,
  destination_lng DOUBLE PRECISION,
  alarm_time TIMESTAMPTZ,
  alarm_stopped_at TIMESTAMPTZ,
  left_origin_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  prep_duration_minutes INT DEFAULT 0,
  travel_duration_minutes INT DEFAULT 0,
  total_duration_minutes INT DEFAULT 0,
  estimated_duration_minutes INT,
  traffic_delay_minutes INT DEFAULT 0,
  weather_summary TEXT,
  weather_has_rain BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'completed',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Upgrade existing table if columns missing
ALTER TABLE public.user_trip_history ADD COLUMN IF NOT EXISTS origin_lat DOUBLE PRECISION;
ALTER TABLE public.user_trip_history ADD COLUMN IF NOT EXISTS origin_lng DOUBLE PRECISION;
ALTER TABLE public.user_trip_history ADD COLUMN IF NOT EXISTS left_origin_at TIMESTAMPTZ;
ALTER TABLE public.user_trip_history ADD COLUMN IF NOT EXISTS prep_duration_minutes INT DEFAULT 0;
ALTER TABLE public.user_trip_history ADD COLUMN IF NOT EXISTS total_duration_minutes INT DEFAULT 0;

-- Enable RLS for user_trip_history
ALTER TABLE public.user_trip_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own trip history" ON public.user_trip_history;
CREATE POLICY "Users can manage own trip history"
  ON public.user_trip_history FOR ALL
  USING (auth.uid()::text = user_id OR user_id = 'demo-user-123')
  WITH CHECK (auth.uid()::text = user_id OR user_id = 'demo-user-123');

CREATE INDEX IF NOT EXISTS idx_trip_history_user_id ON public.user_trip_history(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_history_created_at ON public.user_trip_history(created_at DESC);

