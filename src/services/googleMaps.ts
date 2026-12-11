import { Coordinates, TrafficRouteInfo, CommuteMode } from '../types';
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
 * Computes historical traffic profile specifically for Dhaka / Bangladesh urban transit
 * Accounts for Bangladesh workweek (Sun-Thu) vs weekend (Fri-Sat)
 */
const getDhakaTrafficCongestionProfile = (
  dateTime: Date
): {
  congestionRatio: number;
  condition: 'LIGHT' | 'MODERATE' | 'HEAVY' | 'SEVERE';
  patternName: string;
} => {
  const day = dateTime.getDay(); // 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat
  const hour = dateTime.getHours();
  const minutes = dateTime.getMinutes();
  const decimalHour = hour + minutes / 60;

  // Friday: Juma Day & Weekend in Bangladesh
  if (day === 5) {
    if (decimalHour >= 13 && decimalHour <= 15) {
      return {
        congestionRatio: 1.25,
        condition: 'MODERATE',
        patternName: 'Dhaka Friday Juma Congestion (1:00–3:00 PM)',
      };
    }
    if (decimalHour >= 16 && decimalHour <= 21) {
      return {
        congestionRatio: 1.35,
        condition: 'MODERATE',
        patternName: 'Dhaka Friday Evening Weekend Flow (4:00–9:00 PM)',
      };
    }
    return {
      congestionRatio: 0.85,
      condition: 'LIGHT',
      patternName: 'Dhaka Friday Morning Weekend (Light Traffic)',
    };
  }

  // Saturday: Semi-Weekend in Bangladesh
  if (day === 6) {
    if (decimalHour >= 11 && decimalHour <= 20) {
      return {
        congestionRatio: 1.25,
        condition: 'MODERATE',
        patternName: 'Dhaka Saturday Commercial Flow (11:00 AM–8:00 PM)',
      };
    }
    return {
      congestionRatio: 0.95,
      condition: 'LIGHT',
      patternName: 'Dhaka Saturday Morning (Moderate Flow)',
    };
  }

  // Sunday to Thursday: Official Work & University Days in Bangladesh
  // 1. Morning Office & University Peak (7:30 AM – 10:30 AM)
  if (decimalHour >= 7.5 && decimalHour <= 10.5) {
    return {
      congestionRatio: 1.65,
      condition: 'HEAVY',
      patternName: 'Dhaka Weekday Morning Office/University Peak (7:30–10:30 AM)',
    };
  }

  // 2. Midday Flow (11:00 AM – 3:30 PM)
  if (decimalHour > 10.5 && decimalHour < 16.5) {
    return {
      congestionRatio: 1.2,
      condition: 'MODERATE',
      patternName: 'Dhaka Weekday Midday Flow (11:00 AM–4:00 PM)',
    };
  }

  // 3. Evening Office Return Peak (4:30 PM – 8:30 PM)
  if (decimalHour >= 16.5 && decimalHour <= 20.5) {
    return {
      congestionRatio: 1.7,
      condition: 'SEVERE',
      patternName: 'Dhaka Weekday Evening Return Rush (4:30–8:30 PM)',
    };
  }

  // 4. Night & Off-Peak
  return {
    congestionRatio: 0.9,
    condition: 'LIGHT',
    patternName: 'Dhaka Night / Early Morning Free Flow',
  };
};

/**
 * Fetches route distance, standard duration, and predictive/historical traffic duration
 */
