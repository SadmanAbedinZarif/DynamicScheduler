import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CalendarEvent } from '../types';
import { theme } from '../config/theme';

interface EventCardProps {
  event: CalendarEvent;
  isSelected: boolean;
  onSelect: (event: CalendarEvent) => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, isSelected, onSelect }) => {
  const startDate = new Date(event.start);
  const timeString = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateString = startDate.toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <TouchableOpacity
      style={[styles.container, isSelected && styles.selectedContainer]}
      onPress={() => onSelect(event)}
      activeOpacity={0.8}
    >
      <View style={styles.topRow}>
        <View style={[styles.timeTag, isSelected && styles.selectedTimeTag]}>
          <Ionicons name="time-outline" size={11} color={isSelected ? theme.colors.primaryText : theme.colors.primary} />
          <Text style={[styles.timeText, isSelected && styles.selectedTimeText]}>
            {dateString} • {timeString}
          </Text>
        </View>

        {isSelected && (
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>ACTIVE</Text>
          </View>
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {event.title}
      </Text>

      <View style={styles.locationRow}>
        <Ionicons name="location-sharp" size={12} color={theme.colors.textMuted} />
        <Text style={styles.locationText} numberOfLines={1}>
          {event.location || 'Destination not specified'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 11,
    marginRight: 10,
    width: 235,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  selectedContainer: {
    borderColor: theme.colors.primary,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  timeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    gap: 4,
  },
  selectedTimeTag: {
    backgroundColor: theme.colors.primaryLight,
  },
  timeText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  selectedTimeText: {
    color: theme.colors.primaryText,
  },
  activeBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  activeBadgeText: {
    color: theme.colors.textInverse,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 6,
    lineHeight: 18,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    flex: 1,
  },
});
