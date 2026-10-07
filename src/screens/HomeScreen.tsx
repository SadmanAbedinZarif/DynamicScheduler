import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  FlatList,
  Alert,
} from 'react-native';
import { Header } from '../components/Header';
import { AiWelcomeCard } from '../components/AiWelcomeCard';
import { CurrentLocationCard } from '../components/CurrentLocationCard';
import { EventCard } from '../components/EventCard';
import { DepartureAdvisoryCard } from '../components/DepartureAdvisoryCard';
import { GeminiChatCard } from '../components/GeminiChatCard';
import { SettingsModal } from '../components/SettingsModal';

import { UserProfile, CalendarEvent, Coordinates, ScheduledDeparturePlan, AppSettings, ChatContext } from '../types';
import { getCurrentDeviceLocation } from '../services/location';
import { fetchGoogleCalendarEvents } from '../services/googleCalendar';
import { generateGeminiWelcomeGreeting } from '../services/gemini';
import { orchestrateDeparturePlan } from '../services/orchestrator';
import { sendImmediateTestAlert } from '../services/notifications';
import { signOutUser } from '../services/supabase';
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

  const [aiGreeting, setAiGreeting] = useState<string>('Initializing Gemini Commute Intelligence...');
  const [loadingGreeting, setLoadingGreeting] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);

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

  // 4. Calculate Departure Plan for an event
  const runOrchestration = useCallback(
    async (eventToAnalyze: CalendarEvent, currentCoords?: Coordinates | null) => {
      const activeCoords = currentCoords || location;
      if (!activeCoords) return;

      setLoadingPlan(true);
      try {
        const plan = await orchestrateDeparturePlan(eventToAnalyze, activeCoords, user);
        setDeparturePlan(plan);
      } catch (err) {
        console.error('Departure orchestration failed:', err);
      } finally {
        setLoadingPlan(false);
      }
    },
    [location, user]
  );

  // Initial Boot Flow
  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents()]);
      if (!isMounted) return;

      loadGreeting(fetchedEvents);

      if (fetchedEvents.length > 0) {
        setSelectedEvent(fetchedEvents[0]);
        runOrchestration(fetchedEvents[0], coords);
      }
    };

    initialize();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle Event Selection
  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedEvent(event);
    runOrchestration(event);
  };

  // Pull-to-refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [coords, fetchedEvents] = await Promise.all([loadLocation(), loadEvents()]);
      await loadGreeting(fetchedEvents);
      const target = selectedEvent || fetchedEvents[0];
      if (target) {
        await runOrchestration(target, coords);
      }
    } finally {
      setRefreshing(false);
    }
  };

  // Schedule Alert Action
  const handleScheduleAlert = () => {
    if (!departurePlan) return;
    setDeparturePlan((prev) => (prev ? { ...prev, isScheduled: true } : null));
    Alert.alert(
      'Departure Alert Scheduled',
      `You will be notified prior to ${new Date(
        departurePlan.calculatedDepartureTime
      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} with context awareness for rain & traffic.`
    );
  };

  // Immediate Test Notification Action
  const handleTestNotification = async () => {
    if (!departurePlan) return;
    await sendImmediateTestAlert(
      departurePlan.eventTitle,
      departurePlan.analysis.contextAwareExplanation
    );
    Alert.alert('Test Notification Sent', 'Check your Android notification shade to see the context-aware alert!');
  };

  // User Logout
  const handleLogout = async () => {
    await signOutUser();
    onLogout();
  };

  const handleSettingsSaved = (newSettings: AppSettings) => {
    // Re-run analysis with updated keys
    if (selectedEvent) {
      runOrchestration(selectedEvent);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        user={user}
        onOpenSettings={() => setSettingsVisible(true)}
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
        {/* Gemini AI Welcome Card */}
        <AiWelcomeCard
          greeting={aiGreeting}
          loading={loadingGreeting}
          onRefresh={() => loadGreeting(events)}
        />

        {/* Current Phone GPS Location */}
        <CurrentLocationCard
          location={location}
          loading={loadingLocation}
          onRefresh={loadLocation}
        />

        {/* Upcoming Google Calendar Events Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Google Calendar Events</Text>
          <Text style={styles.sectionBadge}>{events.length} Upcoming</Text>
        </View>

        {/* Horizontal Events Carousel */}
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
              {loadingEvents ? 'Fetching Google Calendar events...' : 'No upcoming events found.'}
            </Text>
          }
        />

        {/* Live Context Departure Advisory */}
        <DepartureAdvisoryCard
          plan={departurePlan}
          loading={loadingPlan}
          onScheduleAlert={handleScheduleAlert}
          onSendTestNotification={handleTestNotification}
        />

        {/* Interactive Gemini AI Copilot Chat */}
        <GeminiChatCard
          context={{
            user,
            events,
            location,
            weather: departurePlan?.weather || null,
            traffic: departurePlan?.traffic || null,
            plan: departurePlan,
          }}
        />

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Settings Modal */}
      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onSaved={handleSettingsSaved}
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
    paddingBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionBadge: {
    color: theme.colors.primaryDark,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  eventsListContent: {
    paddingHorizontal: 16,
    paddingBottom: 2,
  },
  emptyEventsText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    paddingVertical: 8,
  },
});
