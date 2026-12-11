import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Modal,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { DepartureAlarm, RingtoneOption } from '../types';
import { AVAILABLE_RINGTONES, playRingtonePreview, stopAlarmSound } from '../services/alarmAudio';
import { theme } from '../config/theme';

interface DepartureAlarmCardProps {
  alarm: DepartureAlarm | null;
  selectedRingtoneId: string;
  onToggleAlarm: (enabled: boolean) => void;
  onSelectRingtone: (ringtone: RingtoneOption) => void;
  onChangeOffset: (offsetMinutes: number) => void;
  onCancelAlarm: () => void;
  onTestRing: () => void;
  onTweakAlarmTime: (newIsoTime: string, isManual?: boolean) => void;
  onQuickAddAlarm: (
    date: Date,
    customTitle?: string,
    repeatOptions?: { isRepeat: boolean; weekdays: number[] }
  ) => void;
}

export const DepartureAlarmCard: React.FC<DepartureAlarmCardProps> = ({
  alarm,
  selectedRingtoneId,
  onToggleAlarm,
  onSelectRingtone,
  onChangeOffset,
  onCancelAlarm,
  onTestRing,
  onTweakAlarmTime,
  onQuickAddAlarm,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);

  // Manual Time state when creating alarm from scratch
  const [manualHour12, setManualHour12] = useState(7);
  const [manualMinute, setManualMinute] = useState(30);
  const [manualIsAM, setManualIsAM] = useState(true);
  const [manualIsRepeat, setManualIsRepeat] = useState(false);
  const [manualWeekdays, setManualWeekdays] = useState<number[]>(() => {
    const today = new Date().getDay();
    return [today];
  });

  const toggleManualWeekday = (dayIndex: number) => {
    setManualWeekdays((prev) => {
      if (prev.includes(dayIndex)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== dayIndex);
      } else {
        return [...prev, dayIndex].sort((a, b) => a - b);
      }
    });
  };

  const activeRingtone =
    AVAILABLE_RINGTONES.find((r) => r.id === (alarm?.ringtoneId || selectedRingtoneId)) ||
    AVAILABLE_RINGTONES[0];

  const getCountdownText = () => {
    if (!alarm || !alarm.isEnabled) return 'Disabled';
    const target = new Date(alarm.alarmTriggerTime).getTime();
    const now = Date.now();
    const diffMins = Math.round((target - now) / (1000 * 60));

    if (diffMins < 0) return 'Passed';
    if (diffMins === 0) return 'Due now';
    if (diffMins < 60) return `Rings in ${diffMins} min`;
    if (diffMins >= 1440) {
      const days = Math.floor(diffMins / 1440);
      const remHours = Math.floor((diffMins % 1440) / 60);
      return `Rings in ${days}d ${remHours}h`;
    }
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `Rings in ${hours}h ${mins}m`;
  };

  const handlePreviewTone = (ringtoneId: string) => {
    if (playingPreviewId === ringtoneId) {
      stopAlarmSound();
      setPlayingPreviewId(null);
    } else {
      setPlayingPreviewId(ringtoneId);
      playRingtonePreview(ringtoneId);
      setTimeout(() => {
        setPlayingPreviewId((current) => (current === ringtoneId ? null : current));
      }, 2600);
    }
  };

  const handleCloseModal = () => {
    stopAlarmSound();
    setPlayingPreviewId(null);
    setModalVisible(false);
  };

  // Tweaking Active Alarm Time (1-minute accuracy)
  const activeAlarmDate = alarm ? new Date(alarm.alarmTriggerTime) : new Date();
  const activeHours24 = activeAlarmDate.getHours();
  const activeIsAM = activeHours24 < 12;
  const activeHours12 = activeHours24 % 12 === 0 ? 12 : activeHours24 % 12;
  const activeMinutes = activeAlarmDate.getMinutes();

  const now = new Date();
  const isAlarmToday =
    activeAlarmDate.getDate() === now.getDate() &&
    activeAlarmDate.getMonth() === now.getMonth() &&
    activeAlarmDate.getFullYear() === now.getFullYear();
  const alarmDayLabel = isAlarmToday
    ? 'Today'
    : activeAlarmDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const [activeHourText, setActiveHourText] = useState(activeHours12.toString().padStart(2, '0'));
  const [activeMinuteText, setActiveMinuteText] = useState(activeMinutes.toString().padStart(2, '0'));

  const [manualHourText, setManualHourText] = useState(manualHour12.toString().padStart(2, '0'));
  const [manualMinuteText, setManualMinuteText] = useState(manualMinute.toString().padStart(2, '0'));

  useEffect(() => {
    setActiveHourText(activeHours12.toString().padStart(2, '0'));
    setActiveMinuteText(activeMinutes.toString().padStart(2, '0'));
  }, [activeHours12, activeMinutes]);

  useEffect(() => {
    setManualHourText(manualHour12.toString().padStart(2, '0'));
    setManualMinuteText(manualMinute.toString().padStart(2, '0'));
  }, [manualHour12, manualMinute]);

  const handleActiveHourTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setActiveHourText(digits);
    if (digits.length > 0 && alarm) {
      const val = parseInt(digits, 10);
      if (val >= 1 && val <= 12) {
        const nextH24 = activeIsAM ? (val === 12 ? 0 : val) : (val === 12 ? 12 : val + 12);
        const next = new Date(alarm.alarmTriggerTime);
        next.setHours(nextH24, activeMinutes, 0, 0);
        onTweakAlarmTime(next.toISOString(), true);
      }
    }
  };

  const handleActiveHourBlur = () => {
    const val = parseInt(activeHourText, 10);
    if (isNaN(val) || val < 1 || val > 12) {
      setActiveHourText(activeHours12.toString().padStart(2, '0'));
    } else {
      setActiveHourText(val.toString().padStart(2, '0'));
    }
  };

  const handleActiveMinuteTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setActiveMinuteText(digits);
    if (digits.length > 0 && alarm) {
      const val = parseInt(digits, 10);
      if (val >= 0 && val <= 59) {
        const next = new Date(alarm.alarmTriggerTime);
        next.setMinutes(val, 0, 0);
        onTweakAlarmTime(next.toISOString(), true);
      }
    }
  };

  const handleActiveMinuteBlur = () => {
    const val = parseInt(activeMinuteText, 10);
    if (isNaN(val) || val < 0 || val > 59) {
      setActiveMinuteText(activeMinutes.toString().padStart(2, '0'));
    } else {
      setActiveMinuteText(val.toString().padStart(2, '0'));
    }
  };

  const handleManualHourTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setManualHourText(digits);
    if (digits.length > 0) {
      const val = parseInt(digits, 10);
      if (val >= 1 && val <= 12) {
        setManualHour12(val);
      }
    }
  };

  const handleManualHourBlur = () => {
    const val = parseInt(manualHourText, 10);
    if (isNaN(val) || val < 1 || val > 12) {
      setManualHourText(manualHour12.toString().padStart(2, '0'));
    } else {
      setManualHourText(val.toString().padStart(2, '0'));
    }
  };

  const handleManualMinuteTextChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    setManualMinuteText(digits);
    if (digits.length > 0) {
      const val = parseInt(digits, 10);
      if (val >= 0 && val <= 59) {
        setManualMinute(val);
      }
    }
  };

  const handleManualMinuteBlur = () => {
    const val = parseInt(manualMinuteText, 10);
    if (isNaN(val) || val < 0 || val > 59) {
      setManualMinuteText(manualMinute.toString().padStart(2, '0'));
    } else {
      setManualMinuteText(val.toString().padStart(2, '0'));
    }
  };

  const handleTweakHour = (delta: number) => {
    if (!alarm) return;
    let nextH12 = activeHours12 + delta;
    if (nextH12 > 12) nextH12 = 1;
    if (nextH12 < 1) nextH12 = 12;

    const nextH24 = activeIsAM
      ? nextH12 === 12
        ? 0
        : nextH12
      : nextH12 === 12
      ? 12
      : nextH12 + 12;

    const next = new Date(alarm.alarmTriggerTime);
    next.setHours(nextH24, activeMinutes, 0, 0);
    onTweakAlarmTime(next.toISOString(), true);
  };

  const handleTweakMinute = (delta: number) => {
    if (!alarm) return;
    const nextMin = (activeMinutes + delta + 60) % 60;
    const next = new Date(alarm.alarmTriggerTime);
    next.setMinutes(nextMin, 0, 0);
    onTweakAlarmTime(next.toISOString(), true);
  };

  const handleTweakMeridiem = (toAM: boolean) => {
    if (!alarm || toAM === activeIsAM) return;
    const nextH24 = toAM ? activeHours24 - 12 : activeHours24 + 12;
    const next = new Date(alarm.alarmTriggerTime);
    next.setHours(nextH24, activeMinutes, 0, 0);
    onTweakAlarmTime(next.toISOString(), true);
  };

  // Manual creation stepper handlers
  const stepManualHour = (delta: number) => {
    let next = manualHour12 + delta;
    if (next > 12) next = 1;
    if (next < 1) next = 12;
    setManualHour12(next);
  };

  const stepManualMinute = (delta: number) => {
    let next = (manualMinute + delta + 60) % 60;
    setManualMinute(next);
  };

  const handleCreateManualAlarm = () => {
    const now = new Date();
    const h24 = manualIsAM
      ? manualHour12 === 12
        ? 0
        : manualHour12
      : manualHour12 === 12
      ? 12
      : manualHour12 + 12;

    const target = new Date();
    target.setHours(h24, manualMinute, 0, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    onQuickAddAlarm(target, undefined, {
      isRepeat: manualIsRepeat,
      weekdays: manualWeekdays.length > 0 ? manualWeekdays : [target.getDay()],
    });
  };

  return (
    <View style={styles.card}>
      {/* Card Header */}
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconBadge, alarm?.isEnabled && styles.iconBadgeActive]}>
            <MaterialCommunityIcons
              name="alarm"
              size={18}
              color={alarm?.isEnabled ? '#FFFFFF' : theme.colors.primary}
            />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.cardTitle}>Departure Alarm</Text>
              {alarm && (
                <View style={[styles.modeBadge, alarm.isManual ? styles.modeBadgeManual : styles.modeBadgeAuto]}>
                  <Text style={[styles.modeBadgeText, alarm.isManual ? styles.modeBadgeTextManual : styles.modeBadgeTextAuto]}>
                    {alarm.isManual ? 'MANUAL' : 'AUTO-SET'}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.cardSubtitle}>
              {alarm
                ? alarm.isEnabled
                  ? getCountdownText()
                  : 'Alarm Paused'
                : 'Auto-sets with departure or set manually'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {alarm && (
            <Switch
              value={alarm.isEnabled}
              onValueChange={onToggleAlarm}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              thumbColor="#FFFFFF"
            />
          )}
        </View>
      </View>

      {/* Active Alarm Body */}
      {alarm ? (
        <View style={styles.alarmBody}>
          {/* Destination Badge & Alarm Date */}
          <View style={styles.destinationRow}>
            <View style={styles.destinationBadge}>
              <Ionicons name="location-sharp" size={13} color={theme.colors.primary} />
              <Text style={styles.destinationBadgeText} numberOfLines={1}>
                {alarm.destination || alarm.title}
              </Text>
            </View>
            <View style={styles.alarmDayBadge}>
              <Ionicons name="calendar-outline" size={11} color={theme.colors.primary} />
              <Text style={styles.alarmDayBadgeText}>{alarmDayLabel}</Text>
            </View>
          </View>

          {/* Commute vs Target Arrival Clarity Header */}
          {alarm.eventStartTime && alarm.eventStartTime !== alarm.departureTime && (
            <View style={styles.commuteBanner}>
              <View style={styles.commuteBannerCol}>
                <Text style={styles.commuteBannerLabel}>🎯 TARGET ARRIVAL</Text>
                <Text style={styles.commuteBannerValue}>
                  {new Date(alarm.eventStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <View style={styles.commuteBannerDivider}>
                <Ionicons name="arrow-forward" size={13} color={theme.colors.primary} />
              </View>
              <View style={styles.commuteBannerCol}>
                <Text style={styles.commuteBannerLabel}>🚗 DEPARTURE ALARM</Text>
                <Text style={styles.commuteBannerValueHighlight}>
                  {new Date(alarm.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            </View>
          )}

          {/* Quick Toggle between Departure Time and Target Arrival Time */}
          {alarm.eventStartTime && alarm.eventStartTime !== alarm.departureTime && (
            <View style={styles.timeModePills}>
              <TouchableOpacity
                style={[
                  styles.timeModePill,
                  alarm.alarmTriggerTime === alarm.departureTime && styles.timeModePillActive,
                ]}
                onPress={() => onTweakAlarmTime(alarm.departureTime, false)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="car-outline"
                  size={12}
                  color={alarm.alarmTriggerTime === alarm.departureTime ? theme.colors.primary : theme.colors.textMuted}
                />
                <Text
                  style={[
                    styles.timeModePillText,
                    alarm.alarmTriggerTime === alarm.departureTime && styles.timeModePillTextActive,
                  ]}
                >
                  Departure ({new Date(alarm.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.timeModePill,
                  alarm.alarmTriggerTime === alarm.eventStartTime && styles.timeModePillActive,
                ]}
                onPress={() => onTweakAlarmTime(alarm.eventStartTime, true)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="alarm-outline"
                  size={12}
                  color={alarm.alarmTriggerTime === alarm.eventStartTime ? theme.colors.primary : theme.colors.textMuted}
                />
                <Text
                  style={[
                    styles.timeModePillText,
                    alarm.alarmTriggerTime === alarm.eventStartTime && styles.timeModePillTextActive,
                  ]}
                >
                  Target ({new Date(alarm.eventStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Interactive Time Stepper Box */}
          <View style={styles.timeSelectorRow}>
            {/* Hour Stepper Box (Arrows + Manual Typing) */}
            <View style={styles.timeUnitWrapper}>
              <TouchableOpacity
                onPress={() => handleTweakHour(-1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TextInput
                style={styles.timeInputBox}
                value={activeHourText}
                onChangeText={handleActiveHourTextChange}
                onBlur={handleActiveHourBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
              />
              <TouchableOpacity
                onPress={() => handleTweakHour(1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.timeSeparator}>:</Text>

            {/* Minute Stepper Box (1-minute Arrows + Manual Typing) */}
            <View style={styles.timeUnitWrapper}>
              <TouchableOpacity
                onPress={() => handleTweakMinute(-1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TextInput
                style={styles.timeInputBox}
                value={activeMinuteText}
                onChangeText={handleActiveMinuteTextChange}
                onBlur={handleActiveMinuteBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
              />
              <TouchableOpacity
                onPress={() => handleTweakMinute(1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* AM / PM Segmented Option */}
            <View style={styles.ampmToggleWrapper}>
              <TouchableOpacity
                style={[styles.ampmToggleBtn, activeIsAM && styles.ampmToggleBtnActive]}
                onPress={() => handleTweakMeridiem(true)}
                activeOpacity={0.7}
              >
                <Text style={[styles.ampmToggleText, activeIsAM && styles.ampmToggleTextActive]}>AM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.ampmToggleBtn, !activeIsAM && styles.ampmToggleBtnActive]}
                onPress={() => handleTweakMeridiem(false)}
                activeOpacity={0.7}
              >
                <Text style={[styles.ampmToggleText, !activeIsAM && styles.ampmToggleTextActive]}>PM</Text>
              </TouchableOpacity>
            </View>

            {/* Offset presets */}
            <View style={styles.offsetPillContainer}>
              <TouchableOpacity
                style={[styles.offsetPill, alarm.offsetMinutes === 0 && styles.offsetPillActive]}
                onPress={() => onChangeOffset(0)}
                activeOpacity={0.7}
              >
                <Text style={[styles.offsetPillText, alarm.offsetMinutes === 0 && styles.offsetPillTextActive]}>
                  Exact
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.offsetPill, alarm.offsetMinutes === 5 && styles.offsetPillActive]}
                onPress={() => onChangeOffset(5)}
                activeOpacity={0.7}
              >
                <Text style={[styles.offsetPillText, alarm.offsetMinutes === 5 && styles.offsetPillTextActive]}>
                  -5m
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Ringtone & Action Controls */}
          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={styles.ringtonePickerBtn}
              onPress={() => setModalVisible(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="musical-notes" size={14} color={theme.colors.primary} />
              <Text style={styles.ringtonePickerText} numberOfLines={1}>
                {activeRingtone.name}
              </Text>
              <Ionicons name="chevron-down" size={12} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.testBtn}
              onPress={onTestRing}
              activeOpacity={0.8}
            >
              <Ionicons name="volume-high-outline" size={15} color={theme.colors.textPrimary} />
              <Text style={styles.testBtnText}>Test</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onCancelAlarm}
              activeOpacity={0.7}
            >
              <Ionicons name="trash-outline" size={14} color={theme.colors.danger} />
              <Text style={styles.cancelBtnText}>Clear</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* Empty / Manual Set State */
        <View style={styles.quickAddContainer}>
          <Text style={styles.quickAddLabel}>
            Auto-sets when you calculate trips, or set manually:
          </Text>

          <View style={styles.timeSelectorRow}>
            {/* Hour Stepper Box (Arrows + Manual Typing) */}
            <View style={styles.timeUnitWrapper}>
              <TouchableOpacity
                onPress={() => stepManualHour(-1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TextInput
                style={styles.timeInputBox}
                value={manualHourText}
                onChangeText={handleManualHourTextChange}
                onBlur={handleManualHourBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
              />
              <TouchableOpacity
                onPress={() => stepManualHour(1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.timeSeparator}>:</Text>

            {/* Minute Stepper Box (Step by 1 minute + Manual Typing) */}
            <View style={styles.timeUnitWrapper}>
              <TouchableOpacity
                onPress={() => stepManualMinute(-1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-down" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
              <TextInput
                style={styles.timeInputBox}
                value={manualMinuteText}
                onChangeText={handleManualMinuteTextChange}
                onBlur={handleManualMinuteBlur}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
              />
              <TouchableOpacity
                onPress={() => stepManualMinute(1)}
                style={styles.timeStepBtn}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-up" size={13} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* AM / PM Segmented Option */}
            <View style={styles.ampmToggleWrapper}>
              <TouchableOpacity
                style={[styles.ampmToggleBtn, manualIsAM && styles.ampmToggleBtnActive]}
                onPress={() => setManualIsAM(true)}
                activeOpacity={0.7}
              >
                <Text style={[styles.ampmToggleText, manualIsAM && styles.ampmToggleTextActive]}>AM</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.ampmToggleBtn, !manualIsAM && styles.ampmToggleBtnActive]}
                onPress={() => setManualIsAM(false)}
                activeOpacity={0.7}
              >
                <Text style={[styles.ampmToggleText, !manualIsAM && styles.ampmToggleTextActive]}>PM</Text>
              </TouchableOpacity>
            </View>

            {/* Set Alarm Button */}
            <TouchableOpacity
              style={styles.setAlarmBtn}
              onPress={handleCreateManualAlarm}
              activeOpacity={0.85}
            >
              <Ionicons name="alarm-outline" size={14} color="#FFFFFF" />
              <Text style={styles.setAlarmBtnText}>Set</Text>
            </TouchableOpacity>
          </View>

          {/* Repeat Option Selector: "Only this time" (Default) vs "Repeat weekly" */}
          <View style={styles.repeatOptionContainer}>
            <View style={styles.repeatTabsRow}>
              <TouchableOpacity
                style={[styles.repeatTabBtn, !manualIsRepeat && styles.repeatTabBtnActive]}
                onPress={() => setManualIsRepeat(false)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="calendar-outline"
                  size={13}
                  color={!manualIsRepeat ? '#FFFFFF' : theme.colors.textSecondary}
                />
                <Text style={[styles.repeatTabBtnText, !manualIsRepeat && styles.repeatTabBtnTextActive]}>
                  Only this time (Default)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.repeatTabBtn, manualIsRepeat && styles.repeatTabBtnActive]}
                onPress={() => setManualIsRepeat(true)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="repeat"
                  size={13}
                  color={manualIsRepeat ? '#FFFFFF' : theme.colors.textSecondary}
                />
                <Text style={[styles.repeatTabBtnText, manualIsRepeat && styles.repeatTabBtnTextActive]}>
                  Repeat weekly
                </Text>
              </TouchableOpacity>
            </View>

            {manualIsRepeat && (
              <View style={styles.manualWeekdaysContainer}>
                <Text style={styles.manualWeekdaysLabel}>REPEATS ON (SUN–SAT):</Text>
                <View style={styles.manualWeekdaysRow}>
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, idx) => {
                    const isSelected = manualWeekdays.includes(idx);
                    return (
                      <TouchableOpacity
                        key={label}
                        style={[styles.manualDayChip, isSelected && styles.manualDayChipActive]}
                        onPress={() => toggleManualWeekday(idx)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.manualDayChipText, isSelected && styles.manualDayChipTextActive]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          {/* Tone & Test Shortcut Row */}
          <View style={styles.emptyActionsRow}>
            <TouchableOpacity
              style={styles.ringtonePickerBtn}
              onPress={() => setModalVisible(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="musical-notes" size={14} color={theme.colors.primary} />
              <Text style={styles.ringtonePickerText}>Tone: {activeRingtone.name}</Text>
              <Ionicons name="chevron-down" size={12} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.testBtnCompact}
              onPress={onTestRing}
              activeOpacity={0.8}
            >
              <Ionicons name="volume-medium-outline" size={14} color={theme.colors.textPrimary} />
              <Text style={styles.testBtnText}>Test</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Ringtone Selection Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Choose Alarm Ringtone</Text>
                <Text style={styles.modalSubtitle}>Tap speaker to preview sound</Text>
              </View>
              <TouchableOpacity onPress={handleCloseModal} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.ringtoneList}>
              {AVAILABLE_RINGTONES.map((item) => {
                const isSelected = item.id === (alarm?.ringtoneId || selectedRingtoneId);
                const isPlaying = playingPreviewId === item.id;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.ringtoneRow, isSelected && styles.ringtoneRowSelected]}
                    onPress={() => {
                      onSelectRingtone(item);
                      handleCloseModal();
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={styles.ringtoneInfo}>
                      <View style={styles.ringtoneTitleRow}>
                        <Text style={[styles.ringtoneName, isSelected && styles.ringtoneNameSelected]}>
                          {item.name}
                        </Text>
                        {isSelected && (
                          <View style={styles.selectedPill}>
                            <Text style={styles.selectedPillText}>SELECTED</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.ringtoneDesc}>{item.description}</Text>
                    </View>

                    <TouchableOpacity
                      style={[styles.previewSpeakerBtn, isPlaying && styles.previewSpeakerBtnActive]}
                      onPress={(e) => {
                        e.stopPropagation();
                        handlePreviewTone(item.id);
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isPlaying ? 'volume-high' : 'volume-medium-outline'}
                        size={18}
                        color={isPlaying ? '#FFFFFF' : theme.colors.primary}
                      />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: {
    backgroundColor: theme.colors.primary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  modeBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  modeBadgeAuto: {
    backgroundColor: theme.colors.primaryLight,
  },
  modeBadgeManual: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modeBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  modeBadgeTextAuto: {
    color: theme.colors.primary,
  },
  modeBadgeTextManual: {
    color: theme.colors.textSecondary,
  },
  cardSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  alarmBody: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  destinationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  destinationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    maxWidth: 160,
  },
  destinationBadgeText: {
    fontSize: 11,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  alarmDayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  alarmDayBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  commuteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  commuteBannerCol: {
    alignItems: 'flex-start',
  },
  commuteBannerDivider: {
    paddingHorizontal: 6,
    opacity: 0.7,
  },
  commuteBannerLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  commuteBannerValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  commuteBannerValueHighlight: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  timeModePills: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  timeModePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 5,
    borderRadius: 6,
  },
  timeModePillActive: {
    backgroundColor: '#EEF2FF',
    borderColor: theme.colors.primary,
  },
  timeModePillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  timeModePillTextActive: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  tweakPrompt: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  offsetPillContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 6,
    padding: 2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginLeft: 'auto',
  },
  offsetPill: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 4,
  },
  offsetPillActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.card,
  },
  offsetPillText: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  offsetPillTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  ringtonePickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  ringtonePickerText: {
    fontSize: 11,
    color: theme.colors.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  testBtnCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  testBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    backgroundColor: theme.colors.dangerLight,
  },
  cancelBtnText: {
    fontSize: 11,
    color: theme.colors.dangerText,
    fontWeight: '600',
  },
  quickAddContainer: {
    marginTop: 10,
    paddingTop: 8,
  },
  quickAddLabel: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginBottom: 6,
    fontWeight: '600',
  },
  timeSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 8,
  },
  timeUnitWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  timeStepBtn: {
    width: 20,
    height: 20,
    borderRadius: 4,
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
    paddingHorizontal: 3,
    paddingVertical: 2,
    borderRadius: 5,
    minWidth: 28,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  timeSeparator: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textMuted,
  },
  ampmToggleWrapper: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 5,
    padding: 2,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  ampmToggleBtn: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 3,
  },
  ampmToggleBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  ampmToggleText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  ampmToggleTextActive: {
    color: '#FFFFFF',
  },
  setAlarmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginLeft: 'auto',
  },
  setAlarmBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 18,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringtoneList: {
    gap: 8,
  },
  ringtoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  ringtoneRowSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  ringtoneInfo: {
    flex: 1,
    marginRight: 10,
  },
  ringtoneTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ringtoneName: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  ringtoneNameSelected: {
    color: theme.colors.primary,
  },
  selectedPill: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  selectedPillText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ringtoneDesc: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  previewSpeakerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewSpeakerBtnActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  repeatOptionContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  repeatTabsRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    padding: 3,
    gap: 4,
  },
  repeatTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    gap: 5,
  },
  repeatTabBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  repeatTabBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  repeatTabBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  manualWeekdaysContainer: {
    marginTop: 8,
  },
  manualWeekdaysLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  manualWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  manualDayChip: {
    flex: 1,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  manualDayChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  manualDayChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  manualDayChipTextActive: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
});
