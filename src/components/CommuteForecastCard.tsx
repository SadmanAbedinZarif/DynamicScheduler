import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScheduledDeparturePlan } from '../types';
import { theme } from '../config/theme';

interface CommuteForecastCardProps {
  plan: ScheduledDeparturePlan | null;
}

export const CommuteForecastCard: React.FC<CommuteForecastCardProps> = ({ plan }) => {
  if (!plan) return null;

  const { weather, traffic, breakdown } = plan;
  const isWet = weather.hasRain || weather.precipitationProbability >= 40;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconBadge}>
            <MaterialCommunityIcons name="chart-timeline-variant" size={17} color={theme.colors.primary} />
          </View>
          <View>
            <Text style={styles.cardTitle}>Forecast & Traffic Analysis</Text>
            <Text style={styles.cardSubtitle}>
              {weather.targetTimeLabel || 'Scheduled Trip Window'}
            </Text>
          </View>
        </View>

        <View style={styles.regionBadge}>
          <Text style={styles.regionBadgeText}>Dhaka, Bangladesh</Text>
        </View>
      </View>

      {/* 1. Weather Forecast Section */}
      <View style={styles.sectionBox}>
        <View style={styles.sectionHeader}>
          <Ionicons
            name={isWet ? 'rainy' : 'partly-sunny'}
            size={15}
            color={isWet ? theme.colors.info : theme.colors.warning}
          />
          <Text style={styles.sectionHeading}>
            {weather.isFutureForecast ? 'Weather Forecast at Scheduled Time' : 'Current Weather'}
          </Text>
          {isWet && (
            <View style={styles.rainAlertPill}>
              <Text style={styles.rainAlertText}>{weather.precipitationProbability}% RAIN</Text>
            </View>
          )}
        </View>

        <View style={styles.weatherDetailsRow}>
          <View style={styles.weatherMetric}>
            <Text style={styles.metricVal}>{weather.temperatureC}°C</Text>
            <Text style={styles.metricLabel}>{weather.condition}</Text>
          </View>

          <View style={styles.weatherMetric}>
            <Text style={[styles.metricVal, isWet && styles.metricValWet]}>
              {weather.precipitationProbability}%
            </Text>
            <Text style={styles.metricLabel}>Rain Probability</Text>
          </View>

          <View style={styles.weatherMetric}>
            <Text style={styles.metricVal}>{weather.rainIntensityMm ?? 0} mm/h</Text>
            <Text style={styles.metricLabel}>Expected Rain</Text>
          </View>

          <View style={styles.weatherMetric}>
            <Text style={styles.metricVal}>+{breakdown?.rainBufferMinutes ?? 0} min</Text>
            <Text style={styles.metricLabel}>Rain Buffer</Text>
          </View>
        </View>
      </View>

      {/* 2. Historical & Predictive Traffic Section */}
      <View style={[styles.sectionBox, styles.sectionBoxSpacing]}>
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons
            name={
              (traffic.commuteMode || plan.commuteMode) === 'motorcycle'
                ? 'motorbike'
                : (traffic.commuteMode || plan.commuteMode) === 'transit'
                ? 'bus-clock'
                : (traffic.commuteMode || plan.commuteMode) === 'walking'
                ? 'walk'
                : 'car-clock'
            }
            size={16}
            color={theme.colors.primary}
          />
          <Text style={styles.sectionHeading}>
            {traffic.isHistoricalPrediction ? 'Day-of-Week Traffic Model' : 'Live Road Traffic'}
          </Text>
          <View
            style={[
              styles.trafficPill,
              traffic.trafficCondition === 'SEVERE'
                ? styles.trafficPillSevere
                : traffic.trafficCondition === 'HEAVY'
                ? styles.trafficPillHeavy
                : styles.trafficPillMod,
            ]}
          >
            <Text style={styles.trafficPillText}>
              {((traffic.commuteMode || plan.commuteMode) === 'motorcycle'
                ? 'BIKE'
                : (traffic.commuteMode || plan.commuteMode) === 'transit'
                ? 'TRANSIT'
                : (traffic.commuteMode || plan.commuteMode) === 'walking'
                ? 'WALK'
                : 'CAR') + ' • ' + traffic.trafficCondition}
            </Text>
          </View>
        </View>

        <Text style={styles.patternName}>
          {traffic.dayOfWeekPattern || traffic.routeSummary}
        </Text>

        <View style={styles.trafficStatsRow}>
          <View style={styles.statCol}>
            <Text style={styles.statVal}>{traffic.durationMinutes} min</Text>
            <Text style={styles.statLabel}>Free-Flow Time</Text>
          </View>

          <Text style={styles.plusSign}>+</Text>

          <View style={styles.statCol}>
            <Text style={[styles.statVal, styles.statValDelay]}>+{traffic.trafficDelayMinutes} min</Text>
            <Text style={styles.statLabel}>Predicted Delay</Text>
          </View>

          <Text style={styles.equalsSign}>=</Text>

          <View style={styles.statCol}>
            <Text style={[styles.statVal, styles.statValTotal]}>{traffic.durationInTrafficMinutes} min</Text>
            <Text style={styles.statLabel}>Transit Time</Text>
          </View>
        </View>
      </View>

      {/* 3. Mathematical Formula Lead Time Breakdown */}
      {breakdown && (
        <View style={styles.formulaSummaryBox}>
          <Text style={styles.formulaTitle}>Departure Calculation Breakdown</Text>
          <View style={styles.formulaRow}>
            {typeof breakdown.userPrepMinutes === 'number' && breakdown.userPrepMinutes > 0 && (
              <>
                <Text style={styles.formulaItem}>
                  Home Prep: <Text style={[styles.bold, { color: '#D97706' }]}>{breakdown.userPrepMinutes}m</Text>
                </Text>
                <Text style={styles.formulaPlus}>+</Text>
              </>
            )}
            <Text style={styles.formulaItem}>
              Transit: <Text style={styles.bold}>{breakdown.transitMinutes}m</Text>
            </Text>
            <Text style={styles.formulaPlus}>+</Text>
            <Text style={styles.formulaItem}>
              Rain: <Text style={styles.bold}>{breakdown.rainBufferMinutes}m</Text>
            </Text>
            <Text style={styles.formulaPlus}>+</Text>
            <Text style={styles.formulaItem}>
              Buffer: <Text style={styles.bold}>{breakdown.cushionBufferMinutes}m</Text>
            </Text>
            <Text style={styles.formulaPlus}>=</Text>
            <Text style={styles.formulaTotal}>{breakdown.totalLeadMinutes}m Lead Time</Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  cardSubtitle: {
    fontSize: 10.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  regionBadge: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  regionBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  sectionBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionBoxSpacing: {
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    flex: 1,
  },
  rainAlertPill: {
    backgroundColor: theme.colors.infoLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.infoBorder,
  },
  rainAlertText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: theme.colors.infoText,
  },
  weatherDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  weatherMetric: {
    alignItems: 'center',
    flex: 1,
  },
  metricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  metricValWet: {
    color: theme.colors.info,
  },
  metricLabel: {
    fontSize: 9.5,
    color: theme.colors.textMuted,
    marginTop: 1,
    textAlign: 'center',
  },
  historicalNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surface,
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 4,
    marginBottom: 4,
  },
  historicalNoteText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    flex: 1,
    lineHeight: 14,
  },
  trafficPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  trafficPillMod: {
    backgroundColor: theme.colors.warningLight,
  },
  trafficPillHeavy: {
    backgroundColor: '#FEE2E2',
  },
  trafficPillSevere: {
    backgroundColor: theme.colors.dangerLight,
  },
  trafficPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  patternName: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  trafficStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 4,
  },
  statCol: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  statValDelay: {
    color: theme.colors.danger,
  },
  statValTotal: {
    color: theme.colors.primary,
  },
  statLabel: {
    fontSize: 9,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  plusSign: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  equalsSign: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  sourceTag: {
    fontSize: 8.5,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    marginTop: 3,
  },
  formulaSummaryBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  formulaTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  formulaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  formulaItem: {
    fontSize: 10.5,
    color: theme.colors.textSecondary,
  },
  bold: {
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  formulaPlus: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
    fontWeight: '700',
  },
  formulaTotal: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primary,
    marginLeft: 2,
  },
});
