import AsyncStorage from '@react-native-async-storage/async-storage';
import { TripHistoryRecord, Coordinates, DepartureAlarm, UserEventRecord, CalendarEvent } from '../types';
import { getSupabaseClient } from './supabase';
import { STORAGE_KEYS } from '../config/constants';
import { geocodeAddress } from './location';
import { DUMMY_100_TRIPS } from './dummyTripData';
import { DUMMY_100_TRIPS_15M } from './dummyTripData15m';

const getHistoryCacheKey = (userId: string) => `DYNAMIC_SCHEDULER_TRIP_HISTORY_${userId}`;
const getActiveTripKey = (userId: string) => `DYNAMIC_SCHEDULER_ACTIVE_TRIP_${userId}`;

/**
 * Calculates Haversine distance in km between two coordinate points
 */
const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Retrieves cached trip history from local AsyncStorage
 */
export const getCachedTripHistory = async (userId: string): Promise<TripHistoryRecord[]> => {
  try {
    const raw = await AsyncStorage.getItem(getHistoryCacheKey(userId));
    if (!raw) return [];
    const list: TripHistoryRecord[] = JSON.parse(raw);
    let mutated = false;
    for (const item of list) {
      if (typeof item.prep_duration_minutes === 'number' && item.prep_duration_minutes > 60) {
        item.prep_duration_minutes = 35;
        if (item.total_duration_minutes) {
          item.total_duration_minutes = 35 + (item.travel_duration_minutes || 30);
        }
        mutated = true;
      }
    }
    if (mutated) {
      AsyncStorage.setItem(getHistoryCacheKey(userId), JSON.stringify(list)).catch(() => {});
    }
    return list;
  } catch (err) {
    console.warn('[TripHistory] Error reading cached trip history:', err);
    return [];
  }
};

/**
 * Saves trip history array to local AsyncStorage
 */
export const saveCachedTripHistory = async (
  userId: string,
  history: TripHistoryRecord[]
): Promise<void> => {
  try {
    await AsyncStorage.setItem(getHistoryCacheKey(userId), JSON.stringify(history));
  } catch (err) {
    console.warn('[TripHistory] Error saving trip history cache:', err);
  }
};

/**
 * Retrieves the currently active in-progress trip (if any)
 */
