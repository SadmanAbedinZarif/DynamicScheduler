import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserEventRecord, CalendarEvent } from '../types';
import { getSupabaseClient } from './supabase';
import { STORAGE_KEYS } from '../config/constants';

const getCacheKey = (userId: string) => `${STORAGE_KEYS.CACHED_EVENTS}_${userId}`;

export const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * Generates an iCalendar compatible RRULE string for weekly recurrence
 * e.g., weekdays = [0, 2] -> "FREQ=WEEKLY;BYDAY=SU,TU;COUNT=14"
 */
export const formatRecurrenceRule = (weekdays: number[], count: number = 14): string => {
  const uniqueSorted = Array.from(new Set(weekdays)).sort((a, b) => a - b);
  const byDays = uniqueSorted.map((d) => DAY_CODES[d] || 'SU').join(',');
  return `FREQ=WEEKLY;BYDAY=${byDays || 'SU'};COUNT=${count}`;
};

/**
 * Extracts weekday integers (0 = Sun, 1 = Mon, ..., 6 = Sat) from an RRULE
 */
export const parseWeekdaysFromRule = (rule?: string | null, fallbackDay: number = 0): number[] => {
  if (!rule) return [fallbackDay];
  const match = rule.match(/BYDAY=([A-Z,]+)/i);
  if (match) {
    const codes = match[1].split(',');
    const days = codes
      .map((code) => DAY_CODES.indexOf(code.trim().toUpperCase() as any))
      .filter((d) => d >= 0);
    return days.length > 0 ? days : [fallbackDay];
  }
  return [fallbackDay];
};

/**
 * Expands a stored UserEventRecord into CalendarEvent items:
 * - One-Time: exactly ONE event on the target date. Nothing on other days or weeks.
 * - Repetitional: occurs ONLY on the chosen weekdays for the 14-week university semester.
 */
export const expandUserEventToCalendarEvents = (record: UserEventRecord): CalendarEvent[] => {
  const baseDate = new Date(record.event_datetime);
  if (isNaN(baseDate.getTime())) {
    console.warn('[userEvents] Invalid event_datetime:', record.event_datetime);
    return [];
  }

  const durationMs = 60 * 60 * 1000; // 1 hour duration

  // 1. One-Time event: exactly 1 occurrence on that single date!
  if (record.type === 'one_time' || !record.recurrence_rule) {
    return [
      {
        id: record.id,
        title: record.title,
        location: record.destination,
        start: baseDate.toISOString(),
        end: new Date(baseDate.getTime() + durationMs).toISOString(),
        type: 'one_time',
        parentEventId: record.id,
        userId: record.user_id,
        googleEventId: record.google_event_id || undefined,
        createdAt: record.created_at,
      },
    ];
  }

  // 2. Repetitional event: ONLY on the selected weekdays for 14 weeks!
  const baseDayOfWeek = baseDate.getDay();
  const selectedDays = parseWeekdaysFromRule(record.recurrence_rule, baseDayOfWeek);

  const occurrences: CalendarEvent[] = [];
  const WEEKS_COUNT = 14;

  // Calculate the Sunday of the initial week (midnight)
  const anchorSunday = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() - baseDayOfWeek,
    0,
    0,
    0,
    0
  );

  const hour = baseDate.getHours();
  const minute = baseDate.getMinutes();

  for (let week = 0; week < WEEKS_COUNT; week++) {
    for (const dayIndex of selectedDays) {
      const occDate = new Date(
        anchorSunday.getFullYear(),
        anchorSunday.getMonth(),
        anchorSunday.getDate() + (week * 7) + dayIndex,
        hour,
        minute,
        0,
        0
      );

      const occStart = occDate.toISOString();
      const occEnd = new Date(occDate.getTime() + durationMs).toISOString();
      const dayLabel = DAY_CODES[dayIndex] || 'DAY';

      occurrences.push({
        id: `${record.id}_w${week + 1}_${dayLabel}`,
        title: record.title,
        location: record.destination,
        start: occStart,
        end: occEnd,
        type: 'repetitional',
        recurrenceRule: record.recurrence_rule,
        parentEventId: record.id,
        userId: record.user_id,
        googleEventId: record.google_event_id || undefined,
        createdAt: record.created_at,
      });
    }
  }

  // Sort occurrences strictly by start time
  return occurrences.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
};

