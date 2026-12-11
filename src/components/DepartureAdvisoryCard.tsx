import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScheduledDeparturePlan } from '../types';
import { theme } from '../config/theme';

interface DepartureAdvisoryCardProps {
  plan: ScheduledDeparturePlan | null;
  loading: boolean;
  onScheduleAlert: () => void;
  onSendTestNotification: () => void;
}

export const DepartureAdvisoryCard: React.FC<DepartureAdvisoryCardProps> = ({
  plan,
  loading,
  onScheduleAlert,
  onSendTestNotification,
}) => {
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.loadingText}>
          Synthesizing phone GPS, live traffic, rain forecast, and Gemini AI reasoning...
        </Text>
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="compass-outline" size={28} color={theme.colors.textMuted} />
        <Text style={styles.emptyText}>Select an upcoming event above to run Gemini departure analysis.</Text>
      </View>
    );
  }

  const departureDate = new Date(plan.calculatedDepartureTime);
  const departureTimeString = !isNaN(departureDate.getTime())
    ? departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '--:--';
  const eventStartDate = new Date(plan.eventStartTime);
  const eventStartTimeString = !isNaN(eventStartDate.getTime())
    ? eventStartDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  const getTrafficColor = (condition: string) => {
    switch (condition) {
      case 'LIGHT':
        return theme.colors.success;
      case 'MODERATE':
        return theme.colors.warning;
      case 'HEAVY':
      case 'SEVERE':
        return theme.colors.danger;
      default:
        return theme.colors.primary;
    }
  };

  return (
    <View style={styles.container}>
      {/* Destination & Departure Header */}
      <View style={styles.header}>
        <Text style={styles.subTitle}>DESTINATION ADVISORY</Text>
        <Text style={styles.destinationTitle}>{plan.eventTitle}</Text>
        <Text style={styles.destinationAddress} numberOfLines={1}>
          📍 {plan.destination}
        </Text>
      </View>

      {/* Recommended Departure Highlight Banner */}
      <View style={styles.departureBanner}>
        <View style={styles.departureBannerLeft}>
          <Text style={styles.departureLabel}>RECOMMENDED DEPARTURE</Text>
          <Text style={styles.departureTime}>{departureTimeString}</Text>
          <Text style={styles.eventTimeNote}>To arrive before {eventStartTimeString}</Text>
        </View>

        <View style={styles.bufferBadge}>
          <MaterialCommunityIcons name="clock-fast" size={14} color={theme.colors.warningText} />
          <Text style={styles.bufferBadgeText}>+{plan.analysis.departureBufferMinutes}m Buffer</Text>
        </View>
      </View>

      {/* Mathematical Breakdown Formula */}
      {plan.breakdown && (() => {
        const mode = plan.commuteMode || plan.breakdown.commuteMode || plan.traffic.commuteMode || 'car';
        const modeEmoji = mode === 'motorcycle' ? '🏍️' : mode === 'transit' ? '🚌' : mode === 'walking' ? '🚶' : '🚗';
        const modeVerb = mode === 'motorcycle' ? 'bike' : mode === 'transit' ? 'transit' : mode === 'walking' ? 'walk' : 'drive';
        return (
          <View style={styles.breakdownFormula}>
            <Ionicons name="calculator-outline" size={13} color={theme.colors.primary} />
            <Text style={styles.breakdownFormulaText}>
              {eventStartTimeString} − {plan.breakdown.totalLeadMinutes}m lead ({plan.breakdown.userPrepMinutes ? `${plan.breakdown.userPrepMinutes}m prep + ` : ''}{modeEmoji} {plan.breakdown.transitMinutes}m {modeVerb}{plan.breakdown.rainBufferMinutes > 0 ? ` + ${plan.breakdown.rainBufferMinutes}m rain` : ''} + {plan.breakdown.cushionBufferMinutes}m cushion) = {departureTimeString}
            </Text>
          </View>
        );
      })()}

      {/* Metrics Row: Weather & Live Traffic */}
      <View style={styles.metricsRow}>
        {/* Weather Card */}
        <View style={[styles.metricCard, plan.weather.hasRain && styles.rainBorder]}>
          <View style={styles.metricCardHeader}>
            <MaterialCommunityIcons
              name={plan.weather.hasRain ? 'weather-pouring' : 'weather-partly-cloudy'}
              size={16}
              color={plan.weather.hasRain ? theme.colors.info : theme.colors.warning}
            />
            <Text style={styles.metricCardTitle}>Weather</Text>
          </View>
          <Text style={styles.metricMainValue}>{plan.weather.temperatureC}°C</Text>
          <Text style={styles.metricStatusText} numberOfLines={1}>
            {plan.weather.condition}
          </Text>

          {plan.weather.hasRain ? (
            <View style={styles.alertTag}>
              <Text style={styles.alertTagText}>🌧️ Rain ({plan.weather.precipitationProbability}%)</Text>
            </View>
          ) : (
            <Text style={styles.metricSubText}>Clear conditions</Text>
          )}
        </View>

        {/* Live Traffic / Transit Card */}
        <View style={styles.metricCard}>
          <View style={styles.metricCardHeader}>
            <Ionicons
              name={
                (plan.commuteMode || plan.traffic.commuteMode) === 'motorcycle'
                  ? 'bicycle'
                  : (plan.commuteMode || plan.traffic.commuteMode) === 'transit'
                  ? 'bus'
                  : (plan.commuteMode || plan.traffic.commuteMode) === 'walking'
                  ? 'walk'
                  : 'car-sport'
              }
              size={16}
              color={getTrafficColor(plan.traffic.trafficCondition)}
            />
            <Text style={styles.metricCardTitle}>
              {(plan.commuteMode || plan.traffic.commuteMode) === 'motorcycle'
                ? 'Bike Route'
                : (plan.commuteMode || plan.traffic.commuteMode) === 'transit'
                ? 'Transit Route'
                : (plan.commuteMode || plan.traffic.commuteMode) === 'walking'
                ? 'Walking Route'
                : 'Live Traffic'}
            </Text>
          </View>
          <Text style={styles.metricMainValue}>{plan.traffic.durationInTrafficMinutes} min</Text>
          <Text style={styles.metricStatusText}>
            {plan.traffic.distanceKm} km • {plan.traffic.trafficCondition}
          </Text>

          {plan.traffic.trafficDelayMinutes > 0 ? (
            <View style={[styles.alertTag, { backgroundColor: theme.colors.dangerLight }]}>
              <Text style={[styles.alertTagText, { color: theme.colors.dangerText }]}>
                +{plan.traffic.trafficDelayMinutes}m Traffic Delay
              </Text>
            </View>
          ) : (
            <Text style={styles.metricSubText}>Flowing normally</Text>
          )}
        </View>
      </View>

      {/* Context Awareness Reason Box */}
      <View style={styles.contextBox}>
        <View style={styles.contextHeader}>
          <MaterialCommunityIcons name="brain" size={14} color={theme.colors.primary} />
          <Text style={styles.contextHeaderTitle}>Gemini Context Awareness</Text>
        </View>

        <Text style={styles.explanationText}>{plan.analysis.contextAwareExplanation}</Text>

        {plan.analysis.reasons && plan.analysis.reasons.length > 0 && (
          <View style={styles.reasonsList}>
            {plan.analysis.reasons.map((reason, index) => (
              <View key={index} style={styles.reasonItem}>
                <Ionicons name="checkmark-circle-outline" size={12} color={theme.colors.primary} />
                <Text style={styles.reasonItemText}>{reason}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Actions */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.scheduleBtn, plan.isScheduled && styles.scheduledBtn]}
          onPress={onScheduleAlert}
          activeOpacity={0.8}
        >
          <Ionicons
            name={plan.isScheduled ? 'checkmark-circle' : 'notifications-outline'}
            size={16}
            color={theme.colors.textInverse}
          />
          <Text style={styles.scheduleBtnText}>
            {plan.isScheduled ? 'Alert Scheduled' : 'Schedule Android Alert'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.testNotifBtn}
          onPress={onSendTestNotification}
          activeOpacity={0.8}
        >
          <Ionicons name="phone-portrait-outline" size={14} color={theme.colors.textSecondary} />
          <Text style={styles.testNotifBtnText}>Test Alert</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 13,
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  loadingContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 24,
    marginHorizontal: 16,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 20,
    marginHorizontal: 16,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  header: {
    marginBottom: 10,
  },
  subTitle: {
    color: theme.colors.primary,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  destinationTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  destinationAddress: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    marginTop: 2,
  },
  departureBanner: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 8,
  },
  breakdownFormula: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 10,
  },
  breakdownFormulaText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
    flex: 1,
  },
  departureBannerLeft: {
    flex: 1,
  },
  departureLabel: {
    color: theme.colors.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  departureTime: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 1,
  },
  eventTimeNote: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 1,
  },
  bufferBadge: {
    backgroundColor: theme.colors.warningLight,
    borderWidth: 1,
    borderColor: theme.colors.warningBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bufferBadgeText: {
    color: theme.colors.warningText,
    fontSize: 10.5,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSubtle,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rainBorder: {
    borderColor: theme.colors.infoBorder,
    backgroundColor: theme.colors.infoLight,
  },
  metricCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  metricCardTitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  metricMainValue: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  metricStatusText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 1,
  },
  metricSubText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    marginTop: 3,
  },
  alertTag: {
    backgroundColor: theme.colors.infoLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  alertTagText: {
    color: theme.colors.infoText,
    fontSize: 9.5,
    fontWeight: '600',
  },
  contextBox: {
    backgroundColor: theme.colors.primaryLight,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    marginBottom: 10,
  },
  contextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 5,
  },
  contextHeaderTitle: {
    color: theme.colors.primaryDark,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  explanationText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  reasonsList: {
    marginTop: 8,
    gap: 4,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reasonItemText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scheduleBtn: {
    flex: 2,
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  scheduledBtn: {
    backgroundColor: theme.colors.success,
  },
  scheduleBtnText: {
    color: theme.colors.textInverse,
    fontSize: 12.5,
    fontWeight: '700',
  },
  testNotifBtn: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  testNotifBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
});
