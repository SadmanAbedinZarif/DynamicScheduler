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

CREATE POLICY "Users can access their own departure alerts"
  ON public.trip_departure_alerts FOR ALL
  USING (auth.uid()::text = user_id);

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
