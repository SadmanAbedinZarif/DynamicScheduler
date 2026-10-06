import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, UserProfile } from '../types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../config/constants';

export const getStoredSettings = async (): Promise<AppSettings> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      geminiApiKey: parsed.geminiApiKey || DEFAULT_SETTINGS.geminiApiKey,
      googleMapsApiKey: parsed.googleMapsApiKey || DEFAULT_SETTINGS.googleMapsApiKey,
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
