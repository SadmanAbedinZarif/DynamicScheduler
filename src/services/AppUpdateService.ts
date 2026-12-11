import { Platform, Linking, NativeModules, DeviceEventEmitter } from 'react-native';
import { getSupabaseClient } from './supabase';
import { getStoredSettings } from './storage';

// In-app version tracking constants (managed automatically by scripts/bump-version.js)
export const CURRENT_APP_VERSION = "1.0.11";
export const CURRENT_BUILD_NUMBER = 12;

export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  versionCode: number;
  downloadUrl: string;
  releaseNotes: string;
  apkSizeMb: string;
  checkFailed?: boolean;
  errorMessage?: string;
}

export interface DownloadProgress {
  percent: number;
  bytesRead: number;
  totalBytes: number;
}

/**
 * Compares two semantic version strings (e.g. "1.0.1" vs "1.0.0")
 * Returns 1 if v1 > v2, -1 if v1 < v2, 0 if equal.
 */
export const compareSemver = (v1: string, v2: string): number => {
  const clean1 = (v1 || '').replace(/^v/i, '').trim();
  const clean2 = (v2 || '').replace(/^v/i, '').trim();

  const parts1 = clean1.split('.').map((n) => parseInt(n, 10) || 0);
  const parts2 = clean2.split('.').map((n) => parseInt(n, 10) || 0);

  const len = Math.max(parts1.length, parts2.length);
  for (let i = 0; i < len; i++) {
    const num1 = parts1[i] || 0;
    const num2 = parts2[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
};

/**
 * Queries Supabase database and fallback public storage for new production updates
 */
export const checkForAppUpdates = async (): Promise<AppUpdateInfo> => {
  const fallbackInfo: AppUpdateInfo = {
    hasUpdate: false,
    currentVersion: CURRENT_APP_VERSION,
    latestVersion: CURRENT_APP_VERSION,
    versionCode: CURRENT_BUILD_NUMBER,
    downloadUrl: '',
    releaseNotes: '',
    apkSizeMb: '',
  };

  try {
    const supabase = await getSupabaseClient();
    const settings = await getStoredSettings();
    const baseUrl = settings.supabaseUrl || 'https://ncahfqxhstivkhmxffgl.supabase.co';

    let latestVersion = '';
    let versionCode = 0;
    let downloadUrl = '';
    let releaseNotes = '';
    let apkSizeMb = '';

    // 1. Primary Strategy: Query Supabase Postgres table `app_updates`
    try {
      const { data, error } = await supabase
        .from('app_updates')
        .select('*')
        .order('published_at', { ascending: false })
        .limit(1);

      if (!error && data && data.length > 0) {
        const record = data[0];
        latestVersion = record.latest_version || '';
        versionCode = record.version_code || 0;
        downloadUrl = record.download_url || '';
        releaseNotes = record.release_notes || '';
        apkSizeMb = record.apk_size_mb || '';
      }
    } catch (dbErr) {
      console.warn('Database query for app_updates failed, using storage fallback:', dbErr);
    }

    // 2. Fail-Safe Fallback: Direct public storage fetch of version.json
    if (!latestVersion) {
      try {
        const versionJsonUrl = `${baseUrl.replace(/\/$/, '')}/storage/v1/object/public/app-releases/version.json`;
        const res = await fetch(versionJsonUrl, { headers: { 'Cache-Control': 'no-cache' } });
        if (res.ok) {
          const json = await res.json();
          latestVersion = json.latest_version || '';
          versionCode = json.version_code || 0;
          downloadUrl = json.download_url || '';
          releaseNotes = json.release_notes || '';
          apkSizeMb = json.apk_size_mb || '';
        }
      } catch (jsonErr) {
        console.warn('Fallback version.json check error:', jsonErr);
      }
    }

    // 3. GitHub Releases Fallback: Check latest public release tag & APK asset
    if (!latestVersion) {
      try {
        const ghRes = await fetch(
          'https://api.github.com/repos/SadmanAbedinZarif/DynamicScheduler/releases/latest',
          {
            headers: {
              Accept: 'application/vnd.github.v3+json',
              'User-Agent': 'DynamicScheduler-App',
            },
          }
        );
        if (ghRes.ok) {
          const ghData = await ghRes.json();
          const ghTag = (ghData.tag_name || '').replace(/^v/i, '').trim();
          const apkAsset = Array.isArray(ghData.assets)
            ? ghData.assets.find((a: any) => (a.name || '').endsWith('.apk'))
            : null;

          if (ghTag && apkAsset?.browser_download_url) {
            latestVersion = ghTag;
            downloadUrl = apkAsset.browser_download_url;
            releaseNotes = ghData.body || `Production Release v${ghTag}`;
            apkSizeMb = apkAsset.size
              ? `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB`
              : '40.0 MB';
          }
        }
      } catch (ghErr) {
        console.warn('Fallback GitHub Releases check error:', ghErr);
      }
    }

    // If all update sources failed to return a version, report server unreachable instead of false "up-to-date"
    if (!latestVersion) {
      return {
        ...fallbackInfo,
        latestVersion: '',
        checkFailed: true,
        errorMessage: 'Could not reach update server. Check network or Supabase setup.',
      };
    }

    // Default download URL fallback if not absolute
    if (!downloadUrl) {
      downloadUrl = `${baseUrl.replace(/\/$/, '')}/storage/v1/object/public/app-releases/DynamicScheduler.apk`;
    }

    const isNewer =
      compareSemver(latestVersion, CURRENT_APP_VERSION) > 0 ||
      (versionCode > 0 && versionCode > CURRENT_BUILD_NUMBER);

    return {
      hasUpdate: isNewer,
      currentVersion: CURRENT_APP_VERSION,
      latestVersion,
      versionCode,
      downloadUrl,
      releaseNotes: releaseNotes || `Production Release v${latestVersion}`,
      apkSizeMb: apkSizeMb || '28.5 MB',
    };
  } catch (err) {
    console.warn('checkForAppUpdates exception:', err);
    return fallbackInfo;
  }
};

/**
 * Checks if the app has permission to request package installs on Android 8.0+
 */
export const canInstallUnknownApps = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true;
  try {
    const { AppInstaller } = NativeModules;
    if (AppInstaller?.canInstallUnknownApps) {
      return await AppInstaller.canInstallUnknownApps();
    }
    return true;
  } catch (e) {
    console.warn('canInstallUnknownApps error:', e);
    return true;
  }
};

/**
 * Opens system settings for unknown app source installation
 */
export const openInstallPermissionSettings = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  try {
    const { AppInstaller } = NativeModules;
    if (AppInstaller?.openInstallPermissionSettings) {
      AppInstaller.openInstallPermissionSettings();
    } else {
      Linking.openSettings();
    }
  } catch (e) {
    Linking.openSettings();
  }
};

