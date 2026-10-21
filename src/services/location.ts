import * as Location from 'expo-location';
import { Coordinates } from '../types';

const KNOWN_LANDMARKS: Record<string, { lat: number; lon: number; name: string }> = {
  'north south university': { lat: 23.8151, lon: 90.4255, name: 'North South University, Bashundhara' },
  'nsu': { lat: 23.8151, lon: 90.4255, name: 'North South University, Bashundhara' },
  'dhanmondi': { lat: 23.7465, lon: 90.3760, name: 'Dhanmondi, Dhaka' },
  'mirpur': { lat: 23.8071, lon: 90.3686, name: 'Mirpur, Dhaka' },
  'uttara': { lat: 23.8759, lon: 90.3795, name: 'Uttara, Dhaka' },
  'gulshan': { lat: 23.7925, lon: 90.4078, name: 'Gulshan, Dhaka' },
  'aiub': { lat: 23.8222, lon: 90.4278, name: 'AIUB, Kuratoli, Dhaka' },
  'brac university': { lat: 23.7744, lon: 90.4262, name: 'BRAC University, Merul Badda' },
  'dhaka university': { lat: 23.7340, lon: 90.3928, name: 'University of Dhaka, Nilkhet' },
  'banani': { lat: 23.7937, lon: 90.4066, name: 'Banani, Dhaka' },
  'motijheel': { lat: 23.7330, lon: 90.4172, name: 'Motijheel Commercial Area, Dhaka' },
};

export const getCurrentDeviceLocation = async (): Promise<Coordinates> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        latitude: 23.8103,
        longitude: 90.4125,
        address: 'Bashundhara R/A, Dhaka',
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
    return {
      latitude: 23.8103,
      longitude: 90.4125,
      address: 'Bashundhara R/A, Dhaka',
    };
  }
};

export const geocodeAddress = async (address: string): Promise<Coordinates | null> => {
  try {
    if (!address || address.trim().length === 0) return null;

    const lower = address.toLowerCase().trim();
    for (const [key, coords] of Object.entries(KNOWN_LANDMARKS)) {
      if (lower.includes(key)) {
        return {
          latitude: coords.lat,
          longitude: coords.lon,
          address: coords.name,
        };
      }
    }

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
    return null;
  }
};
