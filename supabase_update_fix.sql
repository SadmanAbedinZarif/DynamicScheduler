-- ==============================================================================
-- DynamicScheduler: Supabase In-App OTA Update System Setup
-- Run this script in your Supabase Dashboard SQL Editor (https://supabase.com/dashboard)
-- ==============================================================================

-- 1. Create In-App Updates Table
CREATE TABLE IF NOT EXISTS public.app_updates (
  id SERIAL PRIMARY KEY,
  latest_version TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  download_url TEXT NOT NULL,
  release_notes TEXT,
  apk_size_mb TEXT,
  published_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.app_updates ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Public Read Access (so existing APKs like v1.0.5 can check updates)
DROP POLICY IF EXISTS "Allow public read access to app_updates" ON public.app_updates;
CREATE POLICY "Allow public read access to app_updates"
  ON public.app_updates FOR SELECT
  TO public
  USING (true);

-- 4. Policy: Allow Inserts & Updates (for CI/CD automated releases)
DROP POLICY IF EXISTS "Allow release publishers to manage app_updates" ON public.app_updates;
CREATE POLICY "Allow release publishers to manage app_updates"
  ON public.app_updates FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_app_updates_published_at ON public.app_updates(published_at DESC);

-- 5. Create Public Storage Bucket for APK files ('app-releases')
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-releases',
  'app-releases',
  true,
  52428800, -- 50 MB
  ARRAY['application/vnd.android.package-archive', 'application/json']
)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 6. Storage Policies: Allow Public Download & CI Uploads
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

-- 7. Register Production Releases (v1.0.8)
-- This immediately enables existing installs to detect and prompt for the update!
INSERT INTO public.app_updates (latest_version, version_code, download_url, release_notes, apk_size_mb, published_at)
VALUES (
  '1.0.8',
  9,
  'https://ncahfqxhstivkhmxffgl.supabase.co/storage/v1/object/public/app-releases/DynamicScheduler.apk',
  'DynamicScheduler Production Release v1.0.8:\n• Removed exposed API key inputs from user settings for complete security\n• Automated OTA in-app update engine with multi-tier fallback\n• Integrated high-precision Dhaka traffic and rain delay heuristics',
  '40.1 MB',
  NOW()
);
  NOW()
);
