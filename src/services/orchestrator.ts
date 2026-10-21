import { CalendarEvent, Coordinates, ScheduledDeparturePlan, UserProfile, DepartureBreakdown } from '../types';
import { geocodeAddress } from './location';
import { fetchWeatherData } from './weather';
import { fetchRouteAndTrafficInfo } from './googleMaps';
import { analyzeEventDepartureWithGemini } from './gemini';
import { scheduleDepartureNotification } from './notifications';
import { recordDepartureAlert } from './supabase';
import { getStoredSettings } from './storage';

/**
 * Executes full orchestration pipeline for an upcoming event:
 * Phone Location -> Google Maps Live Traffic -> Weather & Rain Detection -> Deterministic Commute Math -> Gemini AI Reasoning -> Advance Notification Scheduling
 */
export const orchestrateDeparturePlan = async (
  event: CalendarEvent,
  currentLocation: Coordinates,
  user: UserProfile
): Promise<ScheduledDeparturePlan> => {
  const destinationAddress = event.location || 'Downtown Center';

  // 1. Resolve destination coordinates for weather and routing
  let destCoords: Coordinates | null = null;
  try {
    destCoords = await geocodeAddress(destinationAddress);
  } catch (e) {
    // Non-fatal
  }

  const destinationLat = destCoords?.latitude ?? (currentLocation.latitude + 0.04);
  const destinationLon = destCoords?.longitude ?? (currentLocation.longitude + 0.03);

  // 2. Fetch destination weather & check for rain
  const weather = await fetchWeatherData(destinationLat, destinationLon, destinationAddress);

  // 3. Fetch Google Maps live route & traffic congestion (aware of target arrival hour)
  const eventDate = new Date(event.start);
  const traffic = await fetchRouteAndTrafficInfo(currentLocation, destCoords || destinationAddress, eventDate);

  // 4. Exact Mathematical Commute & Departure Calculation
  const arrivalMs = eventDate.getTime();
  const transitMinutes = Math.max(5, traffic.durationInTrafficMinutes || 15);

  let rainBufferMinutes = 0;
  if (weather.hasRain) {
    rainBufferMinutes = weather.rainIntensityMm && weather.rainIntensityMm > 3 ? 15 : 10;
  } else if (weather.precipitationProbability >= 60) {
    rainBufferMinutes = 10;
  }

  const settings = await getStoredSettings();
  const cushionBufferMinutes =
    typeof settings.advanceNoticeBufferMinutes === 'number' && settings.advanceNoticeBufferMinutes > 0
      ? settings.advanceNoticeBufferMinutes
      : 10;

  const totalLeadMinutes = transitMinutes + rainBufferMinutes + cushionBufferMinutes;
  const departureMs = !isNaN(arrivalMs)
    ? arrivalMs - totalLeadMinutes * 60 * 1000
    : Date.now() + 30 * 60 * 1000;

  const departureDate = new Date(departureMs);
  const calculatedDepartureTime = departureDate.toISOString();
  const alertNotificationTime = new Date(departureMs - cushionBufferMinutes * 60 * 1000).toISOString();

  const breakdown: DepartureBreakdown = {
    transitMinutes,
    rainBufferMinutes,
    cushionBufferMinutes,
    totalLeadMinutes,
  };

  // 5. Generate human context explanation via Gemini AI
  const originLabel = currentLocation.address || `${currentLocation.latitude.toFixed(3)}, ${currentLocation.longitude.toFixed(3)}`;
  const analysis = await analyzeEventDepartureWithGemini(
    event,
    originLabel,
    weather,
    traffic,
    departureDate,
    breakdown
  );

  const plan: ScheduledDeparturePlan = {
    id: `plan-${event.id}-${Date.now()}`,
    eventId: event.id,
    eventTitle: event.title,
    destination: destinationAddress,
    eventStartTime: event.start,
    calculatedDepartureTime,
    alertNotificationTime,
    breakdown,
    analysis,
    weather,
    traffic,
    isScheduled: false,
  };

  // 6. Schedule Android notification
  try {
    const notificationId = await scheduleDepartureNotification(plan);
    if (notificationId) {
      plan.isScheduled = true;
      plan.notificationId = notificationId;
    }
  } catch (notifErr) {
    console.warn('Could not schedule local notification:', notifErr);
  }

  // 7. Persist to Supabase database
  try {
    await recordDepartureAlert(plan, user.id);
  } catch (dbErr) {
    console.warn('Supabase DB persistence error:', dbErr);
  }

  return plan;
};
