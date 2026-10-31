import { AppSettings } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ncahfqxhstivkhmxffgl.supabase.co',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jYWhmcXhoc3RpdmtobXhmZmdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0MzEwMDYsImV4cCI6MjEwOTAwNzAwNn0.XkrE56Rs4IUsOhw_jrwLhTMBQBcZVFRXqn98UfAZUpI',
  geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY || 'AQ.Ab8RN6KEniCZuKYed0yBLtWNzT_PsBzJ6GRDfFn8S5wW17uYrQ',
  googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || 'AIzaSyCzB09dUaFuT8eiIJ5zEGIPaQWFMDYZ-fE',
  openWeatherApiKey: process.env.EXPO_PUBLIC_OPENWEATHER_API_KEY || '',
  googleClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '',
  advanceNoticeBufferMinutes: 15,
};

export const STORAGE_KEYS = {
  APP_SETTINGS: 'DYNAMIC_SCHEDULER_SETTINGS',
  USER_SESSION: 'DYNAMIC_SCHEDULER_USER',
  GOOGLE_TOKEN: 'DYNAMIC_SCHEDULER_GOOGLE_TOKEN',
  CACHED_EVENTS: 'DYNAMIC_SCHEDULER_CACHED_EVENTS',
  ACTIVE_ALARM: 'DYNAMIC_SCHEDULER_ACTIVE_ALARM',
  SELECTED_RINGTONE: 'DYNAMIC_SCHEDULER_SELECTED_RINGTONE',
};

export const NOTIFICATION_CHANNELS = {
  DEPARTURE_ALERTS: 'departure-alerts',
  DEPARTURE_ALARM: 'departure-alarm-channel',
};