export const fetchRouteAndTrafficInfo = async (
  origin: Coordinates,
  destination: Coordinates | string,
  targetArrivalTime?: Date,
  commuteMode: CommuteMode = 'car'
): Promise<TrafficRouteInfo> => {
  const settings = await getStoredSettings();
  const scheduleTime = targetArrivalTime || new Date();
  const isFuture = scheduleTime.getTime() > Date.now() + 15 * 60 * 1000;
  const dhakaProfile = getDhakaTrafficCongestionProfile(scheduleTime);

  let resolvedDestCoords: Coordinates | null = null;
  if (typeof destination !== 'string') {
    resolvedDestCoords = destination;
  } else {
    try {
      resolvedDestCoords = await geocodeAddress(destination);
    } catch {}
  }

  const destLat = resolvedDestCoords?.latitude ?? (origin.latitude + 0.04);
  const destLon = resolvedDestCoords?.longitude ?? (origin.longitude + 0.03);

  const originQuery = `${origin.latitude},${origin.longitude}`;
  const destQuery = `${destLat},${destLon}`;
  const destDisplayName = typeof destination === 'string' ? destination : destination.address || 'Destination';

  // Determine Google Routes API travel mode
  let googleTravelMode = 'DRIVE';
  if (commuteMode === 'motorcycle') {
    googleTravelMode = 'TWO_WHEELER';
  } else if (commuteMode === 'transit') {
    googleTravelMode = 'TRANSIT';
  } else if (commuteMode === 'walking') {
    googleTravelMode = 'WALK';
  }

  // 1. Google Routes API v2 (Supports future departureTime with historical models)
  if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
    try {
      const routesUrl = 'https://routes.googleapis.com/directions/v2:computeRoutes';
      const requestBody: any = {
        origin: { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } },
        destination: { location: { latLng: { latitude: destLat, longitude: destLon } } },
        travelMode: googleTravelMode,
      };

      if (googleTravelMode === 'DRIVE' || googleTravelMode === 'TWO_WHEELER') {
        requestBody.routingPreference = 'TRAFFIC_AWARE';
      }

      // Pass future target time to trigger Google's day-of-week historical traffic model
      if (isFuture) {
        requestBody.departureTime = scheduleTime.toISOString();
      }

      const routesRes = await fetch(routesUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': settings.googleMapsApiKey,
          'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.description',
        },
        body: JSON.stringify(requestBody),
      });

      if (routesRes.ok) {
        const routesData = await routesRes.json();
        const route = routesData.routes?.[0];
        if (route) {
          const distKm = (route.distanceMeters || 0) / 1000;
          const trafficDurationSec = parseInt((route.duration || '0s').replace('s', ''), 10) || 0;
          const staticDurationSec =
            parseInt((route.staticDuration || route.duration || '0s').replace('s', ''), 10) ||
            trafficDurationSec;

          const durationMins = Math.round(staticDurationSec / 60);
          const trafficMins = Math.round(trafficDurationSec / 60);
          const delayMins = Math.max(0, trafficMins - durationMins);

          let condition: TrafficRouteInfo['trafficCondition'] = dhakaProfile.condition;
          if (commuteMode === 'walking') {
            condition = 'LIGHT';
          } else if (delayMins > 20) {
            condition = 'SEVERE';
          } else if (delayMins > 10) {
            condition = 'HEAVY';
          } else if (delayMins > 4) {
            condition = 'MODERATE';
          } else if (delayMins <= 4 && !isFuture) {
            condition = 'LIGHT';
          }

          return {
            origin: origin.address || originQuery,
            destination: destDisplayName,
            distanceKm: Number(distKm.toFixed(1)),
            distanceMiles: Number((distKm * 0.621371).toFixed(1)),
            durationMinutes: durationMins,
            durationInTrafficMinutes: trafficMins,
            trafficDelayMinutes: delayMins,
            trafficCondition: condition,
            routeSummary: route.description || (commuteMode === 'motorcycle' ? 'Via Motorcycle Filtering Route' : 'Via Primary Urban Arterial'),
            isHistoricalPrediction: isFuture,
            dayOfWeekPattern: dhakaProfile.patternName,
            historicalCongestionRatio: dhakaProfile.congestionRatio,
            trafficDataSource: isFuture
              ? `Google Routes API (Day-of-Week Historical ${commuteMode} Model)`
              : `Google Routes API (Live ${commuteMode} Traffic)`,
            commuteMode,
          };
        }
      }
    } catch (e) {
      console.warn('Routes API call failed, falling back:', e);
    }

    // Google Directions API fallback
    try {
      const departureParam = isFuture
        ? Math.round(scheduleTime.getTime() / 1000)
        : 'now';
      const dirMode = commuteMode === 'transit' ? 'transit' : commuteMode === 'walking' ? 'walking' : 'driving';
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(
        originQuery
      )}&destination=${encodeURIComponent(
        destQuery
      )}&mode=${dirMode}&departure_time=${departureParam}&traffic_model=best_guess&key=${encodeURIComponent(
        settings.googleMapsApiKey
      )}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes?.[0]?.legs?.[0]) {
          const leg = data.routes[0].legs[0];
          const distKm = (leg.distance?.value || 0) / 1000;
          const durationMins = Math.round((leg.duration?.value || 0) / 60);
          const rawTrafficDurationMins = Math.round((leg.duration_in_traffic?.value || leg.duration?.value || 0) / 60);
          
          let trafficDurationMins = rawTrafficDurationMins;
          let delayMins = Math.max(0, trafficDurationMins - durationMins);

          // If motorcycle, apply urban filtering reduction to Directions API driving delay
          if (commuteMode === 'motorcycle') {
            delayMins = Math.round(delayMins * 0.55);
            trafficDurationMins = durationMins + delayMins;
          }

          return {
            origin: leg.start_address || originQuery,
            destination: destDisplayName,
            distanceKm: Number(distKm.toFixed(1)),
            distanceMiles: Number((distKm * 0.621371).toFixed(1)),
            durationMinutes: durationMins,
            durationInTrafficMinutes: trafficDurationMins,
            trafficDelayMinutes: delayMins,
            trafficCondition: commuteMode === 'walking' ? 'LIGHT' : dhakaProfile.condition,
            routeSummary: data.routes[0].summary || 'Via Primary Arterial',
            isHistoricalPrediction: isFuture,
            dayOfWeekPattern: dhakaProfile.patternName,
            historicalCongestionRatio: dhakaProfile.congestionRatio,
            trafficDataSource: `Google Directions API (${commuteMode} Model)`,
            commuteMode,
          };
        }
      }
    } catch {}
  }

  // 2. Dhaka Empirical Urban Traffic Model (Reliable Fallback)
  const rawDistKm = calculateHaversineKm(origin.latitude, origin.longitude, destLat, destLon);
  const roadDistKm = Math.max(2.2, Number((rawDistKm * 1.38).toFixed(1))); // Road detour factor in Dhaka

  // Mode-specific empirical speeds and traffic delay calculation
  if (commuteMode === 'walking') {
    // Pedestrian pace (~4.8 km/h), zero vehicular traffic delay
    const walkMinutes = Math.max(5, Math.round((roadDistKm / 4.8) * 60));
    return {
      origin: origin.address || originQuery,
      destination: destDisplayName,
      distanceKm: roadDistKm,
      distanceMiles: Number((roadDistKm * 0.621371).toFixed(1)),
      durationMinutes: walkMinutes,
      durationInTrafficMinutes: walkMinutes,
      trafficDelayMinutes: 0,
      trafficCondition: 'LIGHT',
      routeSummary: 'Urban Pedestrian / Walking Route',
      isHistoricalPrediction: isFuture,
      dayOfWeekPattern: 'Walking Pace (4.8 km/h)',
      historicalCongestionRatio: 1.0,
      trafficDataSource: 'Urban Pedestrian Model (Zero Traffic Jam)',
      commuteMode: 'walking',
    };
  }

  if (commuteMode === 'motorcycle') {
    // Motorbikes cruise at ~32 km/h free-flow and filter through jams (45% delay reduction)
    const bikeBaseMinutes = Math.max(5, Math.round((roadDistKm / 32) * 60));
    const carTrafficMins = Math.round(bikeBaseMinutes * dhakaProfile.congestionRatio);
    const carDelay = Math.max(0, carTrafficMins - bikeBaseMinutes);
    const bikeTrafficDelay = Math.round(carDelay * 0.55); // Weaves through jams
    const bikeTotalMins = bikeBaseMinutes + bikeTrafficDelay;

    let bikeCondition: TrafficRouteInfo['trafficCondition'] = dhakaProfile.condition;
    if (bikeTrafficDelay <= 5) bikeCondition = 'LIGHT';
    else if (bikeTrafficDelay <= 12) bikeCondition = 'MODERATE';
    else bikeCondition = 'HEAVY';

    return {
      origin: origin.address || originQuery,
      destination: destDisplayName,
      distanceKm: roadDistKm,
      distanceMiles: Number((roadDistKm * 0.621371).toFixed(1)),
      durationMinutes: bikeBaseMinutes,
      durationInTrafficMinutes: bikeTotalMins,
      trafficDelayMinutes: bikeTrafficDelay,
      trafficCondition: bikeCondition,
      routeSummary: `${dhakaProfile.patternName} (Bike Traffic Filtering)`,
      isHistoricalPrediction: isFuture,
      dayOfWeekPattern: dhakaProfile.patternName,
      historicalCongestionRatio: dhakaProfile.congestionRatio,
      trafficDataSource: 'Dhaka Motorcycle Filtering Model (Congestion Bypass)',
      commuteMode: 'motorcycle',
    };
  }

  if (commuteMode === 'transit') {
    // Public Bus & Metro: ~22 km/h average with stop overhead and +6 min boarding cushion
    const transitBaseMinutes = Math.max(8, Math.round((roadDistKm / 22) * 60));
    const transitDelay = Math.round(Math.max(0, (transitBaseMinutes * (dhakaProfile.congestionRatio - 1)) * 0.75) + 6);
    const transitTotalMins = transitBaseMinutes + transitDelay;

    return {
      origin: origin.address || originQuery,
      destination: destDisplayName,
      distanceKm: roadDistKm,
      distanceMiles: Number((roadDistKm * 0.621371).toFixed(1)),
      durationMinutes: transitBaseMinutes,
      durationInTrafficMinutes: transitTotalMins,
      trafficDelayMinutes: transitDelay,
      trafficCondition: dhakaProfile.condition,
      routeSummary: `${dhakaProfile.patternName} (Bus / Metro Line 6)`,
      isHistoricalPrediction: isFuture,
      dayOfWeekPattern: dhakaProfile.patternName,
      historicalCongestionRatio: dhakaProfile.congestionRatio,
      trafficDataSource: 'Dhaka Public Transit & MRT Schedule Model',
      commuteMode: 'transit',
    };
  }

  // DEFAULT 'car' (100% UNTOUCHED BASELINE)
  // Free-flow city baseline speed: ~30 km/h
  const baseMinutes = Math.max(6, Math.round((roadDistKm / 30) * 60));
  const trafficMins = Math.round(baseMinutes * dhakaProfile.congestionRatio);
  const trafficDelay = Math.max(0, trafficMins - baseMinutes);

  return {
    origin: origin.address || originQuery,
    destination: destDisplayName,
    distanceKm: roadDistKm,
    distanceMiles: Number((roadDistKm * 0.621371).toFixed(1)),
    durationMinutes: baseMinutes,
    durationInTrafficMinutes: trafficMins,
    trafficDelayMinutes: trafficDelay,
    trafficCondition: dhakaProfile.condition,
    routeSummary: `${dhakaProfile.patternName}`,
    isHistoricalPrediction: isFuture,
    dayOfWeekPattern: dhakaProfile.patternName,
    historicalCongestionRatio: dhakaProfile.congestionRatio,
    trafficDataSource: 'Dhaka Metropolitan Urban Traffic Congestion Model',
    commuteMode: 'car',
  };
};
