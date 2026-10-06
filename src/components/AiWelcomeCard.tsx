import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

interface AiWelcomeCardProps {
  greeting: string;
  loading: boolean;
  onRefresh: () => void;
}

export const AiWelcomeCard: React.FC<AiWelcomeCardProps> = ({ greeting, loading, onRefresh }) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.badge}>
          <MaterialCommunityIcons name="creation" size={14} color="#818CF8" />
          <Text style={styles.badgeText}>Gemini AI Commute Agent</Text>
        </View>

        <TouchableOpacity onPress={onRefresh} disabled={loading} style={styles.refreshButton}>
          {loading ? (
            <ActivityIndicator size="small" color="#818CF8" />
          ) : (
            <Ionicons name="refresh" size={16} color="#94A3B8" />
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.greetingText}>{greeting}</Text>

      <View style={styles.statusRow}>
        <View style={styles.indicatorDot} />
        <Text style={styles.statusText}>Google Calendar Synced • GPS Active • Rain Guard Enabled</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1E1B4B',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#3730A3',
    shadowColor: '#4338CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#312E81',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 6,
  },
  badgeText: {
    color: '#C7D2FE',
    fontSize: 12,
    fontWeight: '600',
  },
  refreshButton: {
    padding: 4,
  },
  greetingText: {
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  indicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  statusText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '500',
  },
});
