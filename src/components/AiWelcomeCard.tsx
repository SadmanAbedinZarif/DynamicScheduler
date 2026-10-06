import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../config/theme';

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
          <MaterialCommunityIcons name="creation" size={13} color={theme.colors.primary} />
          <Text style={styles.badgeText}>Gemini AI Commute Agent</Text>
        </View>

        <TouchableOpacity onPress={onRefresh} disabled={loading} style={styles.refreshButton} activeOpacity={0.7}>
          {loading ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <Ionicons name="refresh" size={15} color={theme.colors.textMuted} />
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.greetingText}>{greeting}</Text>

      <View style={styles.statusRow}>
        <View style={styles.indicatorDot} />
        <Text style={styles.statusText}>Google Calendar Synced • GPS Active • Rain Guard</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    gap: 5,
  },
  badgeText: {
    color: theme.colors.primaryText,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  refreshButton: {
    padding: 4,
  },
  greetingText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '500',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  indicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.success,
  },
  statusText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '500',
  },
});
