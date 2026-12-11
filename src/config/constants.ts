import { AppSettings } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://snlzqpcsviqdmlgapjpv.supabase.co',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_EJXuubUUVInHam8T3L8PRQ_5KFYNnLo',
  geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY || 'AQ.Ab8RN6KEniCZuKYed0yBLtWNzT_PsBzJ6GRDfFn8S5wW17uYrQ',
  googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || 'AIzaSyCWk-8JCallT5quGG2Sf0I0kZF8lbKYoWI',
  openWeatherApiKey: process.env.EXPO_PUBLIC_OPENWEATHER_API_KEY || '',
  googleClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '224109389376-72etps5dbkodktv71mdl48qkb2ltgjd4.apps.googleusercontent.com',
  advanceNoticeBufferMinutes: 15,
};

export const STORAGE_KEYS = {
  APP_SETTINGS: 'DYNAMIC_SCHEDULER_SETTINGS',
  USER_SESSION: 'DYNAMIC_SCHEDULER_USER',
  GOOGLE_TOKEN: 'DYNAMIC_SCHEDULER_GOOGLE_TOKEN',
  GOOGLE_REFRESH_TOKEN: 'DYNAMIC_SCHEDULER_GOOGLE_REFRESH_TOKEN',
  CACHED_EVENTS: 'DYNAMIC_SCHEDULER_CACHED_EVENTS',
  ACTIVE_ALARM: 'DYNAMIC_SCHEDULER_ACTIVE_ALARM',
  SELECTED_RINGTONE: 'DYNAMIC_SCHEDULER_SELECTED_RINGTONE',
  USER_SETTINGS: 'DYNAMIC_SCHEDULER_USER_SETTINGS',
  CALENDAR_SYNC_STATUS: 'DYNAMIC_SCHEDULER_CALENDAR_SYNC_STATUS',
  COMMUTE_MODE: 'DYNAMIC_SCHEDULER_COMMUTE_MODE',
};

export const COMMUTE_MODES = [
  { id: 'car', label: 'Car / Rideshare', shortLabel: 'Drive', icon: 'car-sport-outline', activeIcon: 'car-sport', verb: 'drive' },
  { id: 'motorcycle', label: 'Motorcycle / Bike', shortLabel: 'Bike', icon: 'bicycle-outline', activeIcon: 'bicycle', verb: 'ride' },
  { id: 'transit', label: 'Public Transit / Metro', shortLabel: 'Transit', icon: 'bus-outline', activeIcon: 'bus', verb: 'transit' },
  { id: 'walking', label: 'Walk / Rickshaw', shortLabel: 'Walk', icon: 'walk-outline', activeIcon: 'walk', verb: 'walk' },
] as const;

export const NOTIFICATION_CHANNELS = {
  DEPARTURE_ALERTS: 'departure-alerts',
  DEPARTURE_ALARM: 'departure-alarm-channel',
};
