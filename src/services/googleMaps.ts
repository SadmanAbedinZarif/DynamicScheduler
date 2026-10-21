import { Coordinates, TrafficRouteInfo } from '../types';
import { getStoredSettings } from './storage';
import { geocodeAddress } from './location';

/**
 * Calculates Haversine distance in kilometers between two GPS points
 */
const calculateHaversineKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Fetches route distance, standard duration, and live traffic duration
 */
export const fetchRouteAndTrafficInfo = async (
  origin: Coordinates,
  destination: Coordinates | string,
  targetArrivalTime?: Date
): Promise<TrafficRouteInfo> => {
  const settings = await getStoredSettings();

  let resolvedDestCoords: Coordinates | null = null;
  if (typeof destination !== 'string') {
    resolvedDestCoords = destination;
  } else {
    try {
      resolvedDestCoords = await geocodeAddress(destination);
    } catch {
      // non-fatal
    }
  }

  const destLat = resolvedDestCoords?.latitude ?? (origin.latitude + 0.04);
  const destLon = resolvedDestCoords?.longitude ?? (origin.longitude + 0.03);

  const originQuery = `${origin.latitude},${origin.longitude}`;
  const destQuery = `${destLat},${destLon}`;
  const destDisplayName = typeof destination === 'string' ? destination : (destination.address || 'Destination');

  // 1. If Google Maps API Key is configured, attempt modern Google Routes API first, then Directions API
  if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
    // Attempt modern Google Routes API
    try {
      const routesUrl = 'https://routes.googleapis.com/directions/v2:computeRoutes';
      const routesRes = await fetch(routesUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': settings.googleMapsApiKey,
          'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.description',
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } },
          destination: { location: { latLng: { latitude: destLat, longitude: destLon } } },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE',
        }),
      });

      if (routesRes.ok) {
        const routesData = await routesRes.json();
        const route = routesData.routes?.[0];
        if (route) {
          const distKm = (route.distanceMeters || 0) / 1000;
          const trafficDurationSec = parseInt((route.duration || '0s').replace('s', ''), 10) || 0;
          const staticDurationSec = parseInt((route.staticDuration || route.duration || '0s').replace('s', ''), 10) || trafficDurationSec;

          const durationMins = Math.round(staticDurationSec / 60);
          const trafficMins = Math.round(trafficDurationSec / 60);
          const delayMins = Math.max(0, trafficMins - durationMins);

          let condition: TrafficRouteInfo['trafficCondition'] = 'LIGHT';
          if (delayMins > 20) condition = 'SEVERE';
          else if (delayMins > 10) condition = 'HEAVY';
          else if (delayMins > 4) condition = 'MODERATE';

          return {
            origin: origin.address || originQuery,
            destination: typeof destination === 'string' ? destination : destination.address || destQuery,
            distanceKm: Number(distKm.toFixed(1)),
            distanceMiles: Number((distKm * 0.621371).toFixed(1)),
            durationMinutes: durationMins,
            durationInTrafficMinutes: trafficMins,
            trafficDelayMinutes: delayMins,
            trafficCondition: condition,
            routeSummary: route.description || 'Via Primary Arterial Corridor',
          };
        }
      }
    } catch (e) {
      // Routes API fallback
    }

    // Attempt legacy Directions API
    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(
        originQuery
      )}&destination=${encodeURIComponent(
        destQuery
      )}&departure_time=now&traffic_model=best_guess&key=${encodeURIComponent(settings.googleMapsApiKey)}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes?.[0]?.legs?.[0]) {
          const leg = data.routes[0].legs[0];
          const distKm = (leg.distance?.value || 0) / 1000;
          const normalDurationSec = leg.duration?.value || 0;
          const trafficDurationSec = leg.duration_in_traffic?.value || normalDurationSec;

          const durationMins = Math.round(normalDurationSec / 60);
          const trafficMins = Math.round(trafficDurationSec / 60);
          const delayMins = Math.max(0, trafficMins - durationMins);

          let condition: TrafficRouteInfo['trafficCondition'] = 'LIGHT';
          if (delayMins > 20) condition = 'SEVERE';
          else if (delayMins > 10) condition = 'HEAVY';
          else if (delayMins > 4) condition = 'MODERATE';

          return {
            origin: origin.address || originQuery,
            destination: typeof destination === 'string' ? destination : destination.address || destQuery,
            distanceKm: Number(distKm.toFixed(1)),
            distanceMiles: Number((distKm * 0.621371).toFixed(1)),
            durationMinutes: durationMins,
            durationInTrafficMinutes: trafficMins,
            trafficDelayMinutes: delayMins,
            trafficCondition: condition,
            routeSummary: data.routes[0].summary || 'Via Primary Arterial Corridor',
          };
        }
      }
    } catch (e) {
      console.warn('Google Maps API request error, using fallback routing:', e);
    }
  }


  // 2. Fallback intelligent traffic simulation for instant testing/MVP demo
  const rawDistKm = calculateHaversineKm(origin.latitude, origin.longitude, destLat, destLon);
  const roadDistKm = Math.max(1.8, Number((rawDistKm * 1.35).toFixed(1))); // Road detour factor

  // Target hour for rush hour detection (defaulting to current hour if not specified)
  const commuteHour = targetArrivalTime ? targetArrivalTime.getHours() : new Date().getHours();
  const isRushHour = (commuteHour >= 7 && commuteHour <= 10) || (commuteHour >= 16 && commuteHour <= 20);

  // Realistic urban city speed (~20 km/h rush hour, ~30 km/h normal city flow)
  const avgSpeedKmh = isRushHour ? 20 : 30;
  const baseMinutes = Math.max(5, Math.round((roadDistKm / avgSpeedKmh) * 60));
  const trafficDelay = isRushHour ? Math.max(6, Math.round(baseMinutes * 0.35)) : Math.max(2, Math.round(baseMinutes * 0.12));
  const trafficDuration = baseMinutes + trafficDelay;

  return {
    origin: origin.address || originQuery,
    destination: destDisplayName,
    distanceKm: roadDistKm,
    distanceMiles: Number((roadDistKm * 0.621371).toFixed(1)),
    durationMinutes: baseMinutes,
    durationInTrafficMinutes: trafficDuration,
    trafficDelayMinutes: trafficDelay,
    trafficCondition: isRushHour ? 'HEAVY' : 'MODERATE',
    routeSummary: isRushHour ? 'Urban Arterial Corridor (Rush Hour Flow)' : 'City Route & Ring Road',
  };
};
