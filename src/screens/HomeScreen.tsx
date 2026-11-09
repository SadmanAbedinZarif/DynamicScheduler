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
import { VoiceAssistantModal } from '../components/VoiceAssistantModal';

import {
  UserProfile,
  CalendarEvent,
  Coordinates,
  ScheduledDeparturePlan,
  AppSettings,
  DepartureAlarm,
  RingtoneOption,
} from '../types';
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
  const [voiceModalVisible, setVoiceModalVisible] = useState(false);

  // 1. Fetch Location
  const loadLocation = useCallback(async (): Promise<Coordinates> => {
    setLoadingLocation(true);
    try {
      const coords = await getCurrentDeviceLocation();
      setLocation(coords);
      return coords;
    } finally {
      setLoadingLocation(false);
    }
  }, []);

  // 2. Fetch Events
  const loadEvents = useCallback(async (): Promise<CalendarEvent[]> => {
    setLoadingEvents(true);
    try {
      const fetched = await fetchGoogleCalendarEvents(user.googleAccessToken);
      setEvents(fetched);
      if (fetched.length > 0 && !selectedEvent) {
        setSelectedEvent(fetched[0]);
      }
      return fetched;
    } finally {
      setLoadingEvents(false);
    }
  }, [user.googleAccessToken, selectedEvent]);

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

  // 5. Calculate Departure Plan for an event
  const runOrchestration = useCallback(
    async (eventToAnalyze: CalendarEvent, currentCoords?: Coordinates | null) => {
      const activeCoords = currentCoords || location;
      if (!activeCoords) return;

      setLoadingPlan(true);
      try {
        const plan = await orchestrateDeparturePlan(eventToAnalyze, activeCoords, user);
        setDeparturePlan(plan);
        await scheduleAutoAlarmForPlan(plan);
      } catch (err) {
        console.error('Departure orchestration failed:', err);
      } finally {
        setLoadingPlan(false);
      }
    },
    [location, user, scheduleAutoAlarmForPlan]
  );

  // 6. Calculate Custom Trip Departure Plan
  const handleCalculateTrip = useCallback(
    async (
      targetDestination?: string,
      targetTime?: Date,
      currentCoords?: Coordinates | null,
      customTitle?: string
    ) => {
      const activeCoords = currentCoords || location || (await loadLocation());
      const dest = (targetDestination || destination).trim();
      const arrival = targetTime || arrivalTime;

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

        const plan = await orchestrateDeparturePlan(tripEvent, activeCoords, user);
        setTripPlan(plan);
        setDeparturePlan(plan);
        await scheduleAutoAlarmForPlan(plan);
      } catch (err) {
        console.error('Custom trip orchestration error:', err);
      } finally {
        setCalculatingTrip(false);
      }
    },
    [location, destination, arrivalTime, user, loadLocation, scheduleAutoAlarmForPlan]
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
      // Restore persisted alarm & ringtone preference
      const [savedAlarm, savedRingtone] = await Promise.all([
        getStoredAlarm(),
        getStoredRingtoneId(),
      ]);

      if (isMounted) {
        if (savedAlarm) setActiveAlarm(savedAlarm);
        if (savedRingtone) setSelectedRingtoneId(savedRingtone);
      }

      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents()]);
      if (!isMounted) return;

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

  // Monitor alarm trigger time in foreground (checks every 1 second)
  useEffect(() => {
    if (!activeAlarm || !activeAlarm.isEnabled) return;

    const interval = setInterval(() => {
      const triggerTime = new Date(activeAlarm.alarmTriggerTime).getTime();
      const now = Date.now();
      // If alarm trigger time is reached and not already ringing
      if (
        now >= triggerTime &&
        now - triggerTime < 5 * 60 * 1000 &&
        !ringingModalVisible &&
        lastRungAlarmIdRef.current !== activeAlarm.id
      ) {
        lastRungAlarmIdRef.current = activeAlarm.id;
        triggerAlarmRing(activeAlarm);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeAlarm, ringingModalVisible]);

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
    async (targetDate: Date, customTitle?: string) => {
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

        const newAlarm: DepartureAlarm = {
          id: `alarm-${Date.now()}`,
          title: customTitle || (destination ? `Trip to ${destination}` : 'Scheduled Alarm'),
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
      } catch (err) {
        console.warn('Manual alarm scheduling warning:', err);
      }
    },
    [activeAlarm, destination]
  );

  const handleVoiceScheduleTrip = useCallback(
    async (newDest: string, newTargetTime: Date, title?: string, isDirectAlarm?: boolean) => {
      if (isDirectAlarm) {
        // Direct Alarm: Set alarm directly to this exact target time
        await handleQuickAddAlarm(newTargetTime, title);
      } else {
        // Commute Trip: Calculate route, weather, traffic, and set departure alarm
        setDestination(newDest);
        setArrivalTime(newTargetTime);

        const newEvent: CalendarEvent = {
          id: `voice-${Date.now()}`,
          title: title || `Trip to ${newDest.split(',')[0]}`,
          start: newTargetTime.toISOString(),
          end: new Date(newTargetTime.getTime() + 60 * 60 * 1000).toISOString(),
          location: newDest,
        };

        setEvents((prev) => [newEvent, ...prev.filter((e) => e.id !== newEvent.id)]);
        setSelectedEvent(newEvent);

        await handleCalculateTrip(newDest, newTargetTime, undefined, title);
      }
    },
    [handleCalculateTrip, handleQuickAddAlarm]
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
      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents()]);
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

  // User Logout
  const handleLogout = async () => {
    await signOutUser();
    onLogout();
  };

  const handleSettingsSaved = (newSettings: AppSettings) => {
    if (selectedEvent) {
      runOrchestration(selectedEvent);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        user={user}
        onOpenSettings={() => setSettingsVisible(true)}
        onOpenVoiceAssistant={() => setVoiceModalVisible(true)}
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
        {/* Voice Assistant Quick Banner */}
        <TouchableOpacity
          style={styles.voiceBanner}
          onPress={() => setVoiceModalVisible(true)}
          activeOpacity={0.8}
        >
          <View style={styles.voiceBannerLeft}>
            <View style={styles.voiceBannerIcon}>
              <Ionicons name="mic" size={17} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.voiceBannerTitle}>AI Voice Commute Assistant</Text>
                <View style={styles.aiPill}>
                  <Text style={styles.aiPillText}>FREE AI</Text>
                </View>
              </View>
              <Text style={styles.voiceBannerSubtitle} numberOfLines={1}>
                Tap to speak: "Class at NSU tomorrow at 2 PM"
              </Text>
            </View>
          </View>
          <View style={styles.voiceBannerAction}>
            <Text style={styles.voiceBannerActionText}>Speak</Text>
            <Ionicons name="sparkles" size={12} color={theme.colors.primary} style={{ marginLeft: 3 }} />
          </View>
        </TouchableOpacity>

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
        />

        {/* 4. Schedule Carousel */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Schedule</Text>
          <Text style={styles.sectionBadge}>{events.length} Events</Text>
        </View>

        <FlatList
          horizontal
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <EventCard
              event={item}
              isSelected={selectedEvent?.id === item.id}
              onSelect={handleSelectEvent}
            />
          )}
          contentContainerStyle={styles.eventsListContent}
          showsHorizontalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={styles.emptyEventsText}>
              {loadingEvents ? 'Loading schedule...' : 'No events scheduled.'}
            </Text>
          }
        />

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Settings Modal */}
      <SettingsModal
        visible={settingsVisible}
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

      {/* Voice Assistant Modal */}
      <VoiceAssistantModal
        visible={voiceModalVisible}
        onClose={() => setVoiceModalVisible(false)}
        onScheduleTrip={handleVoiceScheduleTrip}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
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
});
