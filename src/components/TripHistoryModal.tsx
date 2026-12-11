import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { TripHistoryRecord } from '../types';
import { theme } from '../config/theme';
import {
  completeTripManually,
  markLeftHomeManually,
  seedBenchmarkTrips,
  seedBenchmarkTrips15m,
} from '../services/tripHistory';

interface TripHistoryModalProps {
  visible: boolean;
  history: TripHistoryRecord[];
  loading?: boolean;
  userId?: string;
  userEmail?: string;
  onClose: () => void;
  onRefresh?: () => void;
}

export const TripHistoryModal: React.FC<TripHistoryModalProps> = ({
  visible,
  history,
  loading = false,
  userId,
  userEmail,
  onClose,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<'all' | 'completed' | 'recent'>('all');
  const [seeding, setSeeding] = useState(false);

  const emailLower = userEmail?.toLowerCase();
  const isBenchmarkAccount =
    emailLower === 'sazarifgames@gmail.com' || emailLower === 'sadman.zarif.232@northsouth.edu';

  // Format date header
  const formatDateHeader = (isoString?: string) => {
    if (!isoString) return 'Recent Trip';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Recent Trip';
    }
  };

  const formatClockTime = (isoString?: string) => {
    if (!isoString) return '--:--';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  // Group history records by Date string
  const groupedHistory = useMemo(() => {
    const map = new Map<string, TripHistoryRecord[]>();
    for (const item of history) {
      const dateKey = formatDateHeader(item.alarm_stopped_at || item.created_at);
      const list = map.get(dateKey) || [];
      list.push(item);
      map.set(dateKey, list);
    }
    return Array.from(map.entries());
  }, [history]);

  // Aggregate stats
  const totalMinutes = useMemo(() => {
    return history.reduce(
      (acc, curr) =>
        acc +
        (curr.total_duration_minutes ||
          (curr.prep_duration_minutes || 0) + (curr.travel_duration_minutes || curr.estimated_duration_minutes || 0)),
      0
    );
  }, [history]);

  // Method 1: Personalized Average Home Preparation Time using a 25-trip sliding window (recent habits)
  const avgPrepMinutes = useMemo(() => {
    const valid = history.filter(
      (h) => h.status === 'completed' && typeof h.prep_duration_minutes === 'number' && h.prep_duration_minutes > 0
    );
    if (valid.length === 0) return 15;
    const sorted = [...valid].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    const recent = sorted.slice(0, 25);
    const sanitized = recent.map((h) => Math.min(60, Math.max(5, h.prep_duration_minutes || 15)));
    const sum = sanitized.reduce((acc, curr) => acc + curr, 0);
    return Math.round(sum / sanitized.length);
  }, [history]);

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="time" size={20} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.headerTitle}>Travel & Commute History</Text>
                <Text style={styles.headerSubtitle}>
                  Logged trips, departure timestamps & commute durations
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Stats Summary Bar */}
          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{history.length}</Text>
              <Text style={styles.statLabel}>Trips Logged</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#D97706' }]}>{avgPrepMinutes}m</Text>
              <Text style={styles.statLabel}>{history.length > 25 ? 'Recent Prep (25)' : 'Avg Home Prep'}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {totalMinutes >= 60 ? `${(totalMinutes / 60).toFixed(1)} hrs` : `${totalMinutes} mins`}
              </Text>
              <Text style={styles.statLabel}>Total Commute</Text>
            </View>
          </View>

          {/* Body Content */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.loadingText}>Loading trip history...</Text>
            </View>
          ) : history.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="map-outline" size={36} color={theme.colors.textMuted} />
              </View>
              <Text style={styles.emptyTitle}>No Trip History Yet</Text>
              <Text style={styles.emptyDesc}>
                When your departure alarm triggers and you travel to your destination, DynamicScheduler will automatically measure your commute time and log your trip history here.
              </Text>
              {isBenchmarkAccount && (
                <TouchableOpacity
                  style={styles.seedButton}
                  activeOpacity={0.8}
                  disabled={seeding}
                  onPress={async () => {
                    if (!userId) return;
                    setSeeding(true);
                    try {
                      if (userEmail?.toLowerCase() === 'sadman.zarif.232@northsouth.edu') {
                        await seedBenchmarkTrips15m(userId);
                      } else if (userEmail?.toLowerCase() === 'sazarifgames@gmail.com') {
                        await seedBenchmarkTrips(userId);
                      }
                      onRefresh?.();
                    } finally {
                      setSeeding(false);
                    }
                  }}
                >
                  {seeding ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.seedButtonText}>
                        {userEmail?.toLowerCase() === 'sadman.zarif.232@northsouth.edu'
                          ? 'Load 100 NSU Trips (15m Home Prep)'
                          : 'Load 100 NSU Trips (Elephant Rd ➔ NSU)'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
              {groupedHistory.map(([dateLabel, items]) => (
                <View key={dateLabel} style={styles.dateGroup}>
                  <View style={styles.dateHeader}>
                    <Ionicons name="calendar-outline" size={13} color={theme.colors.primary} />
                    <Text style={styles.dateHeaderText}>{dateLabel}</Text>
                  </View>

                  {items.map((item) => {
                    const isCompleted = item.status === 'completed';
                    const isPrepping = item.status === 'in_preparation';
                    const isInTransit = item.status === 'in_transit' || item.status === 'in_progress';
                    const prepMins = item.prep_duration_minutes ?? 15;
                    const travelMins = item.travel_duration_minutes || item.estimated_duration_minutes || 30;
                    const totalMins = item.total_duration_minutes || prepMins + travelMins;

                    return (
                      <View key={item.id} style={styles.tripCard}>
                        {/* Top row: Title and Status Badge */}
                        <View style={styles.tripTopRow}>
                          <Text style={styles.tripTitle} numberOfLines={1}>
                            {item.event_title}
                          </Text>
                          <View
                            style={[
                              styles.statusBadge,
                              isCompleted
                                ? styles.completedBadge
                                : isPrepping
                                ? styles.preppingBadge
                                : styles.inProgressBadge,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusBadgeText,
                                isCompleted
                                  ? styles.completedBadgeText
                                  : isPrepping
                                  ? styles.preppingBadgeText
                                  : styles.inProgressBadgeText,
                              ]}
                            >
                              {isCompleted ? 'Completed ✅' : isPrepping ? 'At Home 🏠' : 'On the Road 🚗'}
                            </Text>
                          </View>
                        </View>

                        {/* Destination */}
                        <View style={styles.destinationRow}>
                          <Ionicons name="location-sharp" size={14} color="#DC2626" />
                          <Text style={styles.destinationText} numberOfLines={1}>
                            {item.destination}
                          </Text>
                        </View>

                        {/* 2-Phase Time Breakdown Box: Home Prep vs On-Road Transit */}
                        <View style={styles.twoPhaseBox}>
                          {/* Phase 1: Home Prep Time */}
                          <View style={styles.phaseCol}>
                            <View style={styles.phaseHeaderRow}>
                              <Ionicons name="home-outline" size={13} color="#D97706" />
                              <Text style={styles.phaseTitle}>Home Prep</Text>
                            </View>
                            <Text style={[styles.phaseValue, { color: '#D97706' }]}>{prepMins} mins</Text>
                            <Text style={styles.phaseSubtext} numberOfLines={1}>
                              {formatClockTime(item.alarm_stopped_at || item.alarm_time)} → {item.left_origin_at ? formatClockTime(item.left_origin_at) : 'Depart'}
                            </Text>
                          </View>

                          <View style={styles.phaseDivider} />

                          {/* Phase 2: On-Road Transit Time */}
                          <View style={styles.phaseCol}>
                            <View style={styles.phaseHeaderRow}>
                              <Ionicons name="car-outline" size={13} color="#2563EB" />
                              <Text style={styles.phaseTitle}>On-Road Transit</Text>
                            </View>
                            <Text style={[styles.phaseValue, { color: '#2563EB' }]}>{travelMins} mins</Text>
                            <Text style={styles.phaseSubtext} numberOfLines={1}>
                              {item.left_origin_at ? formatClockTime(item.left_origin_at) : 'Left home'} → {item.arrived_at ? formatClockTime(item.arrived_at) : 'Destination'}
                            </Text>
                          </View>
                        </View>

                        {/* Total Duration Footer */}
                        <View style={styles.totalDurationBar}>
                          <Text style={styles.totalDurationLabel}>Total (Alarm to Arrival):</Text>
                          <View style={styles.totalDurationBadge}>
                            <Ionicons name="timer-outline" size={12} color="#15803D" style={{ marginRight: 4 }} />
                            <Text style={styles.totalDurationValue}>{totalMins} mins</Text>
                          </View>
                        </View>

                        {/* Environmental conditions recorded */}
                        {(item.weather_summary || item.traffic_delay_minutes !== undefined) && (
                          <View style={styles.telemetryRow}>
                            {item.weather_summary ? (
                              <View style={styles.telemetryChip}>
                                <Text style={styles.telemetryChipText}>
                                  {item.weather_has_rain ? '🌧️ ' : '⛅ '}
                                  {item.weather_summary}
                                </Text>
                              </View>
                            ) : null}

                            {item.traffic_delay_minutes ? (
                              <View style={styles.telemetryChip}>
                                <Text style={styles.telemetryChipText}>
                                  🚦 +{item.traffic_delay_minutes}m delay
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        )}

                        {/* Phase 1 Action: Step out of home */}
                        {isPrepping && (
                          <TouchableOpacity
                            style={styles.manualLeftHomeButton}
                            activeOpacity={0.8}
                            onPress={async () => {
                              if (userId) {
                                await markLeftHomeManually(userId);
                                if (onRefresh) onRefresh();
                              }
                            }}
                          >
                            <Ionicons name="exit-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                            <Text style={styles.manualLeftHomeButtonText}>I've Left Home 🚪 (Start Transit)</Text>
                          </TouchableOpacity>
                        )}

                        {/* Phase 2 Action: Complete trip upon arrival */}
                        {isInTransit && (
                          <TouchableOpacity
                            style={styles.manualArriveButton}
                            activeOpacity={0.8}
                            onPress={async () => {
                              if (userId) {
                                await completeTripManually(userId, item.id);
                                if (onRefresh) onRefresh();
                              }
                            }}
                          >
                            <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                            <Text style={styles.manualArriveButtonText}>I've Arrived 📍 (Complete Trip)</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
              <View style={{ height: 16 }} />
            </ScrollView>
          )}

          {/* Footer note */}
          <View style={styles.footer}>
            <Text style={styles.footerNote}>
              🔒 Commute telemetry is securely tied to your account.
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#F8FAFC',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: theme.colors.border,
  },
  cloudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cloudBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  scrollArea: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  dateGroup: {
    marginBottom: 16,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingLeft: 4,
  },
  dateHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  tripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  tripTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  completedBadge: {
    backgroundColor: '#DCFCE7',
  },
  completedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  inProgressBadge: {
    backgroundColor: '#FEF3C7',
  },
  inProgressBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
  },
  preppingBadge: {
    backgroundColor: '#FEF3C7',
  },
  preppingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },
  destinationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  destinationText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  twoPhaseBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  phaseCol: {
    flex: 1,
    alignItems: 'center',
  },
  phaseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  phaseTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  phaseValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  phaseSubtext: {
    fontSize: 9.5,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  phaseDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  totalDurationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  totalDurationLabel: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  totalDurationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  totalDurationValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  manualLeftHomeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D97706',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  manualLeftHomeButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  timelineBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  timelineItem: {
    alignItems: 'center',
  },
  timelineLabel: {
    fontSize: 9.5,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginBottom: 2,
  },
  timelineTime: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
  },
  durationPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  telemetryChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  telemetryChipText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  emptyContainer: {
    padding: 36,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  seedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 16,
  },
  seedButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: '#F8FAFC',
  },
  footerNote: {
    fontSize: 10,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  manualArriveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  manualArriveButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
