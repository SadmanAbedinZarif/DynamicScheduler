import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Coordinates, ScheduledDeparturePlan, PlaceSuggestion, CommuteMode } from '../types';
import { fetchPlaceSuggestions } from '../services/places';
import { theme } from '../config/theme';
import { COMMUTE_MODES } from '../config/constants';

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
  onGoRightNow?: () => void;
  commuteMode?: CommuteMode;
  onChangeCommuteMode?: (mode: CommuteMode) => void;
}

const QUICK_DESTINATIONS = [
  'North South University',
  'Dhanmondi 27',
  'Mirpur 10',
  'Uttara Sector 3',
  'Gulshan 2',
];

interface UpcomingDay {
  date: Date;
  dayIndex: number;
  dayName: string;
  dateNum: number;
  monthName: string;
}

const getUpcoming7Days = (): UpcomingDay[] => {
  const days: UpcomingDay[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);

  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push({
      date: d,
      dayIndex: i,
      dayName: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNum: d.getDate(),
      monthName: d.toLocaleDateString('en-US', { month: 'short' }),
    });
  }
  return days;
};

const isSameDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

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
  onGoRightNow,
  commuteMode = 'car',
  onChangeCommuteMode,
}) => {
  const now = new Date();
  const isArrivalToday = isSameDay(arrivalTime, now);

  const hours24 = arrivalTime.getHours();
  const isAM = hours24 < 12;
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = arrivalTime.getMinutes();

  const [hourText, setHourText] = useState(hours12.toString().padStart(2, '0'));
  const [minuteText, setMinuteText] = useState(minutes.toString().padStart(2, '0'));

  const upcoming7Days = getUpcoming7Days();

  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchTimerRef = useRef<any>(null);

  useEffect(() => {
    setHourText(hours12.toString().padStart(2, '0'));
    setMinuteText(minutes.toString().padStart(2, '0'));
  }, [hours12, minutes]);

  const handleDestinationChange = (text: string) => {
    onChangeDestination(text);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    if (text.trim().length >= 2) {
      setShowSuggestions(true);
      setLoadingSuggestions(true);
      searchTimerRef.current = setTimeout(async () => {
        const results = await fetchPlaceSuggestions(text, currentLocation);
        setSuggestions(results);
        setLoadingSuggestions(false);
      }, 180);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
      setLoadingSuggestions(false);
    }
  };

  const handleSelectSuggestion = (suggestion: PlaceSuggestion) => {
    onChangeDestination(suggestion.primaryText);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleQuickDest = (dest: string) => {
    onChangeDestination(dest);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleSelectDay = (day: UpcomingDay) => {
    const next = new Date(arrivalTime);
    next.setFullYear(day.date.getFullYear(), day.date.getMonth(), day.date.getDate());
    onChangeArrivalTime(next);
  };

  const handleGoRightNow = () => {
    const currentTime = new Date();
    const leadMins = plan?.breakdown?.totalLeadMinutes || 35;
    const targetArrival = new Date(currentTime.getTime() + leadMins * 60 * 1000);
    onChangeArrivalTime(targetArrival);
    if (onGoRightNow) {
      onGoRightNow();
    } else {
      setTimeout(() => {
        onCalculate();
      }, 50);
    }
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
    const next = new Date(arrivalTime);
    next.setHours(hour, minute, 0, 0);
    onChangeArrivalTime(next);
  };

  const handleAddMinutesFromNow = (mins: number) => {
    const target = new Date(Date.now() + mins * 60 * 1000);
    onChangeArrivalTime(target);
  };

  const formatDepartureDayLabel = (date: Date | null) => {
    if (!date) return '';
    if (isSameDay(date, now)) return 'Today';
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    if (isSameDay(date, tomorrow)) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const departureDate = plan ? new Date(plan.calculatedDepartureTime) : null;
  const isImmediate =
    departureDate && departureDate.getTime() <= now.getTime() + 2 * 60 * 1000;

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
          <View>
            <Text style={styles.title}>Trip Planner</Text>
            <Text style={styles.subTitle}>Plan for Right Now or Next 7 Days</Text>
          </View>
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

      {/* Destination Input with Autocomplete */}
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Destination</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="navigate-outline" size={15} color={theme.colors.textMuted} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            value={destination}
            onChangeText={handleDestinationChange}
            onFocus={() => {
              if (destination.trim().length >= 2 && suggestions.length > 0) {
                setShowSuggestions(true);
              }
            }}
            placeholder="Search destination (e.g. Debendra College, NSU)"
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="done"
          />
          {loadingSuggestions ? (
            <ActivityIndicator size="small" color={theme.colors.primary} style={styles.inputActionIcon} />
          ) : destination.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                onChangeDestination('');
                setSuggestions([]);
                setShowSuggestions(false);
              }}
              style={styles.inputActionIcon}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Google Maps Style Place Suggestions Dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <View style={styles.suggestionsContainer}>
            {suggestions.map((item, index) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.suggestionItem,
                  index === suggestions.length - 1 && styles.suggestionItemLast,
                ]}
                onPress={() => handleSelectSuggestion(item)}
                activeOpacity={0.7}
              >
                <View style={styles.suggestionIconWrapper}>
                  <Ionicons name="location-outline" size={18} color="#64748B" />
                </View>
                <View style={styles.suggestionTextWrapper}>
                  <Text style={styles.suggestionPrimary} numberOfLines={1}>
                    {item.primaryText}
                  </Text>
                  <Text style={styles.suggestionSecondary} numberOfLines={1}>
                    {item.secondaryText}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Quick Destination Chips */}
        {!showSuggestions && (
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
        )}
      </View>

      {/* 1. Travel Date Selection (Upcoming 7 Days + Right Now) */}
      <View style={styles.fieldGroup}>
        <View style={styles.fieldLabelRow}>
          <View style={styles.fieldTitleWithIcon}>
            <Ionicons name="calendar-outline" size={13} color={theme.colors.primary} />
            <Text style={styles.fieldLabel}>Travel Date (Next 7 Days)</Text>
          </View>

          <TouchableOpacity
            style={styles.rightNowBtn}
            onPress={handleGoRightNow}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="lightning-bolt" size={13} color="#D97706" />
            <Text style={styles.rightNowBtnText}>Go Right Now</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysScrollContent}
        >
          {upcoming7Days.map((day) => {
            const isSelected = isSameDay(arrivalTime, day.date);
            return (
              <TouchableOpacity
                key={day.dayIndex}
                style={[styles.dayCard, isSelected && styles.dayCardActive]}
                onPress={() => handleSelectDay(day)}
                activeOpacity={0.7}
              >
                <Text style={[styles.dayCardName, isSelected && styles.dayCardTextActive]}>
                  {day.dayName}
                </Text>
                <Text style={[styles.dayCardNum, isSelected && styles.dayCardTextActive]}>
                  {day.dateNum}
                </Text>
                <Text style={[styles.dayCardMonth, isSelected && styles.dayCardSubActive]}>
                  {day.monthName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 2. Arrival Time Input */}
      <View style={styles.fieldGroup}>
        <View style={styles.fieldLabelRow}>
          <View style={styles.fieldTitleWithIcon}>
            <Ionicons name="time-outline" size={13} color={theme.colors.primary} />
            <Text style={styles.fieldLabel}>Arrival Time</Text>
          </View>
          <View style={styles.dayIndicatorBadge}>
            <Text style={styles.dayIndicator}>{formatDepartureDayLabel(arrivalTime)}</Text>
          </View>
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

        {/* Context-aware Quick Time Chips */}
        <View style={styles.chipRow}>
          {isArrivalToday ? (
            <>
              <TouchableOpacity
                onPress={handleGoRightNow}
                style={[styles.chip, styles.chipRightNow]}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="lightning-bolt" size={12} color="#D97706" />
                <Text style={styles.chipTextRightNow}>Now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleAddMinutesFromNow(30)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>+30 min</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleAddMinutesFromNow(60)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>+1 hour</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(19, 0)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>07:00 PM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(20, 30)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>08:30 PM</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                onPress={() => handleQuickTime(8, 0)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>08:00 AM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(9, 30)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>09:30 AM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(11, 0)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>11:00 AM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(14, 0)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>02:00 PM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleQuickTime(17, 0)}
                style={styles.chip}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>05:00 PM</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Commute Mode Selector */}
      <View style={styles.commuteModeContainer}>
        <Text style={styles.fieldLabel}>Commute Mode</Text>
        <View style={styles.commuteModeRow}>
          {COMMUTE_MODES.map((mode) => {
            const isSelected = (commuteMode || plan?.commuteMode || 'car') === mode.id;
            return (
              <TouchableOpacity
                key={mode.id}
                style={[styles.modePill, isSelected && styles.modePillActive]}
                onPress={() => onChangeCommuteMode && onChangeCommuteMode(mode.id)}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={(isSelected ? mode.activeIcon : mode.icon) as any}
                  size={14}
                  color={isSelected ? theme.colors.textInverse : theme.colors.textSecondary}
                />
                <Text style={[styles.modePillText, isSelected && styles.modePillTextActive]}>
                  {mode.shortLabel}
                </Text>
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
            <Text style={styles.calculateBtnText}>Calculating Commute...</Text>
          </View>
        ) : (
          <View style={styles.btnContent}>
            <Ionicons name="calculator-outline" size={15} color={theme.colors.textInverse} />
            <Text style={styles.calculateBtnText}>Calculate Departure Time</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Result Display: Simple, Human, Clear */}
      {departureTimeString && plan && (
        <View style={styles.resultContainer}>
          <View style={styles.resultBanner}>
            <View style={styles.resultBadgeRow}>
              <Text style={[styles.resultHeading, isImmediate && styles.resultHeadingImmediate]}>
                {isImmediate ? 'RECOMMENDED ACTION' : 'DEPARTURE TIME'}
              </Text>
              <View style={[styles.dayBadge, isImmediate && styles.immediateBadge]}>
                <Text style={[styles.dayBadgeText, isImmediate && styles.immediateBadgeText]}>
                  {isImmediate ? 'IMMEDIATE' : formatDepartureDayLabel(departureDate)}
                </Text>
              </View>
            </View>

            <Text style={[styles.departureTimeLarge, isImmediate && styles.departureTimeImmediate]}>
              {isImmediate ? '⚡ Leave Now' : departureTimeString}
            </Text>

            <Text style={styles.arrivalNote}>
              Arrive by {targetArrivalString} ({formatDepartureDayLabel(arrivalTime)})
            </Text>

            {plan.breakdown && (() => {
              const activeMode = plan.commuteMode || plan.breakdown.commuteMode || commuteMode || 'car';
              const modeEmoji = activeMode === 'motorcycle' ? '🏍️' : activeMode === 'transit' ? '🚌' : activeMode === 'walking' ? '🚶' : '🚗';
              const modeVerb = activeMode === 'motorcycle' ? 'bike' : activeMode === 'transit' ? 'transit' : activeMode === 'walking' ? 'walk' : 'drive';
              return (
                <View style={styles.formulaBox}>
                  <Ionicons name="time-outline" size={12} color={theme.colors.primary} />
                  <Text style={styles.formulaText}>
                    {plan.breakdown.userPrepMinutes ? `🏠 ${plan.breakdown.userPrepMinutes}m prep + ` : ''}{modeEmoji} {plan.traffic.durationInTrafficMinutes}m {modeVerb}{plan.breakdown.rainBufferMinutes > 0 ? ` + 🌧️ ${plan.breakdown.rainBufferMinutes}m rain` : ''}{plan.breakdown.cushionBufferMinutes > 0 ? ` + ${plan.breakdown.cushionBufferMinutes}m buffer` : ''} ({plan.breakdown.totalLeadMinutes}m lead)
                  </Text>
                </View>
              );
            })()}
          </View>

          {/* 3 Simple Metric Badges */}
          <View style={styles.metricsGrid}>
            <View style={styles.metricItem}>
              <Ionicons
                name={
                  (plan.commuteMode || commuteMode) === 'motorcycle'
                    ? 'bicycle'
                    : (plan.commuteMode || commuteMode) === 'transit'
                    ? 'bus'
                    : (plan.commuteMode || commuteMode) === 'walking'
                    ? 'walk'
                    : 'car-sport'
                }
                size={13}
                color={theme.colors.primary}
              />
              <Text style={styles.metricTitle}>
                {(plan.commuteMode || commuteMode) === 'motorcycle'
                  ? 'Bike Time'
                  : (plan.commuteMode || commuteMode) === 'transit'
                  ? 'Transit Time'
                  : (plan.commuteMode || commuteMode) === 'walking'
                  ? 'Walk Time'
                  : 'Drive Time'}
              </Text>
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
  fieldTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rightNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 2,
  },
  rightNowBtnText: {
    color: '#B45309',
    fontSize: 9.5,
    fontWeight: '700',
  },
  daysScrollContent: {
    gap: 6,
    paddingVertical: 4,
  },
  dayCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 54,
  },
  dayCardActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
    ...theme.shadows.card,
  },
  dayCardName: {
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 2,
  },
  dayCardNum: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  dayCardMonth: {
    fontSize: 8.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  dayCardTextActive: {
    color: '#FFFFFF',
  },
  dayCardSubActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dayIndicatorBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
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
  inputActionIcon: {
    padding: 3,
  },
  suggestionsContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 5,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 10,
  },
  suggestionItemLast: {
    borderBottomWidth: 0,
  },
  suggestionIconWrapper: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTextWrapper: {
    flex: 1,
  },
  suggestionPrimary: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  suggestionSecondary: {
    fontSize: 10.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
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
  chipRightNow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    gap: 3,
  },
  chipTextRightNow: {
    color: '#B45309',
    fontSize: 10,
    fontWeight: '700',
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
    backgroundColor: '#1E1B4B',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#312E81',
    shadowColor: '#1E1B4B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  resultHeading: {
    color: '#A5B4FC',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  resultHeadingImmediate: {
    color: '#F87171',
  },
  resultBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dayBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  immediateBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  dayBadgeText: {
    color: '#34D399',
    fontSize: 9.5,
    fontWeight: '800',
  },
  immediateBadgeText: {
    color: '#F87171',
    fontWeight: '800',
  },
  departureTimeLarge: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: -0.5,
  },
  departureTimeImmediate: {
    color: '#F87171',
  },
  arrivalNote: {
    color: '#C7D2FE',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  formulaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.35)',
  },
  formulaText: {
    color: '#E0E7FF',
    fontSize: 10.5,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  metricItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  rainMetric: {
    backgroundColor: theme.colors.infoLight,
    borderColor: theme.colors.infoBorder,
  },
  metricTitle: {
    color: '#64748B',
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricValue: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 2,
  },
  commuteModeContainer: {
    marginBottom: 12,
  },
  commuteModeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  modePillActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  modePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  modePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
