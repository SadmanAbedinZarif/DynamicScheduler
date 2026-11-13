import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../config/theme';
import { ChatbotParsedEvent } from '../types';
import { DAY_LABELS } from '../services/userEvents';

interface EventTypeModalProps {
  visible: boolean;
  event: ChatbotParsedEvent | null;
  onSelectType: (type: 'one_time' | 'repetitional', weekdays: number[]) => void;
  onClose: () => void;
}

export const EventTypeModal: React.FC<EventTypeModalProps> = ({
  visible,
  event,
  onSelectType,
  onClose,
}) => {
  const [selectedMode, setSelectedMode] = useState<'one_time' | 'repetitional'>('one_time');
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([0]);

  useEffect(() => {
    if (event) {
      setSelectedMode('one_time'); // Default behaviour MUST be ONE-TIME
      try {
        const [y, m, d] = event.date.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const eventDay = isNaN(dt.getDay()) ? 0 : dt.getDay();

        if (event.selectedWeekdays && event.selectedWeekdays.length > 0) {
          setSelectedWeekdays(event.selectedWeekdays);
        } else {
          setSelectedWeekdays([eventDay]);
        }
      } catch {
        setSelectedWeekdays([0]);
      }
    }
  }, [event]);

  if (!event) return null;

  // Format date and time for preview
  let formattedTime = event.time;
  let formattedDate = event.date;
  try {
    const [y, m, d] = event.date.split('-').map(Number);
    const [hr, min] = event.time.split(':').map(Number);
    const dt = new Date(y, m - 1, d, hr, min);
    formattedDate = dt.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    formattedTime = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {}

  const toggleWeekday = (dayIndex: number) => {
    if (selectedWeekdays.includes(dayIndex)) {
      if (selectedWeekdays.length > 1) {
        setSelectedWeekdays(selectedWeekdays.filter((d) => d !== dayIndex));
      }
    } else {
      setSelectedWeekdays([...selectedWeekdays, dayIndex].sort((a, b) => a - b));
    }
  };

  const handleConfirm = () => {
    if (selectedMode === 'one_time') {
      onSelectType('one_time', []);
    } else {
      onSelectType('repetitional', selectedWeekdays);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="calendar-clock" size={20} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Event Repeat Options</Text>
              <Text style={styles.subtitle}>Default is One-Time unless repeat is chosen</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Event Preview Summary */}
          <View style={styles.eventPreview}>
            <Text style={styles.eventTitle} numberOfLines={1}>
              {event.title}
            </Text>
            <View style={styles.eventMetaRow}>
              <Ionicons name="location-sharp" size={13} color={theme.colors.textMuted} />
              <Text style={styles.eventMetaText} numberOfLines={1}>
                {event.destination}
              </Text>
            </View>
            <View style={styles.eventMetaRow}>
              <Ionicons name="time-outline" size={13} color={theme.colors.primary} />
              <Text style={[styles.eventMetaText, { color: theme.colors.primary, fontWeight: '600' }]}>
                {formattedDate} at {formattedTime}
              </Text>
            </View>
          </View>

          {/* Mode Selector Tabs */}
          <View style={styles.modeTabs}>
            <TouchableOpacity
              style={[styles.modeTab, selectedMode === 'one_time' && styles.modeTabActive]}
              onPress={() => setSelectedMode('one_time')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={selectedMode === 'one_time' ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text style={[styles.modeTabText, selectedMode === 'one_time' && styles.modeTabTextActive]}>
                Only this time (Default)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeTab, selectedMode === 'repetitional' && styles.modeTabActive]}
              onPress={() => setSelectedMode('repetitional')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="repeat"
                size={16}
                color={selectedMode === 'repetitional' ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text style={[styles.modeTabText, selectedMode === 'repetitional' && styles.modeTabTextActive]}>
                Repeat weekly
              </Text>
            </TouchableOpacity>
          </View>

          {/* Weekday Selection (Only if Repeat weekly is chosen) */}
          {selectedMode === 'repetitional' ? (
            <View style={styles.repeatSection}>
              <Text style={styles.chipsLabel}>SELECT REPEATING WEEKDAYS (SUN–SAT):</Text>
              <View style={styles.chipsRow}>
                {DAY_LABELS.map((dayLabel, idx) => {
                  const isSelected = selectedWeekdays.includes(idx);
                  return (
                    <TouchableOpacity
                      key={dayLabel}
                      style={[styles.dayChip, isSelected && styles.dayChipActive]}
                      onPress={() => toggleWeekday(idx)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.dayChipText, isSelected && styles.dayChipTextActive]}>
                        {dayLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.repeatDesc}>
                Will repeat on{' '}
                {selectedWeekdays.map((d) => DAY_LABELS[d]).join(', ')} every week for 14 weeks.
              </Text>
            </View>
          ) : (
            <View style={styles.oneTimeNoticeBox}>
              <Ionicons name="checkmark-circle-outline" size={16} color="#10B981" />
              <Text style={styles.oneTimeNoticeText}>
                This event will occur once on {formattedDate}. No other dates will be created.
              </Text>
            </View>
          )}

          {/* Action Button */}
          <TouchableOpacity
            style={styles.confirmButton}
            onPress={handleConfirm}
            activeOpacity={0.85}
          >
            <Ionicons
              name={selectedMode === 'one_time' ? 'calendar-sharp' : 'repeat-sharp'}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.confirmButtonText}>
              {selectedMode === 'one_time'
                ? 'Save One-Time Event'
                : `Save Repetitional (${selectedWeekdays.length} day${selectedWeekdays.length > 1 ? 's' : ''}/wk • 14 Wks)`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  eventPreview: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  eventTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  eventMetaText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    flex: 1,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    padding: 3,
    marginBottom: 14,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 8,
    gap: 6,
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.primary,
    ...theme.shadows.card,
  },
  modeTabText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: theme.colors.primaryText,
    fontWeight: '700',
  },
  repeatSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  chipsLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dayChip: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
    minWidth: 42,
    alignItems: 'center',
  },
  dayChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  dayChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  dayChipTextActive: {
    color: '#FFFFFF',
  },
  repeatDesc: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
  },
  oneTimeNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 10,
    gap: 8,
    marginBottom: 16,
  },
  oneTimeNoticeText: {
    fontSize: 11.5,
    color: '#166534',
    flex: 1,
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