/**
 * Retrieve cached user events from AsyncStorage
 */
export const getCachedUserEvents = async (userId: string): Promise<UserEventRecord[]> => {
  try {
    const raw = await AsyncStorage.getItem(getCacheKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[userEvents] Failed to read cached events from storage:', err);
    return [];
  }
};

/**
 * Save user events to local AsyncStorage cache
 */
export const saveCachedUserEvents = async (userId: string, events: UserEventRecord[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(getCacheKey(userId), JSON.stringify(events));
    console.log(`[Cache] Successfully cached ${events.length} user event(s) locally for user: ${userId}`);
  } catch (err) {
    console.error('[Cache] Failed to save cached events to storage:', err);
  }
};

/**
 * Fetch all events for the user:
 * First attempts to query Supabase `user_events` table.
 * If Supabase is unavailable or offline, gracefully falls back to local cache.
 */
export const fetchUserEvents = async (userId: string): Promise<UserEventRecord[]> => {
  console.log(`[Supabase] Fetching events from 'user_events' table for user: ${userId}`);
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('user_events')
      .select('*')
      .eq('user_id', userId)
      .order('event_datetime', { ascending: true });

    if (error) {
      console.warn(`[Supabase] Query 'user_events' returned notice: ${error.message}. Using local cache.`);
      return await getCachedUserEvents(userId);
    }

    if (data && Array.isArray(data)) {
      console.log(`[Supabase] Successfully loaded ${data.length} event(s) from 'user_events' table.`);
      await saveCachedUserEvents(userId, data);
      return data;
    }

    return await getCachedUserEvents(userId);
  } catch (err: any) {
    console.warn('[Supabase] Network/connectivity issue fetching user_events. Using local cache:', err?.message);
    return await getCachedUserEvents(userId);
  }
};

/**
 * Persists a new or updated event:
 * 1. Updates local AsyncStorage cache immediately
 * 2. Saves/upserts into Supabase `user_events` table
 */
export const saveUserEvent = async (record: UserEventRecord): Promise<boolean> => {
  console.log('[addEvent -> Supabase] Persisting event to user_events:', record);

  // 1. Immediately update local cache so event is never lost upon refresh
  try {
    const cached = await getCachedUserEvents(record.user_id);
    const updated = [record, ...cached.filter((e) => e.id !== record.id)];
    await saveCachedUserEvents(record.user_id, updated);
  } catch (cacheErr) {
    console.warn('[Cache] Could not pre-cache event:', cacheErr);
  }

  // 2. Persist to Supabase
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('user_events')
      .upsert({
        id: record.id,
        user_id: record.user_id,
        title: record.title,
        destination: record.destination,
        event_datetime: record.event_datetime,
        type: record.type,
        recurrence_rule: record.type === 'repetitional' ? record.recurrence_rule || null : null,
        google_event_id: record.google_event_id || null,
        created_at: record.created_at || new Date().toISOString(),
      })
      .select();

    if (error) {
      console.warn('[addEvent -> Supabase] user_events upsert returned notice (event saved locally in cache):', error.message);
      return true;
    }

    console.log('[addEvent -> Supabase] Event successfully saved in Supabase:', data);
    return true;
  } catch (err: any) {
    console.warn('[addEvent -> Supabase] Supabase request notice (event saved locally in cache):', err?.message);
    return true;
  }
};

/**
 * Deletes an event by ID from both Supabase and local cache
 */
export const deleteUserEvent = async (eventId: string, userId: string): Promise<boolean> => {
  console.log(`[Supabase] Deleting event ${eventId} for user ${userId}`);

  const cleanId = eventId.includes('_w') ? eventId.split('_w')[0] : eventId;

  // 1. Remove from local cache
  try {
    const cached = await getCachedUserEvents(userId);
    const filtered = cached.filter((e) => e.id !== cleanId);
    await saveCachedUserEvents(userId, filtered);
  } catch (cacheErr) {
    console.warn('[Cache] Could not update cache after delete:', cacheErr);
  }

  // 2. Remove from Supabase
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase
      .from('user_events')
      .delete()
      .eq('id', cleanId)
      .eq('user_id', userId);

    if (error) {
      console.warn('[Supabase] Delete returned notice:', error.message);
    }
    return true;
  } catch (err: any) {
    console.warn('[Supabase] Delete notice:', err?.message);
    return true;
  }
};
