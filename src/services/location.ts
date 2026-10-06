import * as Location from 'expo-location';
import { Coordinates } from '../types';

export const getCurrentDeviceLocation = async (): Promise<Coordinates> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.warn('Location permission was not granted. Using default coordinates.');
      return {
        latitude: 37.7749,
        longitude: -122.4194,
        address: 'Downtown (Simulated Location)',
      };
    }

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    let addressStr = `${loc.coords.latitude.toFixed(4)}, ${loc.coords.longitude.toFixed(4)}`;
    try {
      const reverse = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (reverse && reverse.length > 0) {
        const place = reverse[0];
        const street = place.street || place.name || '';
        const city = place.city || place.subregion || place.region || '';
        addressStr = [street, city].filter(Boolean).join(', ') || addressStr;
      }
    } catch (e) {
      // Reverse geocode non-fatal
    }

    return {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      address: addressStr,
    };
  } catch (err) {
    console.warn('Failed to obtain device GPS coordinates:', err);
    return {
      latitude: 37.7749,
      longitude: -122.4194,
      address: 'San Francisco, CA (Default)',
    };
  }
};

export const geocodeAddress = async (address: string): Promise<Coordinates | null> => {
  try {
    if (!address || address.trim().length === 0) return null;
    const results = await Location.geocodeAsync(address);
    if (results && results.length > 0) {
      return {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
        address,
      };
    }
    return null;
  } catch (err) {
    console.warn(`Geocoding error for address "${address}":`, err);
    return null;
  }
};
