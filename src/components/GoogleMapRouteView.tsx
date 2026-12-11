import React from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Coordinates, CommuteMode } from '../types';
import { theme } from '../config/theme';

interface GoogleMapRouteViewProps {
  origin: Coordinates | null;
  destination: string;
  height?: number;
  commuteMode?: CommuteMode;
}

export const GoogleMapRouteView: React.FC<GoogleMapRouteViewProps> = ({
  origin,
  destination,
  height = 230,
  commuteMode = 'car',
}) => {
  const originQuery = origin
    ? origin.address && !origin.address.includes('(')
      ? origin.address
      : `${origin.latitude},${origin.longitude}`
    : 'Current Location';

  const destQuery = destination.trim();

  const mapUrl = destQuery
    ? `https://www.google.com/maps?saddr=${encodeURIComponent(originQuery)}&daddr=${encodeURIComponent(destQuery)}&output=embed`
    : origin
    ? `https://www.google.com/maps?q=${origin.latitude},${origin.longitude}&z=14&output=embed`
    : 'https://www.google.com/maps?q=23.8103,90.4125&z=13&output=embed';

  const openInExternalMaps = () => {
    const gMapsTravelMode =
      commuteMode === 'transit'
        ? 'transit'
        : commuteMode === 'walking'
        ? 'walking'
        : commuteMode === 'motorcycle'
        ? 'bicycling'
        : 'driving';

    const extUrl = destQuery
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originQuery)}&destination=${encodeURIComponent(destQuery)}&travelmode=${gMapsTravelMode}`
      : origin
      ? `https://www.google.com/maps/search/?api=1&query=${origin.latitude},${origin.longitude}`
      : 'https://www.google.com/maps';
    Linking.openURL(extUrl).catch((err) => console.warn('Could not open maps:', err));
  };

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, { height }]}>
        <View style={styles.headerBar}>
          <View style={styles.headerLeft}>
            <Ionicons name="map-outline" size={13} color={theme.colors.primary} />
            <Text style={styles.headerTitle}>Route Map</Text>
          </View>
          <TouchableOpacity onPress={openInExternalMaps} style={styles.externalBtn} activeOpacity={0.7}>
            <Text style={styles.externalBtnText}>Open</Text>
            <Ionicons name="open-outline" size={11} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.mapWrapper}>
          {React.createElement('iframe', {
            src: mapUrl,
            width: '100%',
            height: '100%',
            style: {
              border: 0,
              width: '100%',
              height: '100%',
              borderRadius: 8,
            },
            loading: 'lazy',
            title: 'Route Map',
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <Ionicons name="map-outline" size={13} color={theme.colors.primary} />
          <Text style={styles.headerTitle}>Route Map</Text>
        </View>
        <TouchableOpacity onPress={openInExternalMaps} style={styles.externalBtn} activeOpacity={0.7}>
          <Text style={styles.externalBtnText}>Open</Text>
          <Ionicons name="open-outline" size={11} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={openInExternalMaps} style={styles.mobilePlaceholder} activeOpacity={0.8}>
        <Ionicons name="navigate-circle-outline" size={32} color={theme.colors.primary} />
        <Text style={styles.mobileTitle}>Tap to View Live Route on Google Maps</Text>
        <Text style={styles.mobileSub}>
          {originQuery} → {destQuery || 'Select destination'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  externalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  externalBtnText: {
    color: theme.colors.primary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  mapWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#E5E7EB',
  },
  mobilePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  mobileTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  mobileSub: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 3,
    textAlign: 'center',
  },
});