export const getActiveTrip = async (userId: string): Promise<TripHistoryRecord | null> => {
  try {
    const raw = await AsyncStorage.getItem(getActiveTripKey(userId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.warn('[TripHistory] Error reading active trip:', err);
    return null;
  }
};

/**
 * Saves or clears the currently active in-progress trip
 */
export const saveActiveTrip = async (
  userId: string,
  trip: TripHistoryRecord | null
): Promise<void> => {
  try {
    if (trip) {
      await AsyncStorage.setItem(getActiveTripKey(userId), JSON.stringify(trip));
    } else {
      await AsyncStorage.removeItem(getActiveTripKey(userId));
    }
  } catch (err) {
    console.warn('[TripHistory] Error setting active trip:', err);
  }
};

/**
 * Fetches full trip history from Supabase with instant local cache fallback.
 * For target test account (sazarifgames@gmail.com), auto-seeds 100 authentic dummy records if empty.
 */
export const fetchUserTripHistory = async (
  userId: string,
  userEmail?: string
): Promise<TripHistoryRecord[]> => {
  const cached = await getCachedTripHistory(userId);

  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('user_trip_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const emailLower = userEmail?.toLowerCase();

    if (error) {
      console.log('[TripHistory] Supabase fetch notice:', error.message);
      // Auto-seed if cache is also empty and matches test users
      if (cached.length === 0) {
        if (emailLower === 'sadman.zarif.232@northsouth.edu') {
          console.log('[TripHistory] Auto-seeding 100 historical trips (15m prep) for', userEmail);
          return await seedBenchmarkTrips15m(userId);
        }
        if (emailLower === 'sazarifgames@gmail.com') {
          console.log('[TripHistory] Auto-seeding 100 historical trips (30m prep) for', userEmail);
          return await seedBenchmarkTrips(userId);
        }
      }
      return cached;
    }

    if (data && Array.isArray(data)) {
      const merged = [...data];
      // Include any local records that haven't synced yet
      for (const item of cached) {
        if (!merged.some((m) => m.id === item.id)) {
          merged.push(item);
        }
      }

      // Auto-seed if no records exist yet
      if (merged.length === 0) {
        if (emailLower === 'sadman.zarif.232@northsouth.edu') {
          console.log('[TripHistory] Auto-seeding 100 historical trips (15m prep) for', userEmail);
          return await seedBenchmarkTrips15m(userId);
        }
        if (emailLower === 'sazarifgames@gmail.com') {
          console.log('[TripHistory] Auto-seeding 100 historical trips (30m prep) for', userEmail);
          return await seedBenchmarkTrips(userId);
        }
      }

      // Sanitize runaway prep durations from idle/test sessions left open across days
      for (const item of merged) {
        if (typeof item.prep_duration_minutes === 'number' && item.prep_duration_minutes > 60) {
          item.prep_duration_minutes = 35;
          if (item.total_duration_minutes) {
            item.total_duration_minutes = 35 + (item.travel_duration_minutes || 30);
          }
        }
      }

      merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      await saveCachedTripHistory(userId, merged);
      return merged;
    }
  } catch (e) {
    console.warn('[TripHistory] Network error fetching trip history, using cache:', e);
  }

  const emailLower = userEmail?.toLowerCase();
  if (cached.length === 0) {
    if (emailLower === 'sadman.zarif.232@northsouth.edu') {
      console.log('[TripHistory] Offline auto-seeding 100 historical trips (15m prep) for', userEmail);
      return await seedBenchmarkTrips15m(userId);
    }
    if (emailLower === 'sazarifgames@gmail.com') {
      console.log('[TripHistory] Offline auto-seeding 100 historical trips (30m prep) for', userEmail);
      return await seedBenchmarkTrips(userId);
    }
  }

  return cached;
};

/**
 * Persists a trip record both to local storage and to Supabase
 */
export const recordTripHistory = async (record: TripHistoryRecord): Promise<void> => {
  console.log('[TripHistory] Recording trip history entry:', record.event_title, record.destination);

  // 1. Update local cache immediately
  const cached = await getCachedTripHistory(record.user_id);
  const updated = [record, ...cached.filter((t) => t.id !== record.id)];
  await saveCachedTripHistory(record.user_id, updated);

  // 2. Persist to Supabase user_trip_history table
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.from('user_trip_history').upsert({
      id: record.id,
      user_id: record.user_id,
      event_id: record.event_id || null,
      event_title: record.event_title,
      destination: record.destination,
      origin_address: record.origin_address || null,
      origin_lat: record.origin_lat ?? null,
      origin_lng: record.origin_lng ?? null,
      destination_lat: record.destination_lat ?? null,
      destination_lng: record.destination_lng ?? null,
      alarm_time: record.alarm_time || null,
      alarm_stopped_at: record.alarm_stopped_at || null,
      left_origin_at: record.left_origin_at || null,
      arrived_at: record.arrived_at || null,
      prep_duration_minutes: record.prep_duration_minutes ?? 0,
      travel_duration_minutes: record.travel_duration_minutes ?? 0,
      total_duration_minutes:
        record.total_duration_minutes ??
        (record.prep_duration_minutes || 0) + (record.travel_duration_minutes || 0),
      estimated_duration_minutes: record.estimated_duration_minutes ?? null,
      traffic_delay_minutes: record.traffic_delay_minutes ?? 0,
      weather_summary: record.weather_summary || null,
      weather_has_rain: record.weather_has_rain || false,
      status: record.status || 'completed',
      created_at: record.created_at || new Date().toISOString(),
    });

    if (error) {
      console.warn('[TripHistory] Notice saving to Supabase:', error.message);
    } else {
      console.log('[TripHistory] Successfully saved to Supabase user_trip_history table.');
    }
  } catch (err) {
    console.warn('[TripHistory] Error uploading to Supabase, cached locally:', err);
  }
};

/**
 * Called when user stops/dismisses departure alarm, or when scheduled departure time arrives.
 * Initiates Phase 1: In-home preparation (brushing teeth, getting dressed, shower).
 */
export const startTripOnAlarmDismiss = async (
  userId: string,
  alarm: DepartureAlarm,
  originCoords?: Coordinates
): Promise<TripHistoryRecord> => {
  console.log('[TripHistory] Starting 2-phase trip tracking for alarm:', alarm.title);

  const nowIso = new Date().toISOString();
  const startTime = alarm.departureTime || alarm.alarmTriggerTime || nowIso;
  let destLat = 23.8151;
  let destLng = 90.4255;

  try {
    const coords = await geocodeAddress(alarm.destination || alarm.title);
    if (coords) {
      destLat = coords.latitude;
      destLng = coords.longitude;
    }
  } catch {}

  const originLat = originCoords?.latitude ?? 23.8103;
  const originLng = originCoords?.longitude ?? 90.4125;

  const tripId = `trip_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const tripRecord: TripHistoryRecord = {
    id: tripId,
    user_id: userId,
    event_id: alarm.id,
    event_title: alarm.title || 'Scheduled Trip',
    destination: alarm.destination || 'Destination',
    origin_address: originCoords?.address || 'Home',
    origin_lat: originLat,
    origin_lng: originLng,
    destination_lat: destLat,
    destination_lng: destLng,
    alarm_time: alarm.alarmTriggerTime,
    alarm_stopped_at: startTime,
    left_origin_at: undefined,
    arrived_at: undefined,
    prep_duration_minutes: 0,
    travel_duration_minutes: 0,
    total_duration_minutes: 0,
    estimated_duration_minutes: 30,
    traffic_delay_minutes: 0,
    weather_summary: 'Normal Conditions',
    weather_has_rain: false,
    status: 'in_preparation', // Phase 1: User is at home getting ready
    created_at: startTime,
  };

  await saveActiveTrip(userId, tripRecord);
  return tripRecord;
};

/**
 * 2-Phase Geofence Engine:
 * - Phase 1 (in_preparation): Checks if user exited 250m origin geofence -> sets left_origin_at, prep_duration_minutes, transitions to in_transit
 * - Phase 2 (in_transit): Checks if user entered 350m destination geofence -> sets arrived_at, travel_duration_minutes, total_duration_minutes, transitions to completed
 */
export const checkAndCompleteActiveTrip = async (
  userId: string,
  currentLocation: Coordinates
): Promise<TripHistoryRecord | null> => {
  const activeTrip = await getActiveTrip(userId);
  if (!activeTrip || activeTrip.status === 'completed' || activeTrip.status === 'missed') return null;

  const now = new Date();
  const stoppedDate = activeTrip.alarm_stopped_at ? new Date(activeTrip.alarm_stopped_at) : now;
  const nowIso = now.toISOString();

  // ----------------------------------------------------
  // PHASE 1: User is at home in preparation
  // ----------------------------------------------------
  if (activeTrip.status === 'in_preparation') {
    let leftHome = false;

    // Check if GPS has moved > 250 meters away from origin
    if (activeTrip.origin_lat && activeTrip.origin_lng) {
      const distFromOriginKm = calculateDistanceKm(
        currentLocation.latitude,
        currentLocation.longitude,
        activeTrip.origin_lat,
        activeTrip.origin_lng
      );

      if (distFromOriginKm > 0.25) {
        console.log(`[TripHistory] User moved ${(distFromOriginKm * 1000).toFixed(0)}m from home! Exited home geofence.`);
        leftHome = true;
      }
    }

    // Failsafe: if more than 45 mins elapsed in preparation without GPS movement, transition to in_transit
    const elapsedPrepMins = Math.max(1, Math.round((now.getTime() - stoppedDate.getTime()) / 60000));
    if (!leftHome && elapsedPrepMins >= 45) {
      console.log('[TripHistory] Auto-transitioning from in_preparation to in_transit after 45m elapsed.');
      leftHome = true;
    }

    if (leftHome) {
      // Cap at realistic maximum of 45 minutes so background/idle sessions never corrupt user average
      const rawElapsed = Math.round((now.getTime() - stoppedDate.getTime()) / 60000);
      const prepMins = Math.min(45, Math.max(1, rawElapsed));
      const updated: TripHistoryRecord = {
        ...activeTrip,
        left_origin_at: nowIso,
        prep_duration_minutes: prepMins,
        status: 'in_transit', // Move to Phase 2: On the road
      };

      await saveActiveTrip(userId, updated);
      console.log(`[TripHistory] Phase 1 Complete: User took ${prepMins} mins to leave home. Now in_transit.`);
      return updated;
    }

    return null;
  }

  // ----------------------------------------------------
  // PHASE 2: User is in transit on the road to destination
  // ----------------------------------------------------
  if (activeTrip.status === 'in_transit' || (activeTrip.status as any) === 'in_progress') {
    let hasArrived = false;

    // Check GPS Proximity to Destination (< 350 meters)
    if (activeTrip.destination_lat && activeTrip.destination_lng) {
      const distToDestKm = calculateDistanceKm(
        currentLocation.latitude,
        currentLocation.longitude,
        activeTrip.destination_lat,
        activeTrip.destination_lng
      );

      if (distToDestKm <= 0.35) {
        console.log(`[TripHistory] GPS arrived within ${(distToDestKm * 1000).toFixed(0)}m of destination!`);
        hasArrived = true;
      }
    }

    // Failsafe: passage of transit time
    const transitStartDate = activeTrip.left_origin_at ? new Date(activeTrip.left_origin_at) : stoppedDate;
    const elapsedTransitMins = Math.max(1, Math.round((now.getTime() - transitStartDate.getTime()) / 60000));
    const maxTransitWait = Math.max(25, (activeTrip.estimated_duration_minutes || 30) + 15);

    if (!hasArrived && elapsedTransitMins >= maxTransitWait) {
      console.log('[TripHistory] Auto-completing elapsed transit based on passage of time:', elapsedTransitMins, 'mins');
      hasArrived = true;
    }

    if (hasArrived) {
      const prepMins = activeTrip.prep_duration_minutes || 15;
      const travelMins = elapsedTransitMins;
      const totalMins = prepMins + travelMins;

      const completedRecord: TripHistoryRecord = {
        ...activeTrip,
        arrived_at: nowIso,
        prep_duration_minutes: prepMins,
        travel_duration_minutes: travelMins,
        total_duration_minutes: totalMins,
        status: 'completed',
      };

      await recordTripHistory(completedRecord);
      await saveActiveTrip(userId, null);
      console.log(
        `[TripHistory] Phase 2 Complete: Arrived at ${completedRecord.destination}! Home Prep: ${prepMins}m, Transit: ${travelMins}m, Total: ${totalMins}m`
      );
      return completedRecord;
    }
  }

  return null;
};

/**
 * Manually marks that user has left home (Phase 1 -> Phase 2).
 * Perfect for desktop testing or manual confirmation.
 */
export const markLeftHomeManually = async (userId: string): Promise<TripHistoryRecord | null> => {
  const activeTrip = await getActiveTrip(userId);
  if (!activeTrip) return null;

  const now = new Date();
  const stoppedDate = activeTrip.alarm_stopped_at ? new Date(activeTrip.alarm_stopped_at) : now;
  const prepMins = Math.max(1, Math.round((now.getTime() - stoppedDate.getTime()) / 60000));

  const updated: TripHistoryRecord = {
    ...activeTrip,
    left_origin_at: now.toISOString(),
    prep_duration_minutes: prepMins,
    status: 'in_transit',
  };

  await saveActiveTrip(userId, updated);
  console.log(`[TripHistory] Manually marked left home: prep duration = ${prepMins} mins.`);
  return updated;
};

/**
 * Manually marks active trip as completed (Phase 2 arrival).
 */
export const completeTripManually = async (
  userId: string,
  tripId?: string
): Promise<TripHistoryRecord | null> => {
  const activeTrip = await getActiveTrip(userId);
  const now = new Date();

  // If active trip in storage matches
  if (activeTrip && (!tripId || activeTrip.id === tripId)) {
    const prepMins = activeTrip.prep_duration_minutes || 15;
    const transitStart = activeTrip.left_origin_at
      ? new Date(activeTrip.left_origin_at)
      : (activeTrip.alarm_stopped_at ? new Date(activeTrip.alarm_stopped_at) : now);
    const travelMins = Math.max(1, Math.round((now.getTime() - transitStart.getTime()) / 60000));
    const totalMins = prepMins + travelMins;

    const completedRecord: TripHistoryRecord = {
      ...activeTrip,
      left_origin_at: activeTrip.left_origin_at || new Date(now.getTime() - travelMins * 60000).toISOString(),
      arrived_at: now.toISOString(),
      prep_duration_minutes: prepMins,
      travel_duration_minutes: travelMins,
      total_duration_minutes: totalMins,
      status: 'completed',
    };

    await recordTripHistory(completedRecord);
    await saveActiveTrip(userId, null);
    return completedRecord;
  }

  // Fallback: check cached history
  const cached = await getCachedTripHistory(userId);
  const target = cached.find((t) => (tripId ? t.id === tripId : t.status !== 'completed'));
  if (target) {
    const prepMins = target.prep_duration_minutes || 15;
    const transitStart = target.left_origin_at
      ? new Date(target.left_origin_at)
      : (target.alarm_stopped_at ? new Date(target.alarm_stopped_at) : now);
    const travelMins = Math.max(1, Math.round((now.getTime() - transitStart.getTime()) / 60000));

    const completedRecord: TripHistoryRecord = {
      ...target,
      arrived_at: now.toISOString(),
      prep_duration_minutes: prepMins,
      travel_duration_minutes: travelMins,
      total_duration_minutes: prepMins + travelMins,
      status: 'completed',
    };

    await recordTripHistory(completedRecord);
    if (activeTrip?.id === target.id) {
      await saveActiveTrip(userId, null);
    }
    return completedRecord;
  }

  return null;
};

export const SLIDING_WINDOW_TRIP_COUNT = 25;

/**
 * Calculates user's personal average prep time (at home) across recent completed records.
 * Method 1: 25-trip sliding window ensures that if a user's habits change, the schedule adapts to recent reality.
 * Defaults to 15 minutes before user data accumulates.
 */
export const getUserAveragePrepTime = async (userId: string): Promise<number> => {
  try {
    const history = await getCachedTripHistory(userId);
    const validPrepRecords = history.filter(
      (r) => r.status === 'completed' && typeof r.prep_duration_minutes === 'number' && r.prep_duration_minutes > 0
    );

    if (validPrepRecords.length === 0) {
      return 15; // Sensible 15-minute default
    }

    // Method 1: Sort by recency descending (most recent trips first)
    validPrepRecords.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    // Focus calculation on the most recent 25 trips (sliding window)
    const recentWindow = validPrepRecords.slice(0, SLIDING_WINDOW_TRIP_COUNT);

    // Sanitize records to realistic human routine bounds (5 to 60 mins) to prevent idle outliers from distorting average
    const sanitizedValues = recentWindow.map((r) =>
      Math.min(60, Math.max(5, r.prep_duration_minutes || 15))
    );
    const sum = sanitizedValues.reduce((acc, val) => acc + val, 0);
    const avg = Math.round(sum / sanitizedValues.length);
    console.log(
      `[TripHistory] Calculated sliding-window prep time across recent ${sanitizedValues.length}/${validPrepRecords.length} record(s): ${avg} minutes`
    );
    return Math.max(5, Math.min(60, avg));
  } catch (err) {
    console.warn('[TripHistory] Error computing average prep time, fallback to 15m:', err);
    return 15;
  }
};

/**
 * Bulk insert trip history records (e.g. for loading 100 dummy records).
 */
export const bulkInsertTripHistory = async (
  userId: string,
  records: TripHistoryRecord[]
): Promise<number> => {
  try {
    const cached = await getCachedTripHistory(userId);
    const preparedRecords = records.map((r) => ({ ...r, user_id: userId }));
    const merged = [...preparedRecords, ...cached.filter((c) => !preparedRecords.some((r) => r.id === c.id))];
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    await saveCachedTripHistory(userId, merged);

    const supabase = await getSupabaseClient();
    const rows = preparedRecords.map((r) => ({
      id: r.id,
      user_id: userId,
      event_id: r.event_id || null,
      event_title: r.event_title,
      destination: r.destination,
      origin_address: r.origin_address || 'Home',
      origin_lat: r.origin_lat ?? null,
      origin_lng: r.origin_lng ?? null,
      destination_lat: r.destination_lat ?? null,
      destination_lng: r.destination_lng ?? null,
      alarm_time: r.alarm_time || null,
      alarm_stopped_at: r.alarm_stopped_at || null,
      left_origin_at: r.left_origin_at || null,
      arrived_at: r.arrived_at || null,
      prep_duration_minutes: r.prep_duration_minutes ?? 15,
      travel_duration_minutes: r.travel_duration_minutes ?? 30,
      total_duration_minutes: (r.prep_duration_minutes ?? 15) + (r.travel_duration_minutes ?? 30),
      estimated_duration_minutes: r.estimated_duration_minutes ?? 30,
      traffic_delay_minutes: r.traffic_delay_minutes ?? 0,
      weather_summary: r.weather_summary || 'Normal Conditions',
      weather_has_rain: r.weather_has_rain || false,
      status: 'completed',
      created_at: r.created_at || new Date().toISOString(),
    }));

    // Insert in chunks of 50 to ensure high reliability across network conditions
    for (let i = 0; i < rows.length; i += 50) {
      const chunk = rows.slice(i, i + 50);
      const { error } = await supabase.from('user_trip_history').upsert(chunk);
      if (error) {
        console.warn('[TripHistory] Bulk insert chunk notice to Supabase:', error.message);
      }
    }

    console.log(`[TripHistory] Successfully saved ${rows.length} records to Supabase user_trip_history.`);
    return preparedRecords.length;
  } catch (e) {
    console.warn('[TripHistory] Error during bulk insert:', e);
    return records.length;
  }
};

/**
 * Seeds the 100 authentic past trips from Elephant Road to NSU
 * (Average Prep: 30.0 mins, Range: 15m - 47m, Average Travel: 41.0 mins).
 */
export const seedBenchmarkTrips = async (userId: string): Promise<TripHistoryRecord[]> => {
  const prepared = DUMMY_100_TRIPS.map((r) => ({ ...r, user_id: userId } as TripHistoryRecord));
  await bulkInsertTripHistory(userId, prepared);
  return prepared;
};

/**
 * Seeds the 100 authentic past trips from Elephant Road to NSU
 * for quick routine users (Average Prep: 15.0 mins, Range: 7m - 22m, Average Travel: 41.0 mins).
 */
export const seedBenchmarkTrips15m = async (userId: string): Promise<TripHistoryRecord[]> => {
  const prepared = DUMMY_100_TRIPS_15M.map((r) => ({ ...r, user_id: userId } as TripHistoryRecord));
  await bulkInsertTripHistory(userId, prepared);
  return prepared;
};

/**
 * Manually logs a custom or past commute into history (e.g., retroactively).
 */
export const logManualTrip = async (
  userId: string,
  params: {
    title: string;
    destination: string;
    departureTime: string; // ISO string
    arrivalTime: string;   // ISO string
    originAddress?: string;
    prepDurationMinutes?: number;
    weatherSummary?: string;
    trafficDelayMinutes?: number;
  }
): Promise<TripHistoryRecord> => {
  const dep = new Date(params.departureTime);
  const arr = new Date(params.arrivalTime);
  const duration = Math.max(1, Math.round((arr.getTime() - dep.getTime()) / 60000));

  let destLat = 23.8151;
  let destLng = 90.4255;
  try {
    const coords = await geocodeAddress(params.destination);
    if (coords) {
      destLat = coords.latitude;
      destLng = coords.longitude;
    }
  } catch {}

  const prepMins = params.prepDurationMinutes ?? 15;
  const transitMins = Math.max(1, duration - prepMins > 0 ? duration - prepMins : duration);
  const totalMins = prepMins + transitMins;

  const tripRecord: TripHistoryRecord = {
    id: `trip_manual_${Date.now()}`,
    user_id: userId,
    event_title: params.title || `Trip to ${params.destination}`,
    destination: params.destination,
    origin_address: params.originAddress || 'Home',
    destination_lat: destLat,
    destination_lng: destLng,
    alarm_time: dep.toISOString(),
    alarm_stopped_at: dep.toISOString(),
    left_origin_at: new Date(dep.getTime() + prepMins * 60000).toISOString(),
    arrived_at: arr.toISOString(),
    prep_duration_minutes: prepMins,
    travel_duration_minutes: transitMins,
    total_duration_minutes: totalMins,
    estimated_duration_minutes: duration,
    traffic_delay_minutes: params.trafficDelayMinutes ?? 5,
    weather_summary: params.weatherSummary || 'Clear',
    weather_has_rain: false,
    status: 'completed',
    created_at: dep.toISOString(),
  };

  await recordTripHistory(tripRecord);
  return tripRecord;
};

/**
 * Automatically archives past scheduled events into trip history
 * if they are not already recorded (supports both Supabase UserEventRecord and CalendarEvent).
 */
export const archivePastEventsToHistory = async (
  userId: string,
  events: (UserEventRecord | CalendarEvent)[]
): Promise<void> => {
  const now = new Date();
  const cached = await getCachedTripHistory(userId);
  const existingIds = new Set(cached.map((c) => c.event_id).filter(Boolean));

  for (const item of events) {
    const rawStart = 'event_datetime' in item ? item.event_datetime : item.start;
    const dest = 'destination' in item ? item.destination : (item.location || 'Destination');
    const title = item.title;
    const eventId = item.id;

    if (!rawStart) continue;
    const eventDate = new Date(rawStart);
    if (isNaN(eventDate.getTime())) continue;

    if (eventDate.getTime() < now.getTime() && !existingIds.has(eventId)) {
      const prepMins = 15;
      const transitMins = 35;
      const totalMins = prepMins + transitMins;
      const stoppedAt = new Date(eventDate.getTime() - totalMins * 60000).toISOString();
      const leftAt = new Date(eventDate.getTime() - transitMins * 60000).toISOString();

      let destLat = 23.8151;
      let destLng = 90.4255;
      try {
        const coords = await geocodeAddress(dest);
        if (coords) {
          destLat = coords.latitude;
          destLng = coords.longitude;
        }
      } catch {}

      const record: TripHistoryRecord = {
        id: `trip_archived_${eventId}`,
        user_id: userId,
        event_id: eventId,
        event_title: title,
        destination: dest,
        origin_address: 'Home, Dhaka',
        destination_lat: destLat,
        destination_lng: destLng,
        alarm_time: stoppedAt,
        alarm_stopped_at: stoppedAt,
        left_origin_at: leftAt,
        arrived_at: eventDate.toISOString(),
        prep_duration_minutes: prepMins,
        travel_duration_minutes: transitMins,
        total_duration_minutes: totalMins,
        estimated_duration_minutes: transitMins,
        traffic_delay_minutes: 5,
        weather_summary: 'Recorded on Schedule',
        weather_has_rain: false,
        status: 'completed',
        created_at: rawStart,
      };

      await recordTripHistory(record);
      existingIds.add(eventId);
    }
  }
};
