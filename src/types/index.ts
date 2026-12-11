export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  googleAccessToken?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  address?: string;
}

export type CalendarSyncStatus = 'synced' | 'failed' | 'not_connected';

export type CommuteMode = 'car' | 'motorcycle' | 'transit' | 'walking';

export interface CommuteModeOption {
  id: CommuteMode;
  label: string;
  shortLabel: string;
  icon: string;
  verb: string;
}

export interface UserSettingsRecord {
  user_id: string;
  home_location: string;
  prep_buffer: number;
  updated_at?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start: string; // ISO string
  end: string;   // ISO string
  location?: string; // Destination string or address
  coordinates?: Coordinates;
  isAllDay?: boolean;
  type?: 'one_time' | 'repetitional';
  recurrenceRule?: string;
  parentEventId?: string;
  userId?: string;
  googleEventId?: string | null;
  createdAt?: string;
}

export interface TripHistoryRecord {
  id: string;
  user_id: string;
  event_id?: string;
  event_title: string;
  destination: string;
  origin_address?: string;
  origin_lat?: number;
  origin_lng?: number;
  destination_lat?: number;
  destination_lng?: number;
  alarm_time?: string;
  alarm_stopped_at?: string; // Time alarm dismissed / awake
  left_origin_at?: string;   // Time left home geofence (200m-250m)
  arrived_at?: string;       // Time arrived at destination geofence (<350m)
  prep_duration_minutes?: number;   // Phase 1: At-home prep duration (brush, clothes, bath)
  travel_duration_minutes?: number; // Phase 2: On-road transit duration
  total_duration_minutes?: number;  // Total: prep_duration_minutes + travel_duration_minutes
  estimated_duration_minutes?: number;
  traffic_delay_minutes?: number;
  weather_summary?: string;
  weather_has_rain?: boolean;
  status: 'completed' | 'in_progress' | 'in_preparation' | 'in_transit' | 'missed';
  created_at: string;
}

export interface UserEventRecord {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  event_datetime: string; // ISO string of initial/anchor event
  type: 'one_time' | 'repetitional';
  recurrence_rule?: string | null;
  google_event_id?: string | null;
  created_at?: string;
}

export interface ChatbotParsedEvent {
  title: string;
  destination: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type?: 'one_time' | 'repetitional' | null;
  selectedWeekdays?: number[]; // [0, 2] for Sun, Tue (0=Sun, 1=Mon, ..., 6=Sat)
}

export interface ChatbotReplyResult {
  reply: string;
  detectedEvent?: ChatbotParsedEvent | null;
}

export interface WeatherCondition {
  locationName: string;
  temperatureC: number;
  temperatureF: number;
  condition: string;
  hasRain: boolean;
  precipitationProbability: number; // 0 - 100
  rainIntensityMm?: number;
  windSpeedKmh: number;
  weatherIcon?: string;
  summary: string;
  isFutureForecast?: boolean;
  targetTimeLabel?: string;
  forecastSource?: string;
  historicalRiskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  historicalNote?: string;
}

export interface TrafficRouteInfo {
  origin: string;
  destination: string;
  distanceKm: number;
  distanceMiles: number;
  durationMinutes: number;
  durationInTrafficMinutes: number;
  trafficDelayMinutes: number;
  trafficCondition: 'LIGHT' | 'MODERATE' | 'HEAVY' | 'SEVERE';
  routeSummary: string;
  isHistoricalPrediction?: boolean;
  dayOfWeekPattern?: string;
  historicalCongestionRatio?: number;
  trafficDataSource?: string;
  commuteMode?: CommuteMode;
}

export interface GeminiContextAnalysis {
  welcomeGreeting: string;
  eventSummary: string;
  recommendedDepartureTime: string; // ISO string
  advanceNoticeMinutes: number; // e.g. 25 minutes before event
  departureBufferMinutes: number; // extra time added due to rain/traffic
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  reasons: string[];
  contextAwareExplanation: string; // e.g., "Depart 20 mins early because heavy rain is causing a 12-min traffic bottleneck on Main Street."
  notificationTitle: string;
  notificationBody: string;
}

export interface DepartureBreakdown {
  transitMinutes: number;
  rainBufferMinutes: number;
  cushionBufferMinutes: number;
  userPrepMinutes?: number; // Personalized at-home preparation time learned from user history
  totalLeadMinutes: number;
  commuteMode?: CommuteMode;
}

export interface ScheduledDeparturePlan {
  id: string;
  eventId: string;
  eventTitle: string;
  destination: string;
  eventStartTime: string;
  calculatedDepartureTime: string;
  alertNotificationTime: string;
  breakdown?: DepartureBreakdown;
  analysis: GeminiContextAnalysis;
  weather: WeatherCondition;
  traffic: TrafficRouteInfo;
  isScheduled: boolean;
  notificationId?: string;
  commuteMode?: CommuteMode;
}

export interface AppSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  geminiApiKey: string;
  googleMapsApiKey: string;
  openWeatherApiKey: string;
  googleClientId?: string;
  advanceNoticeBufferMinutes: number; // default extra buffer
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'gemini';
  text: string;
  timestamp: string;
}

export interface ChatContext {
  user: UserProfile;
  events: CalendarEvent[];
  location?: Coordinates | null;
  weather?: WeatherCondition | null;
  traffic?: TrafficRouteInfo | null;
  plan?: ScheduledDeparturePlan | null;
}

export interface RingtoneOption {
  id: string;
  name: string;
  description: string;
  category: 'calm' | 'modern' | 'classic' | 'ambient';
}

export interface PlaceSuggestion {
  id: string;
  primaryText: string;
  secondaryText: string;
  fullAddress: string;
  latitude?: number;
  longitude?: number;
}

export interface DepartureAlarm {
  id: string;
  title: string;
  destination: string;
  eventStartTime: string;
  departureTime: string; // ISO string when departure must happen
  alarmTriggerTime: string; // ISO string when alarm rings
  offsetMinutes: number; // 0 for exact departure, 5 for 5 min before
  ringtoneId: string;
  ringtoneName: string;
  isEnabled: boolean;
  isManual?: boolean;
  scheduledNotificationId?: string;
  createdAt: string;
}

export interface VoiceScheduleResult {
  title: string;
  destination: string;
  targetTime: string; // ISO string
  spokenConfirmation: string;
  confidence: 'high' | 'medium';
  rawTranscript: string;
  isDirectAlarm?: boolean;
}
