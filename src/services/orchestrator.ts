import { CalendarEvent, Coordinates, ScheduledDeparturePlan, UserProfile, DepartureBreakdown, CommuteMode } from '../types';
import { geocodeAddress } from './location';
import { fetchWeatherData } from './weather';
import { fetchRouteAndTrafficInfo } from './googleMaps';
import { analyzeEventDepartureWithGemini } from './gemini';
import { scheduleDepartureNotification } from './notifications';
import { recordDepartureAlert } from './supabase';
import { getStoredSettings } from './storage';
import { getUserAveragePrepTime } from './tripHistory';

/**
 * Executes full orchestration pipeline for an upcoming event:
 * Phone Location -> Google Maps Live Traffic -> Weather & Rain Detection -> Deterministic Commute Math -> Gemini AI Reasoning -> Advance Notification Scheduling
 */
export const orchestrateDeparturePlan = async (
  event: CalendarEvent,
  currentLocation: Coordinates,
  user: UserProfile,
  commuteMode: CommuteMode = 'car'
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

  // Target event/trip arrival time
  const eventDate = new Date(event.start);

  // 2. Fetch destination future weather forecast & historical risk for target scheduled time
  const weather = await fetchWeatherData(destinationLat, destinationLon, destinationAddress, eventDate);

  // 3. Fetch Google Maps route & day-of-week historical traffic model (aware of target arrival hour and commute mode)
  const traffic = await fetchRouteAndTrafficInfo(currentLocation, destCoords || destinationAddress, eventDate, commuteMode);

  // 4. Exact Mathematical Commute & Departure Calculation
  const arrivalMs = eventDate.getTime();
  const transitMinutes = Math.max(commuteMode === 'walking' ? 3 : 5, traffic.durationInTrafficMinutes || 15);

  let rainBufferMinutes = 0;
  if (weather.hasRain) {
    if (weather.rainIntensityMm && weather.rainIntensityMm > 3) {
      rainBufferMinutes = 20; // Heavy storm / waterlogging risk in Dhaka
    } else if (weather.rainIntensityMm && weather.rainIntensityMm > 1) {
      rainBufferMinutes = 15; // Moderate rain
    } else {
      rainBufferMinutes = 10; // Light rain / passing showers
    }
  } else if (weather.precipitationProbability >= 60) {
    rainBufferMinutes = 12; // High probability of forecasted rain
  } else if (weather.precipitationProbability >= 35) {
    rainBufferMinutes = 6; // Moderate probability of rain
  }

  // If riding motorcycle in rain, add safety speed buffer (+5m for wet roads/raincoat)
  if (commuteMode === 'motorcycle' && (weather.hasRain || weather.precipitationProbability >= 50)) {
    rainBufferMinutes += 5;
  }

  const settings = await getStoredSettings();
  const cushionBufferMinutes =
    typeof settings.advanceNoticeBufferMinutes === 'number' && settings.advanceNoticeBufferMinutes > 0
      ? settings.advanceNoticeBufferMinutes
      : 10;

  // Personalized At-Home Preparation Buffer (Calculated dynamically from user's history)
  const userPrepMinutes = await getUserAveragePrepTime(user.id);

  // Total lead time = on-road transit + rain delay + arrival cushion + morning home prep!
  const totalLeadMinutes = transitMinutes + rainBufferMinutes + cushionBufferMinutes + userPrepMinutes;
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
    userPrepMinutes,
    totalLeadMinutes,
    commuteMode,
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
    commuteMode,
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
