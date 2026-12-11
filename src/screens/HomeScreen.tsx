import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  FlatList,
  Vibration,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { EventCard } from '../components/EventCard';
import { SettingsModal } from '../components/SettingsModal';
import { TripPlannerCard } from '../components/TripPlannerCard';
import { GoogleMapRouteView } from '../components/GoogleMapRouteView';
import { DepartureAlarmCard } from '../components/DepartureAlarmCard';
import { AlarmRingingModal } from '../components/AlarmRingingModal';
import { CommuteForecastCard } from '../components/CommuteForecastCard';
import { GeminiChatCard } from '../components/GeminiChatCard';
import { EventTypeModal } from '../components/EventTypeModal';
import { GoogleCalendarScheduleView } from '../components/GoogleCalendarScheduleView';
import { TripHistoryModal } from '../components/TripHistoryModal';
import {
  UserEventRecord,
  ChatbotParsedEvent,
  TripHistoryRecord,
} from '../types';
import {
  fetchUserTripHistory,
  startTripOnAlarmDismiss,
  checkAndCompleteActiveTrip,
  archivePastEventsToHistory,
  getActiveTrip,
} from '../services/tripHistory';
import {
  fetchUserEvents,
  saveUserEvent,
  deleteUserEvent,
  expandUserEventToCalendarEvents,
  getCachedUserEvents,
  formatRecurrenceRule,
} from '../services/userEvents';

import {
  UserProfile,
  CalendarEvent,
  Coordinates,
  ScheduledDeparturePlan,
  AppSettings,
  DepartureAlarm,
  RingtoneOption,
  CalendarSyncStatus,
  UserSettingsRecord,
  CommuteMode,
} from '../types';
import { fetchUserSettings, saveUserSettings } from '../services/userSettings';
import {
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  checkCalendarConnection,
} from '../services/googleCalendar';
import { signInWithGoogle } from '../services/supabase';
import { getStoredGoogleToken, clearAllUserData } from '../services/storage';
import { getCurrentDeviceLocation } from '../services/location';
import { fetchGoogleCalendarEvents } from '../services/googleCalendar';
import { generateGeminiWelcomeGreeting } from '../services/gemini';
import { orchestrateDeparturePlan } from '../services/orchestrator';
import { signOutUser } from '../services/supabase';
import {
  getStoredAlarm,
  saveStoredAlarm,
  getStoredRingtoneId,
  saveStoredRingtoneId,
  getStoredCommuteMode,
  saveStoredCommuteMode,
} from '../services/storage';
import {
  scheduleAlarmNotification,
  cancelAlarmNotification,
} from '../services/notifications';
import {
  AVAILABLE_RINGTONES,
  startAlarmSound,
  stopAlarmSound,
} from '../services/alarmAudio';
import { theme } from '../config/theme';

