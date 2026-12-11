import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { CalendarEvent, CalendarSyncStatus } from '../types';
import { theme } from '../config/theme';

interface GoogleCalendarScheduleViewProps {
  events: CalendarEvent[];
  selectedEvent: CalendarEvent | null;
  onSelect: (event: CalendarEvent) => void;
  onDelete?: (event: CalendarEvent) => void;
  loading?: boolean;
  syncStatus?: CalendarSyncStatus;
  onConnectGoogleCalendar?: () => void;
}

type ViewMode = 'month' | 'week' | 'agenda';

const WEEKDAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Helper to check if two dates are the same calendar day
const isSameDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

// Format a date key for fast map lookup: "YYYY-MM-DD"
const toDateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const GoogleCalendarScheduleView: React.FC<GoogleCalendarScheduleViewProps> = ({
  events,
  selectedEvent,
  onSelect,
  onDelete,
  loading = false,
  syncStatus = 'not_connected',
  onConnectGoogleCalendar,
}) => {
  const today = useMemo(() => new Date(), []);

  // Currently viewed month in the calendar (year & month)
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => {
    // If selectedEvent exists, jump to its month, otherwise today
    if (selectedEvent) {
      const d = new Date(selectedEvent.start);
      if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  // Currently selected date for day filtering
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    if (selectedEvent) {
      const d = new Date(selectedEvent.start);
      if (!isNaN(d.getTime())) return d;
    }
    return today;
  });

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);

  // Map events by "YYYY-MM-DD" for instant lookup and indicator dots
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const evDate = new Date(ev.start);
      if (isNaN(evDate.getTime())) continue;
      const key = toDateKey(evDate);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  // Generate calendar grid for currentMonthDate
  const calendarGrid = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun, 1 = Mon...
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: {
      date: Date;
      isCurrentMonth: boolean;
      dayNumber: number;
      dateKey: string;
    }[] = [];

    // Leading days from previous month
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, daysInPrevMonth - i);
      cells.push({
        date: prevDate,
        isCurrentMonth: false,
        dayNumber: daysInPrevMonth - i,
        dateKey: toDateKey(prevDate),
      });
    }

    // Days in current month
    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const thisDate = new Date(year, month, day);
      cells.push({
        date: thisDate,
        isCurrentMonth: true,
        dayNumber: day,
        dateKey: toDateKey(thisDate),
      });
    }

    // Trailing days from next month to complete the 7-column rows
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const daysToAdd = 7 - remainder;
      for (let day = 1; day <= daysToAdd; day++) {
        const nextDate = new Date(year, month + 1, day);
        cells.push({
          date: nextDate,
          isCurrentMonth: false,
          dayNumber: day,
          dateKey: toDateKey(nextDate),
        });
      }
    }

    return cells;
  }, [currentMonthDate]);

  // Generate the 7 days of the selected week (for 'week' view)
  const weekStrip = useMemo(() => {
    const target = new Date(selectedDate);
    const dayOfWeek = target.getDay();
    const sunday = new Date(target.getFullYear(), target.getMonth(), target.getDate() - dayOfWeek);

    const days: { date: Date; dateKey: string; dayNumber: number; dayName: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      days.push({
        date: d,
        dateKey: toDateKey(d),
        dayNumber: d.getDate(),
        dayName: WEEKDAY_NAMES[i],
      });
    }
    return days;
  }, [selectedDate]);

  // Events filtered for the selected day
  const selectedDateEvents = useMemo(() => {
    const key = toDateKey(selectedDate);
    const list = eventsByDate.get(key) || [];
    return list.slice().sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }, [selectedDate, eventsByDate]);

  // All upcoming events sorted chronologically (for Agenda or 'Show All' mode)
  const allSortedEvents = useMemo(() => {
    return events
      .slice()
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }, [events]);

  // Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleGoToToday = () => {
    const now = new Date();
    setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(now);
    setShowAllUpcoming(false);
  };

  const handleSelectDay = (date: Date) => {
    setSelectedDate(date);
    setShowAllUpcoming(false);
    // If user clicked a day from next or prev month, adjust current month
    if (date.getMonth() !== currentMonthDate.getMonth()) {
      setCurrentMonthDate(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  const formatEventTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const formatEventDuration = (startIso: string, endIso?: string) => {
    try {
      const s = new Date(startIso).getTime();
      const e = endIso ? new Date(endIso).getTime() : s + 3600000;
      const diffMins = Math.max(15, Math.round((e - s) / 60000));
      if (diffMins < 60) return `${diffMins}m`;
      const hrs = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs} hr`;
    } catch {
      return '1 hr';
    }
  };

  const getDayHeaderLabel = (date: Date) => {
    if (isSameDay(date, today)) return 'Today';
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (isSameDay(date, tomorrow)) return 'Tomorrow';
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const handleOpenInGoogleCalendar = (e: any, event: CalendarEvent) => {
    e.stopPropagation();
    const start = new Date(event.start);
    const end = new Date(event.end || start.getTime() + 60 * 60 * 1000);
    const formatGCalDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      event.title
    )}&dates=${formatGCalDate(start)}/${formatGCalDate(end)}&details=${encodeURIComponent(
      event.description || 'Scheduled via DynamicScheduler AI with live commute departure alert'
    )}&location=${encodeURIComponent(event.location || '')}`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url);
    }
  };

  return (
    <View style={styles.card}>
      {/* 1. Header with Google Calendar Brand & Mode Switcher */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          {/* Google Calendar Iconic Date Icon */}
          <View style={styles.googleIconBadge}>
            <View style={styles.googleIconTopBar} />
            <Text style={styles.googleIconDateText}>{today.getDate()}</Text>
          </View>

          <View style={styles.titleColumn}>
            <View style={styles.titleWithBadgeRow}>
              <Text style={styles.cardTitle}>Google Calendar</Text>
              <View style={styles.eventCountBadge}>
                <Text style={styles.eventCountText}>{events.length}</Text>
              </View>
            </View>
            <Text style={styles.cardSubtitle}>
              {currentMonthDate.getFullYear()} Schedule & Departure Sync
            </Text>
          </View>
        </View>

        {/* View Switcher Pills: Month | Week | Agenda */}
        <View style={styles.viewModeTabs}>
          <TouchableOpacity
            style={[styles.viewTab, viewMode === 'month' && styles.viewTabActive]}
            onPress={() => setViewMode('month')}
            activeOpacity={0.7}
          >
            <Text style={[styles.viewTabText, viewMode === 'month' && styles.viewTabTextActive]}>
              Month
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewTab, viewMode === 'week' && styles.viewTabActive]}
            onPress={() => setViewMode('week')}
            activeOpacity={0.7}
          >
            <Text style={[styles.viewTabText, viewMode === 'week' && styles.viewTabTextActive]}>
              Week
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewTab, viewMode === 'agenda' && styles.viewTabActive]}
            onPress={() => setViewMode('agenda')}
            activeOpacity={0.7}
          >
            <Text style={[styles.viewTabText, viewMode === 'agenda' && styles.viewTabTextActive]}>
              Agenda
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sync Status Banner */}
      <View style={styles.syncStatusContainer}>
        {syncStatus === 'synced' ? (
          <View style={styles.syncBadgeSynced}>
            <Ionicons name="checkmark-circle" size={12} color={theme.colors.success} />
            <Text style={styles.syncBadgeTextSynced}>Google Calendar Synced</Text>
          </View>
        ) : syncStatus === 'failed' ? (
          <TouchableOpacity
            style={styles.syncBadgeFailed}
            onPress={onConnectGoogleCalendar}
            activeOpacity={0.8}
          >
            <Ionicons name="alert-circle" size={12} color={theme.colors.danger} />
            <Text style={styles.syncBadgeTextFailed}>Sync Failed • Tap to Reconnect</Text>
            <Ionicons name="chevron-forward" size={10} color={theme.colors.danger} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.syncBadgeConnect}
            onPress={onConnectGoogleCalendar}
            activeOpacity={0.8}
          >
            <Ionicons name="logo-google" size={12} color={theme.colors.primary} />
            <Text style={styles.syncBadgeTextConnect}>Connect Google Calendar</Text>
            <Ionicons name="chevron-forward" size={10} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* 2. Month & Navigation Bar (for Month and Week views) */}
      {viewMode !== 'agenda' && (
        <View style={styles.monthNavRow}>
          <View style={styles.monthDisplayGroup}>
            <Text style={styles.monthTitle}>
              {MONTH_NAMES[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}
            </Text>
            {!isSameDay(selectedDate, today) && (
              <TouchableOpacity
                style={styles.todayPillBtn}
                onPress={handleGoToToday}
                activeOpacity={0.75}
              >
                <Text style={styles.todayPillBtnText}>Today</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.navArrowsGroup}>
            <TouchableOpacity
              style={styles.navArrowBtn}
              onPress={handlePrevMonth}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={18} color={theme.colors.textPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navArrowBtn}
              onPress={handleNextMonth}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 3. MONTH GRID VIEW */}
      {viewMode === 'month' && (
        <View style={styles.monthContainer}>
          {/* Weekday Labels Header */}
          <View style={styles.weekdayRow}>
            {WEEKDAY_NAMES.map((wday) => (
              <Text key={wday} style={styles.weekdayLabel}>
                {wday}
              </Text>
            ))}
          </View>

          {/* 7-Column Day Cells Grid */}
          <View style={styles.gridContainer}>
            {calendarGrid.map((cell, idx) => {
              const isSelected = isSameDay(cell.date, selectedDate);
              const isCellToday = isSameDay(cell.date, today);
              const cellEvents = eventsByDate.get(cell.dateKey) || [];
              const hasEvents = cellEvents.length > 0;

              return (
                <TouchableOpacity
                  key={`${cell.dateKey}-${idx}`}
                  style={[
                    styles.dayCell,
                    isSelected && styles.dayCellSelected,
                    isCellToday && !isSelected && styles.dayCellToday,
                  ]}
                  onPress={() => handleSelectDay(cell.date)}
                  activeOpacity={0.65}
                >
                  <Text
                    style={[
                      styles.dayNumberText,
                      !cell.isCurrentMonth && styles.dayNumberMuted,
                      isCellToday && !isSelected && styles.dayNumberToday,
                      isSelected && styles.dayNumberSelected,
                    ]}
                  >
                    {cell.dayNumber}
                  </Text>

                  {/* Google Calendar colored event indicator dots */}
                  {hasEvents && (
                    <View style={styles.eventDotsRow}>
                      {cellEvents.slice(0, 3).map((ev, dotIdx) => {
                        const isRep = ev.type === 'repetitional';
                        return (
                          <View
                            key={`${ev.id}-${dotIdx}`}
                            style={[
                              styles.eventDot,
                              isSelected
                                ? styles.eventDotSelected
                                : isRep
                                ? styles.eventDotRepetitional
                                : styles.eventDotSingle,
                            ]}
                          />
                        );
                      })}
                      {cellEvents.length > 3 && (
                        <Text style={[styles.plusCountText, isSelected && { color: '#FFFFFF' }]}>
                          +
                        </Text>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* 4. WEEK STRIP VIEW */}
      {viewMode === 'week' && (
        <View style={styles.weekStripContainer}>
          <View style={styles.weekStripRow}>
            {weekStrip.map((item) => {
              const isSelected = isSameDay(item.date, selectedDate);
              const isItemToday = isSameDay(item.date, today);
              const dayEvents = eventsByDate.get(item.dateKey) || [];
              const hasEvents = dayEvents.length > 0;

              return (
                <TouchableOpacity
                  key={item.dateKey}
                  style={[
                    styles.weekDayColumn,
                    isSelected && styles.weekDayColumnSelected,
                    isItemToday && !isSelected && styles.weekDayColumnToday,
                  ]}
                  onPress={() => handleSelectDay(item.date)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.weekDayNameText,
                      isSelected && styles.weekDayNameSelected,
                      isItemToday && !isSelected && styles.weekDayNameToday,
                    ]}
                  >
                    {item.dayName}
                  </Text>

                  <View
                    style={[
                      styles.weekDayCircle,
                      isSelected && styles.weekDayCircleSelected,
                      isItemToday && !isSelected && styles.weekDayCircleToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.weekDayNumText,
                        isSelected && styles.weekDayNumSelected,
                        isItemToday && !isSelected && styles.weekDayNumToday,
                      ]}
                    >
                      {item.dayNumber}
                    </Text>
                  </View>

                  {hasEvents && (
                    <View style={styles.weekDotsRow}>
                      <View
                        style={[
                          styles.eventDot,
                          isSelected ? styles.eventDotSelected : styles.eventDotRepetitional,
                        ]}
                      />
                      {dayEvents.length > 1 && (
                        <Text style={[styles.weekEventsCount, isSelected && { color: '#FFFFFF' }]}>
                          {dayEvents.length}
                        </Text>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* 5. AGENDA / EVENTS LIST SECTION (Google Calendar Schedule styling) */}
      <View style={styles.eventsSection}>
        {/* Section Sub-header */}
        <View style={styles.eventsSectionHeader}>
          <View style={styles.eventsHeaderLeft}>
            <Ionicons name="calendar-outline" size={14} color={theme.colors.primary} />
            <Text style={styles.eventsHeaderTitle}>
              {viewMode === 'agenda' || showAllUpcoming
                ? 'All Scheduled Events'
                : `${getDayHeaderLabel(selectedDate)} (${selectedDateEvents.length})`}
            </Text>
          </View>

          {viewMode !== 'agenda' && (
            <TouchableOpacity
              style={styles.toggleUpcomingBtn}
              onPress={() => setShowAllUpcoming(!showAllUpcoming)}
              activeOpacity={0.7}
            >
              <Text style={styles.toggleUpcomingText}>
                {showAllUpcoming ? 'Filter to Selected Day' : 'Show All'}
              </Text>
              <Ionicons
                name={showAllUpcoming ? 'filter-outline' : 'list-outline'}
                size={12}
                color={theme.colors.primary}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Event Cards Feed */}
        {loading ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Loading events...</Text>
          </View>
        ) : (showAllUpcoming || viewMode === 'agenda' ? allSortedEvents : selectedDateEvents).length ===
          0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="calendar-blank-outline"
              size={32}
              color={theme.colors.textMuted}
            />
            <Text style={styles.emptyTitle}>No events on this day</Text>
            <Text style={styles.emptySubtext}>
              Tell Gemini in the chat (e.g. "Class at NSU at 8 AM") or set an alarm above.
            </Text>
            {events.length > 0 && !showAllUpcoming && (
              <TouchableOpacity
                style={styles.showAllEmptyBtn}
                onPress={() => setShowAllUpcoming(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.showAllEmptyBtnText}>
                  Show all {events.length} upcoming events
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.eventsList}>
            {(showAllUpcoming || viewMode === 'agenda' ? allSortedEvents : selectedDateEvents).map(
              (event) => {
                const isSelected = selectedEvent?.id === event.id;
                const isRep = event.type === 'repetitional';
                const eventStartDate = new Date(event.start);
                const startTime = formatEventTime(event.start);
                const duration = formatEventDuration(event.start, event.end);
                const dateLabel = eventStartDate.toLocaleDateString([], {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                });

                return (
                  <TouchableOpacity
                    key={event.id}
                    style={[styles.eventCard, isSelected && styles.eventCardActive]}
                    onPress={() => onSelect(event)}
                    activeOpacity={0.75}
                  >
                    {/* Google Calendar Colored Left Accent Bar */}
                    <View
                      style={[
                        styles.eventAccentBar,
                        isRep ? styles.eventAccentBarWeekly : styles.eventAccentBarSingle,
                      ]}
                    />

                    {/* Time Column */}
                    <View style={styles.timeColumn}>
                      <Text style={styles.startTimeText}>{startTime}</Text>
                      <Text style={styles.durationText}>{duration}</Text>
                    </View>

                    {/* Event Details Content */}
                    <View style={styles.eventDetailsColumn}>
                      <View style={styles.eventTopRow}>
                        <Text style={styles.eventTitle} numberOfLines={1}>
                          {event.title}
                        </Text>

                        {/* Badges */}
                        <View style={styles.badgesGroup}>
                          {isRep ? (
                            <View style={styles.weeklyBadge}>
                              <Ionicons name="repeat" size={9} color={theme.colors.primary} />
                              <Text style={styles.weeklyBadgeText}>WEEKLY</Text>
                            </View>
                          ) : (
                            <View style={styles.singleBadge}>
                              <Text style={styles.singleBadgeText}>ONE-TIME</Text>
                            </View>
                          )}

                          {isSelected && (
                            <View style={styles.activePill}>
                              <Text style={styles.activePillText}>PLANNING</Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {/* Location & Date Details */}
                      <View style={styles.eventLocationRow}>
                        <Ionicons
                          name="location-sharp"
                          size={12}
                          color={theme.colors.textSecondary}
                        />
                        <Text style={styles.eventLocationText} numberOfLines={1}>
                          {event.location || 'Scheduled Destination'}
                        </Text>
                        <Text style={styles.eventDateSeparator}>•</Text>
                        <Text style={styles.eventDateChipText}>{dateLabel}</Text>
                      </View>
                    </View>

                    {/* Actions: Open in Google Calendar & Delete */}
                    <View style={styles.eventActionGroup}>
                      <TouchableOpacity
                        onPress={(e) => handleOpenInGoogleCalendar(e, event)}
                        style={styles.gcalExportBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="open-outline" size={12} color={theme.colors.primary} style={{ marginRight: 3 }} />
                        <Text style={styles.gcalExportBtnText}>Google Cal</Text>
                      </TouchableOpacity>

                      {onDelete && (
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            onDelete(event);
                          }}
                          style={styles.deleteButton}
                          activeOpacity={0.7}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Ionicons name="trash-outline" size={15} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  googleIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#4285F4',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { boxShadow: '0 2px 5px rgba(66, 133, 244, 0.2)' },
      default: {},
    }),
  },
  googleIconTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 9,
    backgroundColor: '#4285F4',
  },
  googleIconDateText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    marginTop: 6,
  },
  titleColumn: {
    flex: 1,
  },
  titleWithBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  eventCountBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  eventCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  cardSubtitle: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  viewModeTabs: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 8,
    padding: 2.5,
    gap: 2,
  },
  viewTab: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  viewTabActive: {
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      web: { boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
      default: {},
    }),
  },
  viewTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  viewTabTextActive: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    marginBottom: 8,
  },
  monthDisplayGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  todayPillBtn: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  todayPillBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  navArrowsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthContainer: {
    marginBottom: 12,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginVertical: 1,
    paddingVertical: 2,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  dayCellSelected: {
    backgroundColor: theme.colors.primary,
    ...Platform.select({
      web: { boxShadow: '0 2px 6px rgba(79, 70, 229, 0.35)' },
      default: {},
    }),
  },
  dayNumberText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  dayNumberMuted: {
    color: '#CBD5E1',
    fontWeight: '400',
  },
  dayNumberToday: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
  dayNumberSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  eventDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    marginTop: 2,
    height: 5,
  },
  eventDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  eventDotSingle: {
    backgroundColor: theme.colors.info,
  },
  eventDotRepetitional: {
    backgroundColor: theme.colors.primary,
  },
  eventDotSelected: {
    backgroundColor: '#FFFFFF',
  },
  plusCountText: {
    fontSize: 8,
    fontWeight: '900',
    color: theme.colors.primary,
    lineHeight: 8,
  },
  weekStripContainer: {
    marginBottom: 12,
  },
  weekStripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 12,
    padding: 6,
    gap: 4,
  },
  weekDayColumn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 8,
  },
  weekDayColumnToday: {
    backgroundColor: theme.colors.surfaceMuted,
  },
  weekDayColumnSelected: {
    backgroundColor: theme.colors.primary,
  },
  weekDayNameText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  weekDayNameToday: {
    color: theme.colors.primary,
  },
  weekDayNameSelected: {
    color: '#E0E7FF',
  },
  weekDayCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDayCircleToday: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
  },
  weekDayCircleSelected: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  weekDayNumText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  weekDayNumToday: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
  weekDayNumSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  weekDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  weekEventsCount: {
    fontSize: 8,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  eventsSection: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    paddingTop: 10,
  },
  eventsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  eventsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eventsHeaderTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  toggleUpcomingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  toggleUpcomingText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  eventsList: {
    gap: 8,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    paddingLeft: 12,
    overflow: 'hidden',
  },
  eventCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(79, 70, 229, 0.12)' },
      default: {},
    }),
  },
  eventAccentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  eventAccentBarWeekly: {
    backgroundColor: theme.colors.primary,
  },
  eventAccentBarSingle: {
    backgroundColor: theme.colors.info,
  },
  timeColumn: {
    width: 68,
    marginRight: 8,
  },
  startTimeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  durationText: {
    fontSize: 9.5,
    fontWeight: '500',
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  eventDetailsColumn: {
    flex: 1,
  },
  eventTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 4,
  },
  eventTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  badgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  weeklyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    gap: 2,
  },
  weeklyBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  singleBadge: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  singleBadgeText: {
    fontSize: 8,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  activePill: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  activePillText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  eventLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  eventLocationText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    maxWidth: 140,
  },
  eventDateSeparator: {
    fontSize: 10,
    color: theme.colors.textMuted,
    marginHorizontal: 2,
  },
  eventDateChipText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  eventActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 6,
  },
  gcalExportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gcalExportBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  deleteButton: {
    padding: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  emptyText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 6,
  },
  emptySubtext: {
    fontSize: 11,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 15,
  },
  showAllEmptyBtn: {
    marginTop: 10,
    backgroundColor: theme.colors.primaryLight,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  showAllEmptyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  syncStatusContainer: {
    marginBottom: 10,
  },
  syncBadgeSynced: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.successLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  syncBadgeTextSynced: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.successText,
  },
  syncBadgeFailed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.dangerLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  syncBadgeTextFailed: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.dangerText,
  },
  syncBadgeConnect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
  },
  syncBadgeTextConnect: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primaryText,
  },
});