/**
 * Triggers the in-app update download and native installation
 * - On Web: triggers browser download
 * - On Android: downloads via native background stream, emits progress, and launches FileProvider installer
 */
export const triggerInAppUpdate = async (
  downloadUrl: string,
  targetVersion: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<boolean> => {
  if (!downloadUrl) {
    throw new Error('Download URL is empty.');
  }

  // 1. Web Platform
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `DynamicScheduler-${targetVersion}.apk`;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    }
    await Linking.openURL(downloadUrl);
    return true;
  }

  // 2. Native Android Module
  const { AppInstaller } = NativeModules;
  if (Platform.OS === 'android' && AppInstaller?.downloadAndInstall) {
    let subscription: any = null;
    if (onProgress) {
      subscription = DeviceEventEmitter.addListener(
        'AppInstallerProgress',
        (event: DownloadProgress) => {
          onProgress(event);
        }
      );
    }

    try {
      await AppInstaller.downloadAndInstall(downloadUrl, targetVersion);
      return true;
    } catch (nativeErr) {
      console.warn('Native AppInstaller download error, falling back to browser link:', nativeErr);
      await Linking.openURL(downloadUrl);
      return false;
    } finally {
      if (subscription) {
        subscription.remove();
      }
    }
  }

  // 3. Fallback (e.g. iOS or running in bare Expo Go without custom binary)
  await Linking.openURL(downloadUrl);
  return true;
};
