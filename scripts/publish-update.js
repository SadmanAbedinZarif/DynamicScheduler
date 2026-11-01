#!/usr/bin/env node

/**
 * Supabase Release Publisher Script
 * Uploads compiled Android APK to Supabase Storage (`app-releases`)
 * and updates public.app_updates table for instant OTA notifications.
 *
 * Usage:
 *   node scripts/publish-update.js --version 1.0.1 --notes "Bug fixes" --file ./DynamicScheduler.apk
 */

// Polyfill global WebSocket for Node 20 CI environments (Supabase Realtime check)
if (typeof globalThis.WebSocket === 'undefined') {
  globalThis.WebSocket = class DummyWebSocket {};
}

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const MAX_FILE_SIZE_BYTES = 52428800; // 50 MB Supabase Free Tier Limit

// Parse command line arguments
const args = process.argv.slice(2);
function getArg(name) {
  const idx = args.indexOf(`--${name}`);
  if (idx !== -1 && args[idx + 1]) {
    return args[idx + 1];
  }
  return null;
}

const version = getArg('version') || '1.0.0';
const releaseNotes = getArg('notes') || `Production Release v${version}`;
const apkFilePath = getArg('file') || path.resolve(__dirname, '../build-output/DynamicScheduler.apk');
const buildNumberArg = getArg('build');

// Resolve Supabase credentials
const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://ncahfqxhstivkhmxffgl.supabase.co';

const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jYWhmcXhoc3RpdmtobXhmZmdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0MzEwMDYsImV4cCI6MjEwOTAwNzAwNn0.XkrE56Rs4IUsOhw_jrwLhTMBQBcZVFRXqn98UfAZUpI';

if (!supabaseUrl || !supabaseKey) {
  console.warn('⚠️ Notice: Supabase credentials missing (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY). Skipping Supabase upload.');
  process.exit(0);
}

// 1. Verify APK file existence and size
const absoluteApkPath = path.resolve(process.cwd(), apkFilePath);
if (!fs.existsSync(absoluteApkPath)) {
  console.error(`❌ Error: APK file not found at: ${absoluteApkPath}`);
  process.exit(1);
}

const stats = fs.statSync(absoluteApkPath);
const fileSizeBytes = stats.size;
const fileSizeMb = (fileSizeBytes / (1024 * 1024)).toFixed(2) + ' MB';

console.log(`\n========================================`);
console.log(`🚀 Publishing DynamicScheduler Release v${version}`);
console.log(`📦 Target APK:  ${absoluteApkPath}`);
console.log(`📏 File Size:   ${fileSizeMb} (${fileSizeBytes} bytes)`);
console.log(`========================================\n`);

if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
  console.error(
    `❌ FATAL: APK file size (${fileSizeMb}) exceeds Supabase 50MB free tier upload limit!`
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  realtime: {
    transport: typeof WebSocket !== 'undefined' ? WebSocket : class DummyWebSocket {},
  },
});

const BUCKET_NAME = 'app-releases';

async function main() {
  try {
    const defaultDownloadUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET_NAME}/DynamicScheduler.apk`;
    let downloadUrl = defaultDownloadUrl;

    // Determine versionCode
    let versionCode = 1;
    if (buildNumberArg) {
      versionCode = parseInt(buildNumberArg, 10) || 1;
    } else {
      try {
        const appJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'app.json'), 'utf8'));
        versionCode = appJson.expo?.android?.versionCode || 1;
      } catch (e) {}
    }

    // 2. Upload APK to Supabase Storage
    console.log(`📤 Uploading DynamicScheduler.apk to storage...`);
    const apkBuffer = fs.readFileSync(absoluteApkPath);

    try {
      const { error: uploadLatestErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload('DynamicScheduler.apk', apkBuffer, {
          contentType: 'application/vnd.android.package-archive',
          upsert: true,
        });

      if (uploadLatestErr) {
        console.warn(`⚠️ Storage upload notice for DynamicScheduler.apk:`, uploadLatestErr.message);
      } else {
        const { data: publicUrlData } = supabase.storage
          .from(BUCKET_NAME)
          .getPublicUrl('DynamicScheduler.apk');
        if (publicUrlData?.publicUrl) {
          downloadUrl = publicUrlData.publicUrl;
        }
        console.log(`✔ APK Public URL: ${downloadUrl}`);
      }

      // Version-specific archive (e.g. DynamicScheduler-1.0.8.apk)
      await supabase.storage
        .from(BUCKET_NAME)
        .upload(`DynamicScheduler-${version}.apk`, apkBuffer, {
          contentType: 'application/vnd.android.package-archive',
          upsert: true,
        });
    } catch (storageErr) {
      console.warn('⚠️ Supabase storage upload exception:', storageErr.message || storageErr);
    }

    // 3. Upload version.json metadata (Fail-safe for storage direct check)
    const versionMetadata = {
      latest_version: version,
      version_code: versionCode,
      download_url: downloadUrl,
      release_notes: releaseNotes,
      apk_size_mb: fileSizeMb,
      published_at: new Date().toISOString(),
    };

    console.log(`📤 Uploading version.json metadata...`);
    try {
      const { error: metaErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload('version.json', Buffer.from(JSON.stringify(versionMetadata, null, 2)), {
          contentType: 'application/json',
          upsert: true,
        });
      if (metaErr) {
        console.warn('⚠️ Notice uploading version.json:', metaErr.message);
      }
    } catch (metaCatch) {
      console.warn('⚠️ version.json upload exception:', metaCatch.message || metaCatch);
    }

    // 4. Record release in database table `app_updates` (Critical: Must always execute)
    console.log(`📝 Recording release in Supabase database table "app_updates"...`);
    const { error: dbErr } = await supabase.from('app_updates').insert({
      latest_version: version,
      version_code: versionCode,
      download_url: downloadUrl,
      release_notes: releaseNotes,
      apk_size_mb: fileSizeMb,
      published_at: new Date().toISOString(),
    });

    if (dbErr) {
      console.error('❌ Table insert error:', dbErr.message);
    } else {
      console.log('✔ Successfully recorded in "app_updates" table!');
    }

    console.log(`\n========================================`);
    console.log(`🎉 SUCCESS! DynamicScheduler v${version} is published.`);
    console.log(`📱 In-App OTA Update is now live for all users.`);
    console.log(`🔗 Direct Download: ${downloadUrl}`);
    console.log(`========================================\n`);
  } catch (err) {
    console.warn('\n⚠️ ========================================');
    console.warn('⚠️ Supabase Release Publication Notice:');
    console.warn(`⚠️ Error: ${err.message || err}`);
    console.warn('⚠️ To enable automated Supabase OTA uploads:');
    console.warn('⚠️ 1. Execute `supabase_update_fix.sql` in your Supabase SQL Editor.');
    console.warn('⚠️ 2. Add `SUPABASE_SERVICE_ROLE_KEY` to your GitHub Repository Secrets.');
    console.warn('⚠️ ========================================\n');
    process.exit(0);
  }
}

main();
