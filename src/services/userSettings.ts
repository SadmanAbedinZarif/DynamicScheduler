import { UserSettingsRecord } from '../types';
import { getSupabaseClient } from './supabase';
import { getStoredUserSettings, saveStoredUserSettings } from './storage';

export const DEFAULT_USER_SETTINGS: Omit<UserSettingsRecord, 'user_id'> = {
  home_location: 'Bashundhara R/A, Dhaka',
  prep_buffer: 15,
};

/**
 * Loads user settings:
 * 1. Attempts to query Supabase `user_settings` table (scoped by RLS).
 * 2. If not found or offline, loads from local AsyncStorage cache.
 * 3. Falls back to default settings.
 */
export const fetchUserSettings = async (userId: string): Promise<UserSettingsRecord> => {
  console.log(`[userSettings] Fetching settings from Supabase for user: ${userId}`);
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[userSettings] Supabase query notice (using local cache):', error.message);
      const cached = await getStoredUserSettings(userId);
      return cached || { user_id: userId, ...DEFAULT_USER_SETTINGS };
    }

    if (data) {
      const record: UserSettingsRecord = {
        user_id: data.user_id,
        home_location: data.home_location || DEFAULT_USER_SETTINGS.home_location,
        prep_buffer: typeof data.prep_buffer === 'number' ? data.prep_buffer : DEFAULT_USER_SETTINGS.prep_buffer,
        updated_at: data.updated_at,
      };
      await saveStoredUserSettings(record);
      return record;
    }

    // No row in Supabase yet: check cache or return default
    const cached = await getStoredUserSettings(userId);
    return cached || { user_id: userId, ...DEFAULT_USER_SETTINGS };
  } catch (err: any) {
    console.warn('[userSettings] Connectivity notice fetching user settings. Using cache:', err?.message);
    const cached = await getStoredUserSettings(userId);
    return cached || { user_id: userId, ...DEFAULT_USER_SETTINGS };
  }
};

/**
 * Saves user settings:
 * 1. Caches locally in AsyncStorage immediately.
 * 2. Upserts into Supabase `user_settings` table.
 */
export const saveUserSettings = async (settings: UserSettingsRecord): Promise<boolean> => {
  console.log('[userSettings] Saving user settings:', settings);

  // 1. Save to local storage immediately
  await saveStoredUserSettings(settings);

  // 2. Persist to Supabase
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.from('user_settings').upsert({
      user_id: settings.user_id,
      home_location: settings.home_location,
      prep_buffer: settings.prep_buffer,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      console.warn('[userSettings] Supabase save notice (settings saved in cache):', error.message);
      return false;
    }

    console.log('[userSettings] User settings successfully saved to Supabase');
    return true;
  } catch (err: any) {
    console.warn('[userSettings] Error persisting user settings to Supabase (cached locally):', err?.message);
    return false;
  }
};
