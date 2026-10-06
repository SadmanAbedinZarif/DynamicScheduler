import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScheduledDeparturePlan } from '../types';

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
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>
          Synthesizing phone GPS, live traffic, rain forecast, and Gemini AI reasoning...
        </Text>
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="compass-outline" size={36} color="#475569" />
        <Text style={styles.emptyText}>Select an upcoming event above to run Gemini context departure analysis.</Text>
      </View>
    );
  }

  const departureDate = new Date(plan.calculatedDepartureTime);
  const departureTimeString = departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const eventStartTimeString = new Date(plan.eventStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const getTrafficColor = (condition: string) => {
    switch (condition) {
      case 'LIGHT':
        return '#10B981';
      case 'MODERATE':
        return '#F59E0B';
      case 'HEAVY':
      case 'SEVERE':
        return '#EF4444';
      default:
        return '#6366F1';
    }
  };

  return (
    <View style={styles.container}>
      {/* Destination & Departure Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.subTitle}>DESTINATION ADVISORY</Text>
          <Text style={styles.destinationTitle}>{plan.eventTitle}</Text>
          <Text style={styles.destinationAddress} numberOfLines={1}>
            📍 {plan.destination}
          </Text>
        </View>
      </View>

      {/* Recommended Departure Highlight Banner */}
      <View style={styles.departureBanner}>
        <View style={styles.departureBannerLeft}>
          <Text style={styles.departureLabel}>RECOMMENDED DEPARTURE</Text>
          <Text style={styles.departureTime}>{departureTimeString}</Text>
          <Text style={styles.eventTimeNote}>To arrive safely before {eventStartTimeString}</Text>
        </View>

        <View style={styles.bufferBadge}>
          <MaterialCommunityIcons name="clock-fast" size={16} color="#FEF08A" />
          <Text style={styles.bufferBadgeText}>+{plan.analysis.departureBufferMinutes}m Buffer</Text>
        </View>
      </View>

      {/* Metrics Row: Weather & Live Traffic */}
      <View style={styles.metricsRow}>
        {/* Weather Card */}
        <View style={[styles.metricCard, plan.weather.hasRain && styles.rainBorder]}>
          <View style={styles.metricCardHeader}>
            <MaterialCommunityIcons
              name={plan.weather.hasRain ? 'weather-pouring' : 'weather-partly-cloudy'}
              size={20}
              color={plan.weather.hasRain ? '#38BDF8' : '#FBBF24'}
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
            <Text style={styles.metricSubText}>No precipitation</Text>
          )}
        </View>

        {/* Live Traffic Card */}
        <View style={styles.metricCard}>
          <View style={styles.metricCardHeader}>
            <Ionicons name="car-sport" size={20} color={getTrafficColor(plan.traffic.trafficCondition)} />
            <Text style={styles.metricCardTitle}>Live Traffic</Text>
          </View>
          <Text style={styles.metricMainValue}>{plan.traffic.durationInTrafficMinutes} min</Text>
          <Text style={styles.metricStatusText}>
            {plan.traffic.distanceKm} km • {plan.traffic.trafficCondition}
          </Text>

          {plan.traffic.trafficDelayMinutes > 0 ? (
            <View style={[styles.alertTag, { backgroundColor: '#7F1D1D40' }]}>
              <Text style={[styles.alertTagText, { color: '#FCA5A5' }]}>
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
          <MaterialCommunityIcons name="brain" size={18} color="#A78BFA" />
          <Text style={styles.contextHeaderTitle}>Gemini Context Awareness</Text>
        </View>

        <Text style={styles.explanationText}>{plan.analysis.contextAwareExplanation}</Text>

        {plan.analysis.reasons && plan.analysis.reasons.length > 0 && (
          <View style={styles.reasonsList}>
            {plan.analysis.reasons.map((reason, index) => (
              <View key={index} style={styles.reasonItem}>
                <Ionicons name="alert-circle-outline" size={14} color="#818CF8" />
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
            name={plan.isScheduled ? 'checkmark-circle' : 'notifications'}
            size={18}
            color="#FFFFFF"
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
          <Ionicons name="phone-portrait-outline" size={16} color="#CBD5E1" />
          <Text style={styles.testNotifBtnText}>Test Alert</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  loadingContainer: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 32,
    marginHorizontal: 16,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyContainer: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 28,
    marginHorizontal: 16,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderStyle: 'dashed',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
  header: {
    marginBottom: 12,
  },
  subTitle: {
    color: '#6366F1',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  destinationTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  destinationAddress: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  departureBanner: {
    backgroundColor: '#1E1B4B',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#4338CA',
    marginBottom: 14,
  },
  departureBannerLeft: {
    flex: 1,
  },
  departureLabel: {
    color: '#A5B4FC',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  departureTime: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  eventTimeNote: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 2,
  },
  bufferBadge: {
    backgroundColor: '#713F12',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bufferBadgeText: {
    color: '#FEF08A',
    fontSize: 11,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rainBorder: {
    borderColor: '#0284C7',
    backgroundColor: '#0C2B4B20',
  },
  metricCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  metricCardTitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  metricMainValue: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
  },
  metricStatusText: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 2,
  },
  metricSubText: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 4,
  },
  alertTag: {
    backgroundColor: '#0369A140',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  alertTagText: {
    color: '#7DD3FC',
    fontSize: 10,
    fontWeight: '600',
  },
  contextBox: {
    backgroundColor: '#18182E',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2E2856',
    marginBottom: 14,
  },
  contextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  contextHeaderTitle: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  explanationText: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  reasonsList: {
    marginTop: 10,
    gap: 6,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reasonItemText: {
    color: '#94A3B8',
    fontSize: 11,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  scheduleBtn: {
    flex: 2,
    backgroundColor: '#6366F1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  scheduledBtn: {
    backgroundColor: '#059669',
  },
  scheduleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  testNotifBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 4,
  },
  testNotifBtnText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
});
