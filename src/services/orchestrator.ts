import { CalendarEvent, Coordinates, ScheduledDeparturePlan, UserProfile } from '../types';
import { geocodeAddress } from './location';
import { fetchWeatherData } from './weather';
import { fetchRouteAndTrafficInfo } from './googleMaps';
import { analyzeEventDepartureWithGemini } from './gemini';
import { scheduleDepartureNotification } from './notifications';
import { recordDepartureAlert } from './supabase';

/**
 * Executes full orchestration pipeline for an upcoming event:
 * Phone Location -> Google Maps Live Traffic -> Weather & Rain Detection -> Gemini AI Reasoning -> Advance Notification Scheduling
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

  const destinationLat = destCoords?.latitude ?? (currentLocation.latitude + 0.05);
  const destinationLon = destCoords?.longitude ?? (currentLocation.longitude + 0.04);

  // 2. Fetch destination weather & check for rain
  const weather = await fetchWeatherData(destinationLat, destinationLon, destinationAddress);

  // 3. Fetch Google Maps live route & traffic congestion
  const traffic = await fetchRouteAndTrafficInfo(currentLocation, destCoords || destinationAddress);

  // 4. Run Gemini AI Context Analysis
  const originLabel = currentLocation.address || `${currentLocation.latitude.toFixed(3)}, ${currentLocation.longitude.toFixed(3)}`;
  const analysis = await analyzeEventDepartureWithGemini(event, originLabel, weather, traffic);

  // 5. Construct departure plan
  const eventDateMs = new Date(event.start).getTime();
  const fallbackLeadMinutes = (traffic.durationInTrafficMinutes || 20) + (analysis.advanceNoticeMinutes || 15);
  const fallbackDepartureMs = !isNaN(eventDateMs)
    ? eventDateMs - fallbackLeadMinutes * 60 * 1000
    : Date.now() + 30 * 60 * 1000;

  const depTimeMs = analysis.recommendedDepartureTime
    ? new Date(analysis.recommendedDepartureTime).getTime()
    : NaN;
  const validDepartureMs = !isNaN(depTimeMs) ? depTimeMs : fallbackDepartureMs;
  const validDepartureTime = new Date(validDepartureMs).toISOString();

  const bufferMinutes =
    typeof analysis.advanceNoticeMinutes === 'number' && !isNaN(analysis.advanceNoticeMinutes)
      ? analysis.advanceNoticeMinutes
      : 15;

  const alertNotificationTime = new Date(validDepartureMs - bufferMinutes * 60 * 1000).toISOString();

  const plan: ScheduledDeparturePlan = {
    id: `plan-${event.id}-${Date.now()}`,
    eventId: event.id,
    eventTitle: event.title,
    destination: destinationAddress,
    eventStartTime: event.start,
    calculatedDepartureTime: validDepartureTime,
    alertNotificationTime,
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
