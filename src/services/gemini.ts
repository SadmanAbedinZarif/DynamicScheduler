import { CalendarEvent, WeatherCondition, TrafficRouteInfo, GeminiContextAnalysis } from '../types';
import { getStoredSettings } from './storage';

/**
 * Generate welcoming message from Gemini AI upon user login
 */
export const generateGeminiWelcomeGreeting = async (
  userName: string,
  upcomingEvents: CalendarEvent[]
): Promise<string> => {
  const settings = await getStoredSettings();
  const nextEvent = upcomingEvents[0];
  const eventCount = upcomingEvents.length;

  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    try {
      const prompt = `You are a sophisticated personal AI executive scheduler assistant named DynamicScheduler.
A user named "${userName}" has just logged into the app.
Current time: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
Upcoming events count today: ${eventCount}.
${
  nextEvent
    ? `Next event: "${nextEvent.title}" at ${new Date(nextEvent.start).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })} located at "${nextEvent.location}".`
    : 'No immediate events scheduled for the rest of today.'
}
Generate an ultra-concise (2-3 sentences), warm, professional, context-aware welcome greeting. Mention that you are actively scanning their Google Calendar, live phone location, traffic congestion, and weather for adverse conditions like rain so they never arrive late.`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': settings.geminiApiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 200, temperature: 0.7 },
          }),
        }
      );

      if (response.ok) {
        const json = await response.json();
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 0) {
          return text.trim();
        }
      }
    } catch (err) {
      console.warn('Gemini AI greeting request failed, using local model:', err);
    }
  }

  // Realistic intelligent fallback
  if (nextEvent) {
    const timeStr = new Date(nextEvent.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `Welcome back, ${userName}! I've analyzed your Google Calendar: you have ${eventCount} upcoming events today. Your next destination is "${nextEvent.title}" at ${timeStr}. I'm continuously monitoring your live GPS coordinates, weather forecasts, and route traffic to notify you at the ideal advance time.`;
  }

  return `Welcome, ${userName}! Your Google Calendar is connected and all systems are operational. I'm actively monitoring your route conditions, weather, and traffic to ensure you depart on time.`;
};

/**
 * Perform comprehensive context-aware departure time analysis using Gemini AI
 */
