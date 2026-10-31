import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, UserProfile, DepartureAlarm } from '../types';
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
