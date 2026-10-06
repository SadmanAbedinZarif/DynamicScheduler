import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CalendarEvent } from '../types';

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
        <View style={styles.timeTag}>
          <Ionicons name="time-outline" size={12} color="#6366F1" />
          <Text style={styles.timeText}>
            {dateString} • {timeString}
          </Text>
        </View>

        {isSelected && (
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>Selected</Text>
          </View>
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {event.title}
      </Text>

      <View style={styles.locationRow}>
        <Ionicons name="location-sharp" size={14} color="#EF4444" />
        <Text style={styles.locationText} numberOfLines={1}>
          {event.location || 'Destination not specified'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 14,
    marginRight: 12,
    width: 260,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  selectedContainer: {
    borderColor: '#6366F1',
    backgroundColor: '#1E1B4B',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  timeText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  activeBadge: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  activeBadgeText: {
    color: '#EEF2FF',
    fontSize: 10,
    fontWeight: '700',
  },
  title: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    color: '#CBD5E1',
    fontSize: 12,
    flex: 1,
  },
});
