import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Vibration,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { DepartureAlarm } from '../types';
import { theme } from '../config/theme';

interface AlarmRingingModalProps {
  visible: boolean;
  alarm: DepartureAlarm | null;
  onDismiss: () => void;
  onSnooze: () => void;
}

export const AlarmRingingModal: React.FC<AlarmRingingModalProps> = ({
  visible,
  alarm,
  onDismiss,
  onSnooze,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      try {
        Vibration.vibrate([0, 500, 250, 500], true);
      } catch {}

      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.14,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
      try {
        Vibration.cancel();
      } catch {}
    }

    return () => {
      try {
        Vibration.cancel();
      } catch {}
    };
  }, [visible]);

  if (!visible || !alarm) return null;

  const formatTime = (isoString?: string) => {
    if (!isoString) return '--:--';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Pulsing Alarm Bell Icon */}
          <Animated.View style={[styles.iconBadge, { transform: [{ scale: pulseAnim }] }]}>
            <MaterialCommunityIcons name="alarm-light" size={48} color="#FFFFFF" />
          </Animated.View>

          <Text style={styles.tag}>ALARM</Text>
          <Text style={styles.title}>Time to Leave!</Text>

          <View style={styles.timeCard}>
            <Text style={styles.departureTime}>{formatTime(alarm.departureTime)}</Text>
            <Text style={styles.timeSubtext}>Departure Time</Text>
          </View>

          <View style={styles.destinationBox}>
            <Ionicons name="navigate-circle" size={18} color={theme.colors.primary} />
            <Text style={styles.destinationText} numberOfLines={2}>
              {alarm.destination || alarm.title}
            </Text>
          </View>

          <Text style={styles.ringtoneLabel}>
            Playing: <Text style={styles.ringtoneName}>{alarm.ringtoneName || 'Gentle Chime'}</Text>
          </Text>

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.snoozeBtn}
              onPress={onSnooze}
              activeOpacity={0.8}
            >
              <Ionicons name="time-outline" size={18} color={theme.colors.textPrimary} />
              <Text style={styles.snoozeBtnText}>Snooze (5m)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dismissBtn}
              onPress={onDismiss}
              activeOpacity={0.85}
            >
              <Ionicons name="checkmark-done" size={20} color="#FFFFFF" />
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: theme.colors.surface,
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    ...theme.shadows.modal,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  iconBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  tag: {
    color: '#EF4444',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 14,
  },
  timeCard: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: 'center',
    marginBottom: 14,
    width: '100%',
  },
  departureTime: {
    fontSize: 34,
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: -0.5,
  },
  timeSubtext: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  destinationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    width: '100%',
    marginBottom: 12,
  },
  destinationText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  ringtoneLabel: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    marginBottom: 20,
  },
  ringtoneName: {
    color: theme.colors.textSecondary,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  snoozeBtn: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  snoozeBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  dismissBtn: {
    flex: 1.3,
    backgroundColor: '#EF4444',
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  dismissBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
