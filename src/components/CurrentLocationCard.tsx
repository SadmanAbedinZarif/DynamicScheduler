import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Coordinates } from '../types';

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
          <Ionicons name="navigate" size={18} color="#38BDF8" />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>Origin (Current GPS Location)</Text>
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
          <ActivityIndicator size="small" color="#38BDF8" />
        ) : (
          <Ionicons name="refresh-circle" size={24} color="#38BDF8" />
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
    backgroundColor: '#0F172A',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0369A120',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  address: {
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  coords: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  refreshBtn: {
    padding: 4,
    marginLeft: 8,
  },
});
