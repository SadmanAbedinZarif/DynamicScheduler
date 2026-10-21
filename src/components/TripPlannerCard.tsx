import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Coordinates, ScheduledDeparturePlan } from '../types';
import { theme } from '../config/theme';

interface TripPlannerCardProps {
  currentLocation: Coordinates | null;
  loadingLocation: boolean;
  onRefreshLocation: () => void;
  destination: string;
  onChangeDestination: (dest: string) => void;
  arrivalTime: Date;
  onChangeArrivalTime: (time: Date) => void;
  onCalculate: () => void;
  calculating: boolean;
  plan: ScheduledDeparturePlan | null;
}

const QUICK_DESTINATIONS = [
  'North South University',
  'Dhanmondi 27',
  'Mirpur 10',
  'Uttara Sector 3',
  'Gulshan 2',
];

const QUICK_TIMES = [
  { label: '08:00 AM', hour: 8, minute: 0 },
  { label: '09:30 AM', hour: 9, minute: 30 },
  { label: '11:00 AM', hour: 11, minute: 0 },
  { label: '02:00 PM', hour: 14, minute: 0 },
  { label: '05:00 PM', hour: 17, minute: 0 },
];

export const TripPlannerCard: React.FC<TripPlannerCardProps> = ({
  currentLocation,
  loadingLocation,
  onRefreshLocation,
  destination,
  onChangeDestination,
  arrivalTime,
  onChangeArrivalTime,
  onCalculate,
  calculating,
  plan,
}) => {
  const hours24 = arrivalTime.getHours();
  const isAM = hours24 < 12;
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = arrivalTime.getMinutes();

  const [hourText, setHourText] = useState(hours12.toString().padStart(2, '0'));
  const [minuteText, setMinuteText] = useState(minutes.toString().padStart(2, '0'));

  useEffect(() => {
    setHourText(hours12.toString().padStart(2, '0'));
    setMinuteText(minutes.toString().padStart(2, '0'));
  }, [hours12, minutes]);

  const handleQuickDest = (dest: string) => {
    onChangeDestination(dest);
  };

  const handleHourTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setHourText(digits);
    if (digits.length > 0) {
      const val = parseInt(digits, 10);
      if (val >= 1 && val <= 12) {
        const nextH24 = isAM
          ? val === 12
            ? 0
            : val
          : val === 12
          ? 12
          : val + 12;
        const next = new Date(arrivalTime);
        next.setHours(nextH24, minutes, 0, 0);
        onChangeArrivalTime(next);
      }
    }
  };

  const handleHourBlur = () => {
    const val = parseInt(hourText, 10);
    if (isNaN(val) || val < 1 || val > 12) {
      setHourText(hours12.toString().padStart(2, '0'));
    } else {
      setHourText(val.toString().padStart(2, '0'));
    }
  };

  const handleMinuteTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setMinuteText(digits);
    if (digits.length > 0) {
      const val = parseInt(digits, 10);
      if (val >= 0 && val <= 59) {
        const next = new Date(arrivalTime);
        next.setMinutes(val, 0, 0);
        onChangeArrivalTime(next);
      }
    }
  };

  const handleMinuteBlur = () => {
    const val = parseInt(minuteText, 10);
    if (isNaN(val) || val < 0 || val > 59) {
      setMinuteText(minutes.toString().padStart(2, '0'));
    } else {
      setMinuteText(val.toString().padStart(2, '0'));
    }
  };

  const handleStepHour = (delta: number) => {
    let nextH12 = hours12 + delta;
    if (nextH12 > 12) nextH12 = 1;
    if (nextH12 < 1) nextH12 = 12;

    const nextH24 = isAM
      ? nextH12 === 12
        ? 0
        : nextH12
      : nextH12 === 12
      ? 12
      : nextH12 + 12;

    const next = new Date(arrivalTime);
    next.setHours(nextH24, minutes, 0, 0);
    onChangeArrivalTime(next);
  };

  const handleStepMinute = (delta: number) => {
    let nextMin = (minutes + delta + 60) % 60;
    const next = new Date(arrivalTime);
    next.setMinutes(nextMin, 0, 0);
    onChangeArrivalTime(next);
  };

  const handleSetMeridiem = (toAM: boolean) => {
    if (toAM === isAM) return;
    const nextH24 = toAM ? hours24 - 12 : hours24 + 12;
    const next = new Date(arrivalTime);
    next.setHours(nextH24, minutes, 0, 0);
    onChangeArrivalTime(next);
  };

  const handleQuickTime = (hour: number, minute: number) => {
    const next = new Date();
    next.setHours(hour, minute, 0, 0);
    if (next.getTime() <= Date.now()) {
      next.setDate(next.getDate() + 1);
    }
    onChangeArrivalTime(next);
  };

  const now = new Date();
  const isArrivalToday =
    arrivalTime.getDate() === now.getDate() &&
    arrivalTime.getMonth() === now.getMonth() &&
    arrivalTime.getFullYear() === now.getFullYear();
  const arrivalDayLabel = isArrivalToday ? 'Today' : 'Tomorrow';

  const departureDate = plan ? new Date(plan.calculatedDepartureTime) : null;
  const isDepartureToday =
    departureDate &&
    departureDate.getDate() === now.getDate() &&
    departureDate.getMonth() === now.getMonth() &&
    departureDate.getFullYear() === now.getFullYear();
  const departureDayLabel = isDepartureToday ? 'Today' : 'Tomorrow';

  const departureTimeString =
    departureDate && !isNaN(departureDate.getTime())
      ? departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
      : null;

  const targetArrivalString = arrivalTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <View style={styles.card}>
      {/* Title */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="navigation-variant" size={16} color={theme.colors.primary} />
          </View>
          <Text style={styles.title}>Trip Planner</Text>
        </View>
      </View>

      {/* Origin Row (Current Location) */}
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Origin</Text>
        <View style={styles.locationRow}>
          <Ionicons name="location-sharp" size={15} color={theme.colors.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {currentLocation?.address || 'Locating GPS...'}
          </Text>
          <TouchableOpacity
            onPress={onRefreshLocation}
            disabled={loadingLocation}
            style={styles.refreshLocBtn}
            activeOpacity={0.7}
          >
            {loadingLocation ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <Ionicons name="refresh" size={14} color={theme.colors.primary} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Destination Input */}
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Destination</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="navigate-outline" size={15} color={theme.colors.textMuted} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            value={destination}
            onChangeText={onChangeDestination}
            placeholder="Enter destination"
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="done"
          />
        </View>

        {/* Quick Destination Chips */}
        <View style={styles.chipRow}>
          {QUICK_DESTINATIONS.map((dest) => (
            <TouchableOpacity
              key={dest}
              onPress={() => handleQuickDest(dest)}
              style={[styles.chip, destination === dest && styles.chipActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, destination === dest && styles.chipTextActive]}>
                {dest}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Arrival Time Input */}
      <View style={styles.fieldGroup}>
        <View style={styles.fieldLabelRow}>
          <Text style={styles.fieldLabel}>Arrival Time</Text>
          <Text style={styles.dayIndicator}>{arrivalDayLabel}</Text>
        </View>
        {/* Quick Time Box with AM / PM options */}
        <View style={styles.timeBoxContainer}>
          {/* Hour Unit (Arrows + Manual Typing) */}
          <View style={styles.timeUnitWrapper}>
            <TouchableOpacity
              onPress={() => handleStepHour(-1)}
              style={styles.timeStepBtn}
              activeOpacity={0.6}
            >
              <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <TextInput
              style={styles.timeInputBox}
              value={hourText}
              onChangeText={handleHourTextChange}
              onBlur={handleHourBlur}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
            />
            <TouchableOpacity
              onPress={() => handleStepHour(1)}
              style={styles.timeStepBtn}
              activeOpacity={0.6}
            >
              <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.timeSeparator}>:</Text>

          {/* Minute Unit (Arrows by 1 minute + Manual Typing) */}
          <View style={styles.timeUnitWrapper}>
            <TouchableOpacity
              onPress={() => handleStepMinute(-1)}
              style={styles.timeStepBtn}
              activeOpacity={0.6}
            >
              <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <TextInput
              style={styles.timeInputBox}
              value={minuteText}
              onChangeText={handleMinuteTextChange}
              onBlur={handleMinuteBlur}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
            />
            <TouchableOpacity
              onPress={() => handleStepMinute(1)}
              style={styles.timeStepBtn}
              activeOpacity={0.6}
            >
              <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* AM / PM Segmented Control */}
          <View style={styles.ampmToggleWrapper}>
            <TouchableOpacity
              style={[styles.ampmToggleBtn, isAM && styles.ampmToggleBtnActive]}
              onPress={() => handleSetMeridiem(true)}
              activeOpacity={0.7}
            >
              <Text style={[styles.ampmToggleText, isAM && styles.ampmToggleTextActive]}>AM</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ampmToggleBtn, !isAM && styles.ampmToggleBtnActive]}
              onPress={() => handleSetMeridiem(false)}
              activeOpacity={0.7}
            >
              <Text style={[styles.ampmToggleText, !isAM && styles.ampmToggleTextActive]}>PM</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Time Chips */}
        <View style={styles.chipRow}>
          {QUICK_TIMES.map((qt) => {
            const isMatch =
              arrivalTime.getHours() === qt.hour && arrivalTime.getMinutes() === qt.minute;
            return (
              <TouchableOpacity
                key={qt.label}
                onPress={() => handleQuickTime(qt.hour, qt.minute)}
                style={[styles.chip, isMatch && styles.chipActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, isMatch && styles.chipTextActive]}>{qt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Calculate Button */}
      <TouchableOpacity
        style={[styles.calculateBtn, calculating && styles.calculateBtnDisabled]}
        onPress={onCalculate}
        disabled={calculating || !destination.trim()}
        activeOpacity={0.85}
      >
        {calculating ? (
          <View style={styles.btnContent}>
            <ActivityIndicator size="small" color={theme.colors.textInverse} />
            <Text style={styles.calculateBtnText}>Calculating...</Text>
          </View>
        ) : (
          <View style={styles.btnContent}>
            <Ionicons name="calculator-outline" size={15} color={theme.colors.textInverse} />
            <Text style={styles.calculateBtnText}>Calculate Departure</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Result Display: Simple, Human, Clear */}
      {departureTimeString && plan && (
        <View style={styles.resultContainer}>
          <View style={styles.resultBanner}>
            <View style={styles.resultBadgeRow}>
              <Text style={styles.resultHeading}>DEPARTURE TIME</Text>
              <View style={styles.dayBadge}>
                <Text style={styles.dayBadgeText}>{departureDayLabel}</Text>
              </View>
            </View>
            <Text style={styles.departureTimeLarge}>{departureTimeString}</Text>

            {plan.breakdown && (
              <View style={styles.formulaBox}>
                <Ionicons name="time-outline" size={12} color={theme.colors.primary} />
                <Text style={styles.formulaText}>
                  {plan.traffic.durationInTrafficMinutes}m drive + {plan.breakdown.rainBufferMinutes + plan.breakdown.cushionBufferMinutes}m buffer ({plan.breakdown.totalLeadMinutes}m lead)
                </Text>
              </View>
            )}
          </View>

          {/* 3 Simple Metric Badges */}
          <View style={styles.metricsGrid}>
            <View style={styles.metricItem}>
              <Ionicons name="car-outline" size={13} color={theme.colors.primary} />
              <Text style={styles.metricTitle}>Drive Time</Text>
              <Text style={styles.metricValue}>
                {plan.traffic.durationInTrafficMinutes}m ({plan.traffic.distanceKm} km)
              </Text>
            </View>

            <View style={[styles.metricItem, plan.weather.hasRain && styles.rainMetric]}>
              <Ionicons
                name={plan.weather.hasRain ? 'rainy-outline' : 'sunny-outline'}
                size={13}
                color={plan.weather.hasRain ? theme.colors.info : theme.colors.warning}
              />
              <Text style={styles.metricTitle}>Weather</Text>
              <Text style={styles.metricValue}>
                {plan.weather.temperatureC}°C • {plan.weather.condition}
              </Text>
            </View>

            <View style={styles.metricItem}>
              <Ionicons
                name="speedometer-outline"
                size={13}
                color={plan.traffic.trafficDelayMinutes > 5 ? theme.colors.danger : theme.colors.success}
              />
              <Text style={styles.metricTitle}>Traffic</Text>
              <Text style={styles.metricValue}>
                {plan.traffic.trafficDelayMinutes > 0
                  ? `+${plan.traffic.trafficDelayMinutes}m delay`
                  : 'Normal'}
              </Text>
            </View>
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
    marginTop: 12,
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  subTitle: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 1,
  },
  fieldGroup: {
    marginBottom: 10,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dayIndicator: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 6,
  },
  locationText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    fontWeight: '500',
  },
  refreshLocBtn: {
    padding: 3,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
  },
  inputIcon: {
    marginRight: 6,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    color: theme.colors.textPrimary,
    fontSize: 12.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  chip: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '500',
  },
  chipTextActive: {
    color: theme.colors.primaryText,
    fontWeight: '700',
  },
  timeBoxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timeUnitWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeStepBtn: {
    width: 22,
    height: 22,
    borderRadius: 5,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeInputBox: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    minWidth: 32,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  timeSeparator: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.textMuted,
  },
  ampmToggleWrapper: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 6,
    padding: 2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginLeft: 'auto',
  },
  ampmToggleBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 4,
  },
  ampmToggleBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  ampmToggleText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  ampmToggleTextActive: {
    color: '#FFFFFF',
  },
  calculateBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  calculateBtnDisabled: {
    opacity: 0.65,
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calculateBtnText: {
    color: theme.colors.textInverse,
    fontSize: 13,
    fontWeight: '700',
  },
  resultContainer: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
  },
  resultBanner: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  resultHeading: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  resultBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
  },
  dayBadgeText: {
    color: theme.colors.primaryDark,
    fontSize: 9,
    fontWeight: '700',
  },
  departureTimeLarge: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: -0.5,
  },
  arrivalNote: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  formulaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginTop: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  formulaText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    flex: 1,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  metricItem: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rainMetric: {
    backgroundColor: theme.colors.infoLight,
    borderColor: theme.colors.infoBorder,
  },
  metricTitle: {
    color: theme.colors.textMuted,
    fontSize: 9,
    fontWeight: '600',
    marginTop: 3,
  },
  metricValue: {
    color: theme.colors.textPrimary,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
});