interface HomeScreenProps {
  user: UserProfile;
  onLogout: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ user, onLogout }) => {
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [departurePlan, setDeparturePlan] = useState<ScheduledDeparturePlan | null>(null);

  // Custom Trip Planner State
  const [destination, setDestination] = useState<string>('North South University');
  const [arrivalTime, setArrivalTime] = useState<Date>(() => {
    const d = new Date();
    d.setHours(8, 0, 0, 0);
    if (Date.now() >= d.getTime()) {
      d.setDate(d.getDate() + 1);
    }
    return d;
  });
  const [calculatingTrip, setCalculatingTrip] = useState<boolean>(false);
  const [tripPlan, setTripPlan] = useState<ScheduledDeparturePlan | null>(null);
  const [commuteMode, setCommuteMode] = useState<CommuteMode>('car');

  // Departure Alarm State
  const [activeAlarm, setActiveAlarm] = useState<DepartureAlarm | null>(null);
  const [selectedRingtoneId, setSelectedRingtoneId] = useState<string>('gentle-chime');
  const [ringingModalVisible, setRingingModalVisible] = useState<boolean>(false);
  const [ringingAlarmData, setRingingAlarmData] = useState<DepartureAlarm | null>(null);
  const lastRungAlarmIdRef = useRef<string | null>(null);

  const [aiGreeting, setAiGreeting] = useState<string>('Initializing Commute Intelligence...');
  const [loadingGreeting, setLoadingGreeting] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [eventTypeModalVisible, setEventTypeModalVisible] = useState(false);
  const [pendingParsedEvent, setPendingParsedEvent] = useState<ChatbotParsedEvent | null>(null);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState<CalendarSyncStatus>('synced');
  const [tripHistory, setTripHistory] = useState<TripHistoryRecord[]>([]);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const records = await fetchUserTripHistory(user.id, user.email);
      setTripHistory(records);
    } catch (err) {
      console.warn('[HomeScreen] Error loading trip history:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, [user.id, user.email]);

  // 1. Fetch Location
  const loadLocation = useCallback(async (): Promise<Coordinates> => {
    setLoadingLocation(true);
    try {
      const coords = await getCurrentDeviceLocation();
      setLocation(coords);

      // Way A: Check if current GPS arrived within 350m of active trip destination
      checkAndCompleteActiveTrip(user.id, coords).then((completed) => {
        if (completed) {
          console.log('[HomeScreen] Trip arrival detected and logged to history:', completed.destination);
          loadHistory();
        }
      });

      return coords;
    } finally {
      setLoadingLocation(false);
    }
  }, [user.id, loadHistory]);

  // 2. Fetch Events (Restores from cache immediately, then syncs with Supabase user_events table)
  const loadEvents = useCallback(async (): Promise<CalendarEvent[]> => {
    setLoadingEvents(true);
    console.log('[loadEvents] Loading events on start/refresh for user:', user.id);
    try {
      // Step 1: Immediately restore cached events so UI is never empty while loading
      const cachedRecords = await getCachedUserEvents(user.id);
      let initialEvents: CalendarEvent[] = [];
      if (cachedRecords.length > 0) {
        console.log(`[loadEvents] Loaded ${cachedRecords.length} cached event record(s) from local storage.`);
        initialEvents = cachedRecords.flatMap(expandUserEventToCalendarEvents);
        setEvents(initialEvents.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()));
        if (initialEvents.length > 0 && !selectedEvent) {
          setSelectedEvent(initialEvents[0]);
        }
      }

      // Step 2: Fetch fresh from Supabase and Google Calendar
      const [dbRecords, googleEvts] = await Promise.all([
        fetchUserEvents(user.id),
        fetchGoogleCalendarEvents(user.googleAccessToken),
      ]);

      console.log(`[loadEvents] Fetched ${dbRecords.length} DB records, ${googleEvts.length} Google Calendar events.`);

      const expandedDb = dbRecords.flatMap(expandUserEventToCalendarEvents);
      const combined = [...expandedDb, ...googleEvts];
      const sorted = combined.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

      setEvents(sorted);
      if (sorted.length > 0) {
        setSelectedEvent((prev) => {
          if (prev && sorted.some((e) => e.id === prev.id)) return prev;
          return sorted[0];
        });
      }

      // Step 3: Archive past events into trip history and refresh history
      archivePastEventsToHistory(user.id, sorted).then(() => {
        loadHistory();
      });

      return sorted;
    } catch (err) {
      console.warn('[loadEvents] Notice loading events:', err);
      return [];
    } finally {
      setLoadingEvents(false);
    }
  }, [user.id, user.googleAccessToken, selectedEvent]);

  // 3. Load Gemini Greeting
  const loadGreeting = useCallback(async (currentEvents: CalendarEvent[]) => {
    setLoadingGreeting(true);
    try {
      const greeting = await generateGeminiWelcomeGreeting(user.name, currentEvents);
      setAiGreeting(greeting);
    } finally {
      setLoadingGreeting(false);
    }
  }, [user.name]);

  // 4. Auto Schedule Alarm for a departure plan
  const scheduleAutoAlarmForPlan = useCallback(
    async (plan: ScheduledDeparturePlan, offsetMins: number = 0) => {
      try {
        const departureDate = new Date(plan.calculatedDepartureTime);
        const triggerDate = new Date(departureDate.getTime() - offsetMins * 60 * 1000);

        // If departure time has arrived or is immediate, trigger within 1.5 seconds so user is alerted
        const finalTriggerDate = triggerDate.getTime() <= Date.now()
          ? new Date(Date.now() + 1500)
          : triggerDate;

        const currentRingtoneId = await getStoredRingtoneId();
        const tone = AVAILABLE_RINGTONES.find((r) => r.id === currentRingtoneId) || AVAILABLE_RINGTONES[0];

        // Cancel previous scheduled notification if any
        if (activeAlarm?.scheduledNotificationId) {
          await cancelAlarmNotification(activeAlarm.scheduledNotificationId);
        }

        const newAlarm: DepartureAlarm = {
          id: `alarm-${Date.now()}`,
          title: plan.eventTitle,
          destination: plan.destination,
          eventStartTime: plan.eventStartTime,
          departureTime: plan.calculatedDepartureTime,
          alarmTriggerTime: finalTriggerDate.toISOString(),
          offsetMinutes: offsetMins,
          ringtoneId: tone.id,
          ringtoneName: tone.name,
          isEnabled: true,
          createdAt: new Date().toISOString(),
        };

        lastRungAlarmIdRef.current = null;

        const notificationId = await scheduleAlarmNotification(newAlarm);
        if (notificationId) {
          newAlarm.scheduledNotificationId = notificationId;
        }

        setActiveAlarm(newAlarm);
        await saveStoredAlarm(newAlarm);
      } catch (err) {
        console.warn('Auto alarm scheduling warning:', err);
      }
    },
    [activeAlarm]
  );


  // Central addEvent function: adds to calendar UI, calculates departure, sets alarm, and persists to Supabase
  const addEvent = useCallback(
    async (eventData: {
      title: string;
      destination: string;
      date: string;
      time: string;
      type: 'one_time' | 'repetitional';
      weekdays?: number[];
      skipAutoAlarm?: boolean;
    }) => {
      console.log('[addEvent] Processing addEvent with payload:', eventData);

      const [year, month, day] = eventData.date.split('-').map(Number);
      const [hours, minutes] = eventData.time.split(':').map(Number);
      const eventDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0);

      const eventId = `uevt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      let recurrenceRule: string | null = null;
      if (eventData.type === 'repetitional') {
        const days = eventData.weekdays && eventData.weekdays.length > 0
          ? eventData.weekdays
          : [eventDateTime.getDay()];
        recurrenceRule = formatRecurrenceRule(days, 14);
      }

      const newRecord: UserEventRecord = {
        id: eventId,
        user_id: user.id,
        title: eventData.title,
        destination: eventData.destination,
        event_datetime: eventDateTime.toISOString(),
        type: eventData.type,
        recurrence_rule: recurrenceRule,
        created_at: new Date().toISOString(),
      };

      // (a) Immediately add to calendar UI
      console.log('[addEvent] Expanding event for calendar UI:', newRecord);
      const expandedOccurrences = expandUserEventToCalendarEvents(newRecord);
      setEvents((prev) => {
        const merged = [...expandedOccurrences, ...prev.filter((e) => e.parentEventId !== eventId && e.id !== eventId)];
        return merged.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
      });

      const firstOccurrence = expandedOccurrences[0];
      if (firstOccurrence) {
        setSelectedEvent(firstOccurrence);
        setDestination(firstOccurrence.location || eventData.destination);
        setArrivalTime(new Date(firstOccurrence.start));
      }

      // (b) Create event in Google Calendar if authorized
      try {
        const token = user.googleAccessToken || (await getStoredGoogleToken());
        if (token && token !== 'demo_token_active') {
          console.log('[addEvent -> GoogleCalendar] Syncing event to Google Calendar...');
          const gId = await createCalendarEvent(token, newRecord, 15);
          if (gId) {
            newRecord.google_event_id = gId;
            setCalendarSyncStatus('synced');
            console.log('[addEvent -> GoogleCalendar] Attached google_event_id:', gId);
          } else {
            setCalendarSyncStatus('failed');
          }
        }
      } catch (calErr) {
        console.warn('[addEvent -> GoogleCalendar] Notice:', calErr);
        setCalendarSyncStatus('failed');
      }

      // Persist to Supabase and update local storage cache with google_event_id
      console.log('[addEvent -> Supabase] Persisting event to user_events table:', newRecord);
      await saveUserEvent(newRecord);

      // (b) Run existing departure-time calculation (orchestrator.ts) and set the alarm (unless manual alarm is kept)
      if (firstOccurrence && !eventData.skipAutoAlarm) {
        const activeLocation = location || {
          latitude: 23.8103,
          longitude: 90.4125,
          address: 'Bashundhara R/A, Dhaka',
        };

        console.log('[addEvent -> Orchestrator] Running departure calculation for target event:', firstOccurrence.title);
        try {
          const plan = await orchestrateDeparturePlan(firstOccurrence, activeLocation, user, commuteMode);
          console.log('[addEvent -> Orchestrator] Calculated departure plan:', plan);
          setDeparturePlan(plan);
          setTripPlan(plan);

          console.log('[addEvent -> Alarm] Setting auto departure alarm for plan');
          await scheduleAutoAlarmForPlan(plan);
        } catch (orchErr) {
          console.warn('[addEvent -> Orchestrator] Departure calculation notice:', orchErr);
        }
      }

      console.log('[addEvent] Completed addEvent workflow successfully for:', eventData.title);
    },
    [user, location, scheduleAutoAlarmForPlan, commuteMode]
  );

  const handleChatbotEventDetected = useCallback(
    (parsedEvent: ChatbotParsedEvent) => {
      console.log('[Chatbot -> addEvent] Received detected event from chatbot:', parsedEvent);

      if (!parsedEvent.type) {
        console.log('[Chatbot -> addEvent] Event type is unclear. Prompting user with One-Time / Repetitional popup.');
        setPendingParsedEvent(parsedEvent);
        setEventTypeModalVisible(true);
      } else {
        console.log(`[Chatbot -> addEvent] Event type is explicitly known (${parsedEvent.type}). Calling addEvent directly.`);
        addEvent({
          title: parsedEvent.title,
          destination: parsedEvent.destination,
          date: parsedEvent.date,
          time: parsedEvent.time,
          type: parsedEvent.type,
          weekdays: parsedEvent.selectedWeekdays,
        });
      }
    },
    [addEvent]
  );

  const handleSelectEventTypeChoice = useCallback(
    (chosenType: 'one_time' | 'repetitional', weekdays: number[]) => {
      if (!pendingParsedEvent) return;
      console.log('[EventTypeModal] User selected type:', chosenType, 'with weekdays:', weekdays);
      setEventTypeModalVisible(false);
      addEvent({
        title: pendingParsedEvent.title,
        destination: pendingParsedEvent.destination,
        date: pendingParsedEvent.date,
        time: pendingParsedEvent.time,
        type: chosenType,
        weekdays: chosenType === 'repetitional' ? weekdays : undefined,
      });
      setPendingParsedEvent(null);
    },
    [pendingParsedEvent, addEvent]
  );

  const handleDeleteEvent = useCallback(
    async (eventToDelete: CalendarEvent) => {
      console.log('[HomeScreen] Deleting event:', eventToDelete.title, eventToDelete.id);
      const parentId = eventToDelete.parentEventId || eventToDelete.id;
      setEvents((prev) => prev.filter((e) => e.parentEventId !== parentId && e.id !== parentId));
      if (selectedEvent?.id === eventToDelete.id || selectedEvent?.parentEventId === parentId) {
        setSelectedEvent(null);
      }
      await deleteUserEvent(parentId, user.id);

      // Sync deletion to Google Calendar
      if (eventToDelete.googleEventId) {
        try {
          const token = user.googleAccessToken || (await getStoredGoogleToken());
          if (token && token !== 'demo_token_active') {
            await deleteCalendarEvent(token, eventToDelete.googleEventId);
          }
        } catch (delErr) {
          console.warn('[HomeScreen] Google Calendar delete notice:', delErr);
        }
      }
    },
    [selectedEvent, user.id, user.googleAccessToken]
  );

  // 5. Calculate Departure Plan for an event
  const runOrchestration = useCallback(
    async (eventToAnalyze: CalendarEvent, currentCoords?: Coordinates | null, modeToUse?: CommuteMode) => {
      const activeCoords = currentCoords || location;
      if (!activeCoords) return;
      const mode = modeToUse || commuteMode;

      setLoadingPlan(true);
      try {
        const plan = await orchestrateDeparturePlan(eventToAnalyze, activeCoords, user, mode);
        setDeparturePlan(plan);
        await scheduleAutoAlarmForPlan(plan);

        // Update Google Calendar event with recalculated departure time and reminder
        if (eventToAnalyze.googleEventId) {
          try {
            const token = user.googleAccessToken || (await getStoredGoogleToken());
            if (token && token !== 'demo_token_active') {
              await updateCalendarEvent(token, eventToAnalyze.googleEventId, {
                departureTime: plan.calculatedDepartureTime,
                leadMinutes: plan.breakdown?.totalLeadMinutes || 15,
                explanation: plan.analysis.contextAwareExplanation,
              });
            }
          } catch (syncErr) {
            console.warn('[runOrchestration] Google Calendar update notice:', syncErr);
          }
        }
      } catch (err) {
        console.error('Departure orchestration failed:', err);
      } finally {
        setLoadingPlan(false);
      }
    },
    [location, user, scheduleAutoAlarmForPlan, commuteMode]
  );

  // 6. Calculate Custom Trip Departure Plan
  const handleCalculateTrip = useCallback(
    async (
      targetDestination?: string,
      targetTime?: Date,
      currentCoords?: Coordinates | null,
      customTitle?: string,
      modeToUse?: CommuteMode
    ) => {
      const activeCoords = currentCoords || location || (await loadLocation());
      const dest = (targetDestination || destination).trim();
      const arrival = targetTime || arrivalTime;
      const mode = modeToUse || commuteMode;

      if (!activeCoords || !dest) return;

      setCalculatingTrip(true);
      try {
        const tripEvent: CalendarEvent = {
          id: `trip-${Date.now()}`,
          title: customTitle || `Trip to ${dest}`,
          start: arrival.toISOString(),
          end: new Date(arrival.getTime() + 60 * 60 * 1000).toISOString(),
          location: dest,
        };

        const plan = await orchestrateDeparturePlan(tripEvent, activeCoords, user, mode);
        setTripPlan(plan);
        setDeparturePlan(plan);
        await scheduleAutoAlarmForPlan(plan);
      } catch (err) {
        console.error('Custom trip orchestration error:', err);
      } finally {
        setCalculatingTrip(false);
      }
    },
    [location, destination, arrivalTime, user, loadLocation, scheduleAutoAlarmForPlan, commuteMode]
  );

  const handleChangeCommuteMode = useCallback(
    async (newMode: CommuteMode) => {
      console.log('[HomeScreen] Commute mode changed to:', newMode);
      setCommuteMode(newMode);
      await saveStoredCommuteMode(newMode);

      if (destination.trim()) {
        handleCalculateTrip(destination, arrivalTime, location, undefined, newMode);
      } else if (selectedEvent) {
        runOrchestration(selectedEvent, location, newMode);
      }
    },
    [destination, arrivalTime, location, selectedEvent, handleCalculateTrip, runOrchestration]
  );

  const handleGoRightNow = useCallback(async () => {
    const now = new Date();
    const leadMins = (tripPlan || departurePlan)?.breakdown?.totalLeadMinutes || 35;
    const target = new Date(now.getTime() + leadMins * 60 * 1000);
    setArrivalTime(target);
    await handleCalculateTrip(destination, target);
  }, [destination, tripPlan, departurePlan, handleCalculateTrip]);

  // Initial Boot Flow
  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      // Restore persisted alarm, ringtone, and commute mode preference
      const [savedAlarm, savedRingtone, savedMode] = await Promise.all([
        getStoredAlarm(),
        getStoredRingtoneId(),
        getStoredCommuteMode(),
      ]);

      if (isMounted) {
        if (savedAlarm) setActiveAlarm(savedAlarm);
        if (savedRingtone) setSelectedRingtoneId(savedRingtone);
        if (savedMode) setCommuteMode(savedMode);
      }

      // Check Google Calendar connection status & load user_settings from Supabase
      const [calStatus, userSettings] = await Promise.all([
        checkCalendarConnection(user.googleAccessToken),
        fetchUserSettings(user.id),
      ]);
      if (isMounted) {
        setCalendarSyncStatus(calStatus);
      }

      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents()]);
      if (!isMounted) return;

      // Apply home location from user settings if available
      if (userSettings && userSettings.home_location && !coords?.address) {
        setLocation((prev) => prev ? { ...prev, address: userSettings.home_location } : { latitude: 23.8103, longitude: 90.4125, address: userSettings.home_location });
      }

      loadGreeting(fetchedEvents);

      if (coords) {
        handleCalculateTrip('North South University', undefined, coords);
      } else if (fetchedEvents.length > 0) {
        setSelectedEvent(fetchedEvents[0]);
        runOrchestration(fetchedEvents[0], coords);
      }
    };

    initialize();
    return () => {
      isMounted = false;
    };
  }, []);

  // Monitor alarm trigger time in foreground and auto-initiate trip tracking
  useEffect(() => {
    if (!activeAlarm) return;

    const interval = setInterval(async () => {
      const triggerTime = new Date(activeAlarm.alarmTriggerTime).getTime();
      const now = Date.now();

      // Case 1: Active alarm reached trigger time in foreground -> Ring!
      if (
        activeAlarm.isEnabled &&
        now >= triggerTime &&
        now - triggerTime < 5 * 60 * 1000 &&
        !ringingModalVisible &&
        lastRungAlarmIdRef.current !== activeAlarm.id
      ) {
        lastRungAlarmIdRef.current = activeAlarm.id;
        triggerAlarmRing(activeAlarm);
      }

      // Case 2: Alarm time has arrived or passed (even if user didn't dismiss modal or device was asleep)
      // Automatically ensure trip tracking is started!
      if (now >= triggerTime && activeAlarm.isEnabled) {
        const activeTrip = await getActiveTrip(user.id);
        if (!activeTrip) {
          console.log('[HomeScreen] Alarm trigger time reached/passed. Auto-initiating trip tracking:', activeAlarm.title);
          await startTripOnAlarmDismiss(user.id, activeAlarm, location || undefined);
          const updated = { ...activeAlarm, isEnabled: false };
          setActiveAlarm(updated);
          await saveStoredAlarm(updated);
          await loadHistory();
        }
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [activeAlarm, ringingModalVisible, user.id, location, loadHistory]);

  // Periodic background check for GPS arrival, window focus, and archiving past events
  useEffect(() => {
    const handleActiveCheck = async () => {
      const coords = await loadLocation();
      if (coords) {
        const completed = await checkAndCompleteActiveTrip(user.id, coords);
        if (completed) {
          console.log('[HomeScreen] Periodic check detected trip arrival:', completed.destination);
          await loadHistory();
        }
      }
      if (events.length > 0) {
        await archivePastEventsToHistory(user.id, events);
        await loadHistory();
      }
    };

    const interval = setInterval(handleActiveCheck, 15000);

    // On web, also check whenever the user switches back to the tab/window
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', handleActiveCheck);
    }

    return () => {
      clearInterval(interval);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', handleActiveCheck);
      }
    };
  }, [user.id, events, loadLocation, loadHistory]);

  // Alarm Ringing Trigger
  const triggerAlarmRing = (alarmToRing: DepartureAlarm) => {
    setRingingAlarmData(alarmToRing);
    setRingingModalVisible(true);
    startAlarmSound(alarmToRing.ringtoneId || selectedRingtoneId);
    try {
      Vibration.vibrate([0, 500, 250, 500], true);
    } catch {}
  };

  const handleDismissRinging = async () => {
    stopAlarmSound();
    try {
      Vibration.cancel();
    } catch {}
    setRingingModalVisible(false);
    if (activeAlarm) {
      const updated = { ...activeAlarm, isEnabled: false };
      setActiveAlarm(updated);
      await saveStoredAlarm(updated);

      // Way A: Start tracking commute duration when user stops the alarm
      try {
        await startTripOnAlarmDismiss(user.id, activeAlarm, location || undefined);
        await loadHistory();
      } catch (err) {
        console.warn('[HomeScreen] Error starting trip on alarm dismiss:', err);
      }
    }
  };

  const handleSnoozeRinging = async () => {
    stopAlarmSound();
    try {
      Vibration.cancel();
    } catch {}
    setRingingModalVisible(false);
    lastRungAlarmIdRef.current = null;
    if (activeAlarm) {
      const newTrigger = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      const updated = { ...activeAlarm, alarmTriggerTime: newTrigger, isEnabled: true };
      await scheduleAlarmNotification(updated);
      setActiveAlarm(updated);
      await saveStoredAlarm(updated);
    }
  };

  const handleQuickAddAlarm = useCallback(
    async (
      targetDate: Date,
      customTitle?: string,
      repeatOptions?: { isRepeat: boolean; weekdays: number[] }
    ) => {
      try {
        const currentRingtoneId = await getStoredRingtoneId();
        const tone = AVAILABLE_RINGTONES.find((r) => r.id === currentRingtoneId) || AVAILABLE_RINGTONES[0];

        if (activeAlarm?.scheduledNotificationId) {
          await cancelAlarmNotification(activeAlarm.scheduledNotificationId);
        }

        // Target Date adjustments: If time passed by more than 1 min, schedule for tomorrow
        const adjustedTarget = new Date(targetDate.getTime());
        if (adjustedTarget.getTime() <= Date.now() - 60000) {
          adjustedTarget.setDate(adjustedTarget.getDate() + 1);
        }

        const finalTarget = adjustedTarget.getTime() <= Date.now()
          ? new Date(Date.now() + 1500)
          : adjustedTarget;

        const alarmTitle = customTitle || (destination ? `Trip to ${destination}` : 'Scheduled Alarm');

        const newAlarm: DepartureAlarm = {
          id: `alarm-${Date.now()}`,
          title: alarmTitle,
          destination: destination || 'Scheduled Destination',
          eventStartTime: adjustedTarget.toISOString(),
          departureTime: adjustedTarget.toISOString(),
          alarmTriggerTime: finalTarget.toISOString(),
          offsetMinutes: 0,
          ringtoneId: tone.id,
          ringtoneName: tone.name,
          isEnabled: true,
          isManual: true,
          createdAt: new Date().toISOString(),
        };

        lastRungAlarmIdRef.current = null;

        const notificationId = await scheduleAlarmNotification(newAlarm);
        if (notificationId) {
          newAlarm.scheduledNotificationId = notificationId;
        }

        setActiveAlarm(newAlarm);
        await saveStoredAlarm(newAlarm);

        // Also add the event to calendar UI and Supabase user_events
        const year = adjustedTarget.getFullYear();
        const month = String(adjustedTarget.getMonth() + 1).padStart(2, '0');
        const day = String(adjustedTarget.getDate()).padStart(2, '0');
        const hours = String(adjustedTarget.getHours()).padStart(2, '0');
        const mins = String(adjustedTarget.getMinutes()).padStart(2, '0');

        const isRep = Boolean(repeatOptions?.isRepeat && repeatOptions.weekdays && repeatOptions.weekdays.length > 0);
        await addEvent({
          title: alarmTitle,
          destination: destination || 'Scheduled Destination',
          date: `${year}-${month}-${day}`,
          time: `${hours}:${mins}`,
          type: isRep ? 'repetitional' : 'one_time',
          weekdays: isRep ? repeatOptions!.weekdays : undefined,
          skipAutoAlarm: true, // Preserve manual alarm time
        });
      } catch (err) {
        console.warn('Manual alarm scheduling warning:', err);
      }
    },
    [activeAlarm, destination, addEvent]
  );

  const handleVoiceScheduleTrip = useCallback(
    async (newDest: string, newTargetTime: Date, title?: string, isDirectAlarm?: boolean) => {
      if (isDirectAlarm) {
        // Direct Alarm: Set alarm directly to this exact target time
        await handleQuickAddAlarm(newTargetTime, title);
      } else {
        const year = newTargetTime.getFullYear();
        const month = String(newTargetTime.getMonth() + 1).padStart(2, '0');
        const day = String(newTargetTime.getDate()).padStart(2, '0');
        const hours = String(newTargetTime.getHours()).padStart(2, '0');
        const mins = String(newTargetTime.getMinutes()).padStart(2, '0');
        const eventTitle = title || `Trip to ${newDest.split(',')[0]}`;

        // Default behaviour MUST be one_time unless explicitly repeated
        await addEvent({
          title: eventTitle,
          destination: newDest,
          date: `${year}-${month}-${day}`,
          time: `${hours}:${mins}`,
          type: 'one_time',
        });
      }
    },
    [addEvent, handleQuickAddAlarm]
  );

  const handleTweakAlarmTime = async (newIsoTime: string, isManual: boolean = true) => {
    if (!activeAlarm) return;
    if (activeAlarm.scheduledNotificationId) {
      await cancelAlarmNotification(activeAlarm.scheduledNotificationId);
    }
    const tweakedDate = new Date(newIsoTime);
    const finalTrigger = tweakedDate.getTime() <= Date.now()
      ? new Date(Date.now() + 1500)
      : tweakedDate;

    lastRungAlarmIdRef.current = null;

    const updated: DepartureAlarm = {
      ...activeAlarm,
      alarmTriggerTime: finalTrigger.toISOString(),
      departureTime: newIsoTime,
      isManual,
      isEnabled: true,
    };
    const notificationId = await scheduleAlarmNotification(updated);
    if (notificationId) {
      updated.scheduledNotificationId = notificationId;
    }
    setActiveAlarm(updated);
    await saveStoredAlarm(updated);
  };

  // Alarm Card User Actions
  const handleToggleAlarm = async (enabled: boolean) => {
    if (!activeAlarm) return;
    if (!enabled && activeAlarm.scheduledNotificationId) {
      await cancelAlarmNotification(activeAlarm.scheduledNotificationId);
    }
    const updated = { ...activeAlarm, isEnabled: enabled };
    if (enabled) {
      const notificationId = await scheduleAlarmNotification(updated);
      if (notificationId) updated.scheduledNotificationId = notificationId;
    }
    setActiveAlarm(updated);
    await saveStoredAlarm(updated);
  };

  const handleSelectRingtone = async (ringtone: RingtoneOption) => {
    setSelectedRingtoneId(ringtone.id);
    await saveStoredRingtoneId(ringtone.id);
    if (activeAlarm) {
      const updated = { ...activeAlarm, ringtoneId: ringtone.id, ringtoneName: ringtone.name };
      setActiveAlarm(updated);
      await saveStoredAlarm(updated);
    }
  };

  const handleChangeOffset = async (offsetMins: number) => {
    if (!activeAlarm) return;
    const departureDate = new Date(activeAlarm.departureTime);
    const newTrigger = new Date(departureDate.getTime() - offsetMins * 60 * 1000).toISOString();
    const updated = { ...activeAlarm, offsetMinutes: offsetMins, alarmTriggerTime: newTrigger };
    if (updated.scheduledNotificationId) {
      await cancelAlarmNotification(updated.scheduledNotificationId);
    }
    const notificationId = await scheduleAlarmNotification(updated);
    if (notificationId) updated.scheduledNotificationId = notificationId;
    setActiveAlarm(updated);
    await saveStoredAlarm(updated);
  };

  const handleCancelAlarm = async () => {
    if (activeAlarm?.scheduledNotificationId) {
      await cancelAlarmNotification(activeAlarm.scheduledNotificationId);
    }
    setActiveAlarm(null);
    await saveStoredAlarm(null);
  };

  const handleTestRing = () => {
    const tone = AVAILABLE_RINGTONES.find((r) => r.id === selectedRingtoneId) || AVAILABLE_RINGTONES[0];
    const testAlarm: DepartureAlarm = activeAlarm || {
      id: 'test-alarm',
      title: `Trip to ${destination}`,
      destination: destination,
      eventStartTime: arrivalTime.toISOString(),
      departureTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      alarmTriggerTime: new Date().toISOString(),
      offsetMinutes: 0,
      ringtoneId: tone.id,
      ringtoneName: tone.name,
      isEnabled: true,
      createdAt: new Date().toISOString(),
    };
    triggerAlarmRing(testAlarm);
  };

  // Handle Event Selection
  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedEvent(event);
    if (event.location) {
      setDestination(event.location);
    }
    const evtStart = new Date(event.start);
    if (!isNaN(evtStart.getTime())) {
      setArrivalTime(evtStart);
      handleCalculateTrip(event.location || event.title, evtStart);
    } else {
      runOrchestration(event);
    }
  };

  // Refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents(), loadHistory()]);
      loadGreeting(fetchedEvents);
      if (selectedEvent) {
        runOrchestration(selectedEvent, coords);
      } else {
        handleCalculateTrip(destination, arrivalTime, coords);
      }
    } finally {
      setRefreshing(false);
    }
  };

  // User Logout - completely clear state and purge user local cache
  const handleLogout = async () => {
    setEvents([]);
    setSelectedEvent(null);
    setActiveAlarm(null);
    setDeparturePlan(null);
    setTripPlan(null);
    setTripHistory([]);
    setHistoryModalVisible(false);
    await signOutUser(user.id);
    onLogout();
  };

  const handleConnectGoogleCalendar = async () => {
    try {
      console.log('[HomeScreen] Re-authenticating with Google Calendar for fresh token...');
      await signInWithGoogle();
    } catch (err) {
      console.warn('[HomeScreen] Connect Google Calendar error:', err);
    }
  };

  const handleSettingsSaved = (newSettings: AppSettings, newHomeSettings?: UserSettingsRecord) => {
    if (newHomeSettings?.home_location) {
      setLocation((prev) =>
        prev
          ? { ...prev, address: newHomeSettings.home_location }
          : { latitude: 23.8103, longitude: 90.4125, address: newHomeSettings.home_location }
      );
    }
    if (selectedEvent) {
      runOrchestration(selectedEvent);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        user={user}
        onOpenSettings={() => setSettingsVisible(true)}
        onOpenHistory={() => {
          loadHistory();
          setHistoryModalVisible(true);
        }}
        onLogout={handleLogout}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* TOP: Gemini Interactive Copilot & Voice Assistant */}
        <GeminiChatCard
          context={{
            user,
            events,
            location,
            weather: tripPlan?.weather || departurePlan?.weather,
            traffic: tripPlan?.traffic || departurePlan?.traffic,
            plan: tripPlan || departurePlan,
          }}
          onEventDetected={handleChatbotEventDetected}
        />

        {/* 1. Destination Input, Time, & Calculated Departure Time Card */}
        <TripPlannerCard
          currentLocation={location}
          loadingLocation={loadingLocation}
          onRefreshLocation={loadLocation}
          destination={destination}
          onChangeDestination={setDestination}
          arrivalTime={arrivalTime}
          onChangeArrivalTime={setArrivalTime}
          onCalculate={() => handleCalculateTrip(destination, arrivalTime)}
          onGoRightNow={handleGoRightNow}
          calculating={calculatingTrip}
          plan={tripPlan || departurePlan}
          commuteMode={commuteMode}
          onChangeCommuteMode={handleChangeCommuteMode}
        />

        {/* 2. Dedicated Alarm Section */}
        <DepartureAlarmCard
          alarm={activeAlarm}
          selectedRingtoneId={selectedRingtoneId}
          onToggleAlarm={handleToggleAlarm}
          onSelectRingtone={handleSelectRingtone}
          onChangeOffset={handleChangeOffset}
          onCancelAlarm={handleCancelAlarm}
          onTestRing={handleTestRing}
          onTweakAlarmTime={handleTweakAlarmTime}
          onQuickAddAlarm={handleQuickAddAlarm}
        />

        {/* 3. Future Weather Forecast & Historical Traffic Analysis */}
        <CommuteForecastCard plan={tripPlan || departurePlan} />

        {/* 4. Interactive Embedded Google Map Route View */}
        <GoogleMapRouteView
          origin={location}
          destination={destination}
          height={240}
          commuteMode={commuteMode}
        />

        {/* 4.5. Travel & Commute History Access Card */}
        <TouchableOpacity
          style={styles.historyAccessCard}
          onPress={() => {
            loadHistory();
            setHistoryModalVisible(true);
          }}
          activeOpacity={0.8}
        >
          <View style={styles.historyAccessLeft}>
            <View style={styles.historyAccessIconBadge}>
              <Ionicons name="time" size={20} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.historyAccessTitle}>Travel & Commute History</Text>
              <Text style={styles.historyAccessSubtitle}>
                {tripHistory.length > 0
                  ? `${tripHistory.length} trip(s) recorded • Review durations, routes & weather`
                  : 'Zero trips logged yet • Commute durations log automatically here'}
              </Text>
            </View>
          </View>
          <View style={styles.historyAccessRight}>
            <Text style={styles.historyAccessActionText}>View</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
          </View>
        </TouchableOpacity>

        {/* 5. Google Calendar Format Schedule */}
        <GoogleCalendarScheduleView
          events={events}
          selectedEvent={selectedEvent}
          onSelect={handleSelectEvent}
          onDelete={handleDeleteEvent}
          loading={loadingEvents}
          syncStatus={calendarSyncStatus}
          onConnectGoogleCalendar={handleConnectGoogleCalendar}
        />

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Settings Modal */}
      <SettingsModal
        visible={settingsVisible}
        userId={user.id}
        onClose={() => setSettingsVisible(false)}
        onSaved={handleSettingsSaved}
      />

      {/* Alarm Ringing Overlay Modal */}
      <AlarmRingingModal
        visible={ringingModalVisible}
        alarm={ringingAlarmData || activeAlarm}
        onDismiss={handleDismissRinging}
        onSnooze={handleSnoozeRinging}
      />

      {/* Event Type Selection Modal (One-Time vs Repetitional) */}
      <EventTypeModal
        visible={eventTypeModalVisible}
        event={pendingParsedEvent}
        onSelectType={handleSelectEventTypeChoice}
        onClose={() => {
          setEventTypeModalVisible(false);
          setPendingParsedEvent(null);
        }}
      />

      {/* Travel & Commute History Modal */}
      <TripHistoryModal
        visible={historyModalVisible}
        history={tripHistory}
        loading={loadingHistory}
        userId={user.id}
        userEmail={user.email}
        onClose={() => setHistoryModalVisible(false)}
        onRefresh={loadHistory}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingBottom: 36,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sectionBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  eventsListContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  emptyEventsText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    paddingVertical: 14,
  },
  voiceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(79, 70, 229, 0.25)',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  voiceBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  voiceBannerIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  voiceBannerTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  aiPill: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    marginLeft: 6,
  },
  aiPillText: {
    fontSize: 8,
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: 0.5,
  },
  voiceBannerSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  voiceBannerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
  },
  voiceBannerActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  historyAccessCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
    ...theme.shadows.card,
  },
  historyAccessLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  historyAccessIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyAccessTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  historyAccessSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  historyAccessRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyAccessActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },
});