export const analyzeEventDepartureWithGemini = async (
  event: CalendarEvent,
  userLocation: string,
  weather: WeatherCondition,
  traffic: TrafficRouteInfo
): Promise<GeminiContextAnalysis> => {
  const settings = await getStoredSettings();
  const eventDate = new Date(event.start);
  const now = new Date();

  // Baseline algorithmic calculation
  let dynamicBufferMinutes = settings.advanceNoticeBufferMinutes || 15;
  const reasons: string[] = [];

  if (weather.hasRain) {
    const extraRainBuffer = weather.rainIntensityMm && weather.rainIntensityMm > 3 ? 15 : 10;
    dynamicBufferMinutes += extraRainBuffer;
    reasons.push(`Rain detected (${weather.condition}, ${weather.precipitationProbability}% precipitation probability) - added +${extraRainBuffer}m buffer`);
  }

  if (traffic.trafficDelayMinutes > 0) {
    reasons.push(`Live traffic delay (+${traffic.trafficDelayMinutes}m) detected along ${traffic.routeSummary}`);
  }

  // Total transit required = traffic duration + buffer
  const totalLeadMinutes = traffic.durationInTrafficMinutes + dynamicBufferMinutes;
  const recommendedDepartureDate = new Date(eventDate.getTime() - totalLeadMinutes * 60 * 1000);

  // If user has Gemini API key, use Gemini for human-level contextual reasoning
  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    try {
      const prompt = `You are an AI Departure & Commute Intelligence engine.
Calculate context-aware advance departure advice for this upcoming calendar event.

DATA:
- Event: "${event.title}"
- Event Scheduled Start: ${eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
- Destination: "${event.location || 'Destination'}"
- Origin: "${userLocation}"
- Transit Distance: ${traffic.distanceKm} km (${traffic.distanceMiles} miles)
- Baseline Travel Duration: ${traffic.durationMinutes} mins
- Current Duration in Live Traffic: ${traffic.durationInTrafficMinutes} mins (Traffic delay: ${traffic.trafficDelayMinutes} mins, Condition: ${traffic.trafficCondition})
- Weather Condition: ${weather.condition}, Temp: ${weather.temperatureC}°C
- Rain Status: ${weather.hasRain ? 'YES (Active or high likelihood rain)' : 'NO rain'}
- Precipitation Probability: ${weather.precipitationProbability}%

RETURN A STRICT VALID JSON OBJECT WITH THESE KEYS ONLY (no markdown fences, no extra text):
{
  "welcomeGreeting": "short line for this trip",
  "eventSummary": "${event.title}",
  "recommendedDepartureTime": "${recommendedDepartureDate.toISOString()}",
  "advanceNoticeMinutes": ${dynamicBufferMinutes},
  "departureBufferMinutes": ${dynamicBufferMinutes},
  "urgencyLevel": "${traffic.trafficCondition === 'SEVERE' || weather.hasRain ? 'HIGH' : 'MEDIUM'}",
  "reasons": [
    ${reasons.map((r) => `"${r}"`).join(', ')}
  ],
  "contextAwareExplanation": "Write 2 clear sentences explaining explicitly to the user why they should depart at this specific time, specifically citing rain, traffic, or road conditions if applicable.",
  "notificationTitle": "Time to Depart for ${event.title.replace(/"/g, '')}",
  "notificationBody": "Contextual alert explaining departure time and why."
}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': settings.geminiApiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
            },
          }),
        }
      );

      if (response.ok) {
        const json = await response.json();
        const rawJsonText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawJsonText) {
          const parsed = JSON.parse(rawJsonText);
          return {
            welcomeGreeting: parsed.welcomeGreeting || 'Smart Departure Advisory Ready',
            eventSummary: event.title,
            recommendedDepartureTime: parsed.recommendedDepartureTime || recommendedDepartureDate.toISOString(),
            advanceNoticeMinutes: parsed.advanceNoticeMinutes || dynamicBufferMinutes,
            departureBufferMinutes: parsed.departureBufferMinutes || dynamicBufferMinutes,
            urgencyLevel: parsed.urgencyLevel || (weather.hasRain ? 'HIGH' : 'MEDIUM'),
            reasons: Array.isArray(parsed.reasons) && parsed.reasons.length > 0 ? parsed.reasons : reasons,
            contextAwareExplanation: parsed.contextAwareExplanation,
            notificationTitle: parsed.notificationTitle || `Departure Alert: ${event.title}`,
            notificationBody: parsed.notificationBody || parsed.contextAwareExplanation,
          };
        }
      }
    } catch (e) {
      console.warn('Gemini API analysis failed, using high-fidelity local reasoning:', e);
    }
  }

  // High-fidelity algorithmic explanation
  const departureTimeStr = recommendedDepartureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const eventTimeStr = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let explanation = `Depart by ${departureTimeStr} to reach "${event.title}" comfortably by ${eventTimeStr}. `;
  if (weather.hasRain && traffic.trafficDelayMinutes > 5) {
    explanation += `You are departing ${dynamicBufferMinutes} mins early because ${weather.condition.toLowerCase()} and a ${traffic.trafficDelayMinutes}-minute live traffic delay on your route require ${traffic.durationInTrafficMinutes} mins of travel time.`;
  } else if (weather.hasRain) {
    explanation += `We added an advance rain buffer because precipitation (${weather.precipitationProbability}%) is reported along your route.`;
  } else if (traffic.trafficDelayMinutes > 5) {
    explanation += `We factored in a ${traffic.trafficDelayMinutes}-minute traffic slowdown along ${traffic.routeSummary}.`;
  } else {
    explanation += `Route is currently clear with standard ${traffic.durationInTrafficMinutes} min travel time.`;
  }

  return {
    welcomeGreeting: 'AI Route & Weather Advisory',
    eventSummary: event.title,
    recommendedDepartureTime: recommendedDepartureDate.toISOString(),
    advanceNoticeMinutes: dynamicBufferMinutes,
    departureBufferMinutes: dynamicBufferMinutes,
    urgencyLevel: weather.hasRain || traffic.trafficDelayMinutes > 10 ? 'HIGH' : 'MEDIUM',
    reasons: reasons.length > 0 ? reasons : ['Normal travel conditions', 'Standard arrival buffer'],
    contextAwareExplanation: explanation,
    notificationTitle: `⚠️ Depart by ${departureTimeStr} for ${event.title}`,
    notificationBody: explanation,
  };
};
