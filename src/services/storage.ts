import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, UserProfile, DepartureAlarm, UserSettingsRecord, CalendarSyncStatus, CommuteMode } from '../types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../config/constants';

export const getStoredSettings = async (): Promise<AppSettings> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      supabaseUrl: (!parsed.supabaseUrl || parsed.supabaseUrl === 'https://xyzcompany.supabase.co') ? DEFAULT_SETTINGS.supabaseUrl : parsed.supabaseUrl,
      supabaseAnonKey: (!parsed.supabaseAnonKey || parsed.supabaseAnonKey === 'public-anon-key') ? DEFAULT_SETTINGS.supabaseAnonKey : parsed.supabaseAnonKey,
      geminiApiKey: parsed.geminiApiKey || DEFAULT_SETTINGS.geminiApiKey,
      googleMapsApiKey: parsed.googleMapsApiKey || DEFAULT_SETTINGS.googleMapsApiKey,
      googleClientId: parsed.googleClientId !== undefined ? parsed.googleClientId : DEFAULT_SETTINGS.googleClientId,
    };
  } catch (error) {
    console.warn('Failed to load settings from storage, using defaults:', error);
    return DEFAULT_SETTINGS;
  }
};

export const saveStoredSettings = async (settings: Partial<AppSettings>): Promise<AppSettings> => {
  try {
    const current = await getStoredSettings();
    const updated = { ...current, ...settings };
    await AsyncStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(updated));
    return updated;
  } catch (error) {
    console.error('Failed to save settings:', error);
    throw error;
  }
};

export const getStoredUser = async (): Promise<UserProfile | null> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('Failed to retrieve user session:', error);
    return null;
  }
};

export const saveStoredUser = async (user: UserProfile | null): Promise<void> => {
  try {
    if (user) {
      await AsyncStorage.setItem(STORAGE_KEYS.USER_SESSION, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.USER_SESSION);
    }
  } catch (error) {
    console.error('Failed to update stored user:', error);
  }
};

export const getStoredGoogleToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.GOOGLE_TOKEN);
  } catch {
    return null;
  }
};

export const saveStoredGoogleToken = async (token: string | null): Promise<void> => {
  try {
    if (token) {
      await AsyncStorage.setItem(STORAGE_KEYS.GOOGLE_TOKEN, token);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.GOOGLE_TOKEN);
    }
  } catch (error) {
    console.error('Failed to save Google token:', error);
  }
};

export const getStoredAlarm = async (): Promise<DepartureAlarm | null> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_ALARM);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('Failed to retrieve active alarm:', error);
    return null;
  }
};

export const saveStoredAlarm = async (alarm: DepartureAlarm | null): Promise<void> => {
  try {
    if (alarm) {
      await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_ALARM, JSON.stringify(alarm));
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_ALARM);
    }
  } catch (error) {
    console.error('Failed to update active alarm in storage:', error);
  }
};

export const getStoredRingtoneId = async (): Promise<string> => {
  try {
    const ringtone = await AsyncStorage.getItem(STORAGE_KEYS.SELECTED_RINGTONE);
    return ringtone || 'gentle-chime';
  } catch {
    return 'gentle-chime';
  }
};

export const saveStoredRingtoneId = async (ringtoneId: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.SELECTED_RINGTONE, ringtoneId);
  } catch (error) {
    console.error('Failed to save preferred ringtone:', error);
  }
};


export const getStoredGoogleRefreshToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.GOOGLE_REFRESH_TOKEN);
  } catch {
    return null;
  }
};

export const saveStoredGoogleRefreshToken = async (token: string | null): Promise<void> => {
  try {
    if (token) {
      await AsyncStorage.setItem(STORAGE_KEYS.GOOGLE_REFRESH_TOKEN, token);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.GOOGLE_REFRESH_TOKEN);
    }
  } catch (error) {
    console.error('Failed to save Google refresh token:', error);
  }
};

export const getStoredUserSettings = async (userId: string): Promise<UserSettingsRecord | null> => {
  try {
    const key = `${STORAGE_KEYS.USER_SETTINGS}_${userId}`;
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveStoredUserSettings = async (settings: UserSettingsRecord): Promise<void> => {
  try {
    const key = `${STORAGE_KEYS.USER_SETTINGS}_${settings.user_id}`;
    await AsyncStorage.setItem(key, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save user settings to storage:', error);
  }
};

export const getStoredCalendarSyncStatus = async (): Promise<CalendarSyncStatus> => {
  try {
    const status = await AsyncStorage.getItem(STORAGE_KEYS.CALENDAR_SYNC_STATUS);
    return (status as CalendarSyncStatus) || 'not_connected';
  } catch {
    return 'not_connected';
  }
};

export const saveStoredCalendarSyncStatus = async (status: CalendarSyncStatus): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CALENDAR_SYNC_STATUS, status);
  } catch (error) {
    console.error('Failed to save calendar sync status:', error);
  }
};

export const getStoredCommuteMode = async (): Promise<CommuteMode> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.COMMUTE_MODE);
    if (raw === 'motorcycle' || raw === 'transit' || raw === 'walking' || raw === 'car') {
      return raw;
    }
    return 'car';
  } catch {
    return 'car';
  }
};

export const saveStoredCommuteMode = async (mode: CommuteMode): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.COMMUTE_MODE, mode);
  } catch (error) {
    console.error('Failed to save commute mode:', error);
  }
};

/**
 * Completely purges all local cache for a user on Logout
 * Ensures one user's data never leaks to another user on the same device.
 */
export const clearAllUserData = async (userId?: string): Promise<void> => {
  try {
    console.log('[Storage] Clearing all user local data and cache for logout...');
    const keysToRemove = [
      STORAGE_KEYS.USER_SESSION,
      STORAGE_KEYS.GOOGLE_TOKEN,
      STORAGE_KEYS.GOOGLE_REFRESH_TOKEN,
      STORAGE_KEYS.ACTIVE_ALARM,
      STORAGE_KEYS.CALENDAR_SYNC_STATUS,
    ];

    if (userId) {
      keysToRemove.push(
        `${STORAGE_KEYS.CACHED_EVENTS}_${userId}`,
        `${STORAGE_KEYS.USER_SETTINGS}_${userId}`
      );
    }

    // Also scan all keys to catch any cached events
    const allKeys = await AsyncStorage.getAllKeys();
    const userSpecificKeys = allKeys.filter(
      (k) =>
        k.startsWith(STORAGE_KEYS.CACHED_EVENTS) ||
        k.startsWith(STORAGE_KEYS.USER_SETTINGS)
    );
    const combinedKeys = Array.from(new Set([...keysToRemove, ...userSpecificKeys]));

    await Promise.all(combinedKeys.map((k) => AsyncStorage.removeItem(k)));
    console.log('[Storage] Cleared keys:', combinedKeys);
  } catch (err) {
    console.error('[Storage] Error during clearAllUserData:', err);
  }
};
