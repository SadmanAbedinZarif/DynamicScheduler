import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Coordinates } from '../types';
import { theme } from '../config/theme';

interface CurrentLocationCardProps {
  location: Coordinates | null;
  loading: boolean;
  onRefresh: () => void;
}

export const CurrentLocationCard: React.FC<CurrentLocationCardProps> = ({
  location,
  loading,
  onRefresh,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <View style={styles.iconCircle}>
          <Ionicons name="navigate" size={14} color={theme.colors.info} />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>CURRENT LOCATION</Text>
          <Text style={styles.address} numberOfLines={1}>
            {location?.address || 'Detecting phone GPS...'}
          </Text>
          {location && (
            <Text style={styles.coords}>
              Lat: {location.latitude.toFixed(4)}, Lon: {location.longitude.toFixed(4)}
            </Text>
          )}
        </View>
      </View>

      <TouchableOpacity
        onPress={onRefresh}
        disabled={loading}
        style={styles.refreshBtn}
        activeOpacity={0.7}
      >
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.info} />
        ) : (
          <Ionicons name="refresh" size={17} color={theme.colors.info} />
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    marginHorizontal: 16,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.infoLight,
    borderWidth: 1,
    borderColor: theme.colors.infoBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: theme.colors.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  address: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 1,
  },
  coords: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 1,
  },
  refreshBtn: {
    padding: 6,
    marginLeft: 6,
  },
});
