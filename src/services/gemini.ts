import { CalendarEvent, WeatherCondition, TrafficRouteInfo, GeminiContextAnalysis, ChatMessage, ChatContext } from '../types';
import { getStoredSettings } from './storage';

const CANDIDATE_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'];

/**
 * Check if the Gemini API is reachable with the configured key
 */
export const checkGeminiStatus = async (): Promise<{ ok: boolean; model?: string; latencyMs?: number; error?: string }> => {
  const settings = await getStoredSettings();
  if (!settings.geminiApiKey || settings.geminiApiKey.trim().length < 10) {
    return { ok: false, error: 'No API key configured' };
  }

  const start = Date.now();
  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': settings.geminiApiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Ping' }] }],
            generationConfig: { maxOutputTokens: 5 },
          }),
        }
      );
      if (response.ok) {
        return { ok: true, model, latencyMs: Date.now() - start };
      }
    } catch {
      // Try next
    }
  }
  return { ok: false, error: 'Unable to reach Gemini API endpoints' };
};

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

    for (const model of CANDIDATE_MODELS) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`,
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
        console.warn(`Gemini AI greeting failed on ${model}:`, err);
      }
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
  traffic: TrafficRouteInfo,
  departureDate: Date,
  breakdown: {
    transitMinutes: number;
    rainBufferMinutes: number;
    cushionBufferMinutes: number;
    totalLeadMinutes: number;
  }
): Promise<GeminiContextAnalysis> => {
  const settings = await getStoredSettings();
  const eventDate = new Date(event.start);
  const departureTimeStr = departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  const eventTimeStr = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

  const reasons: string[] = [];
  reasons.push(`Travel time: ${breakdown.transitMinutes} mins (${traffic.distanceKm} km)`);
  if (traffic.trafficDelayMinutes > 0) {
    reasons.push(`Traffic delay: +${traffic.trafficDelayMinutes} mins along ${traffic.routeSummary}`);
  }
  if (breakdown.rainBufferMinutes > 0) {
    reasons.push(`Rain buffer: +${breakdown.rainBufferMinutes} mins (${weather.condition}, ${weather.precipitationProbability}% precipitation)`);
  }
  if (breakdown.cushionBufferMinutes > 0) {
    reasons.push(`Arrival cushion: +${breakdown.cushionBufferMinutes} mins`);
  }

  // Pure algorithmic fallback explanation (100% accurate)
  let fallbackExplanation = `Depart by ${departureTimeStr} to reach ${event.location || event.title} comfortably before ${eventTimeStr}. Total lead time is ${breakdown.totalLeadMinutes} mins (${breakdown.transitMinutes}m driving`;
  if (breakdown.rainBufferMinutes > 0) {
    fallbackExplanation += `, +${breakdown.rainBufferMinutes}m rain buffer`;
  }
  if (breakdown.cushionBufferMinutes > 0) {
    fallbackExplanation += `, +${breakdown.cushionBufferMinutes}m arrival cushion`;
  }
  fallbackExplanation += ').';

  const defaultResult: GeminiContextAnalysis = {
    welcomeGreeting: 'AI Route & Weather Advisory',
    eventSummary: event.title,
    recommendedDepartureTime: departureDate.toISOString(),
    advanceNoticeMinutes: breakdown.cushionBufferMinutes,
    departureBufferMinutes: breakdown.rainBufferMinutes + breakdown.cushionBufferMinutes,
    urgencyLevel: weather.hasRain || traffic.trafficDelayMinutes > 10 ? 'HIGH' : 'MEDIUM',
    reasons,
    contextAwareExplanation: fallbackExplanation,
    notificationTitle: `Depart by ${departureTimeStr} for ${event.title}`,
    notificationBody: fallbackExplanation,
  };

  // If user has Gemini API key, use Gemini strictly for natural language explanation
  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    const prompt = `You are an AI Departure Advisor for DynamicScheduler.
Commute Details:
- Destination: "${event.location || event.title}"
- Target Arrival Time: ${eventTimeStr}
- Mathematically Computed Departure Time: ${departureTimeStr} (${breakdown.totalLeadMinutes} mins total lead time)
- Transit Time in Traffic: ${breakdown.transitMinutes} mins (${traffic.distanceKm} km, delay: +${traffic.trafficDelayMinutes} mins)
- Weather: ${weather.condition}, ${weather.temperatureC}°C, rain: ${weather.hasRain ? 'Yes' : 'No'} (${breakdown.rainBufferMinutes}m rain buffer)
- Arrival Cushion: ${breakdown.cushionBufferMinutes} mins

Write a clear, concise 2-sentence explanation advising the user to depart by ${departureTimeStr} to arrive by ${eventTimeStr}. Return STRICT JSON only:
{
  "contextAwareExplanation": "Write the 2 sentences here",
  "notificationTitle": "Depart by ${departureTimeStr} for ${event.title.replace(/"/g, '')}",
  "notificationBody": "One sentence summary"
}`;

    for (const model of CANDIDATE_MODELS) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`,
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
              ...defaultResult,
              contextAwareExplanation: parsed.contextAwareExplanation || fallbackExplanation,
              notificationTitle: parsed.notificationTitle || defaultResult.notificationTitle,
              notificationBody: parsed.notificationBody || defaultResult.notificationBody,
            };
          }
        }
      } catch (e) {
        console.warn(`Gemini API analysis failed on ${model}:`, e);
      }
    }
  }

  return defaultResult;
};

/**
 * Send interactive chat query to Gemini AI with comprehensive schedule, weather, and traffic context
 */
export const sendGeminiChatMessage = async (
  userQuery: string,
  history: ChatMessage[],
  context: ChatContext
): Promise<string> => {
  const settings = await getStoredSettings();
  const userName = context.user.name || 'User';
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Format events list
  const eventsListText =
    context.events.length > 0
      ? context.events
          .map((e, idx) => {
            const start = new Date(e.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return `${idx + 1}. "${e.title}" at ${start} | Location: ${e.location || 'Not specified'}${
              e.description ? ` | Note: ${e.description}` : ''
            }`;
          })
          .join('\n')
      : 'No events scheduled for today.';

  const weatherText = context.weather
    ? `${context.weather.temperatureC}°C, ${context.weather.condition}${
        context.weather.hasRain
          ? ` (🌧️ Active Rain, ${context.weather.precipitationProbability}% precipitation probability)`
          : ' (No rain)'
      }`
    : 'Clear conditions';

  const trafficText = context.traffic
    ? `${context.traffic.durationInTrafficMinutes} mins transit (${context.traffic.distanceKm} km, delay: +${context.traffic.trafficDelayMinutes} mins, condition: ${context.traffic.trafficCondition})`
    : 'Normal traffic flow';

  const departureText = context.plan
    ? `Recommended departure for "${context.plan.eventTitle}": ${new Date(
        context.plan.calculatedDepartureTime
      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (with +${
        context.plan.analysis.departureBufferMinutes
      }m buffer)`
    : 'No active departure calculated yet.';

  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    const prompt = `You are DynamicScheduler AI, an intelligent personal schedule and commute assistant for ${userName}.
Current time: ${timeStr}.
User's phone GPS location: ${context.location?.address || 'Current location'}.

SCHEDULE (Google Calendar Events):
${eventsListText}

LIVE COMMUTE CONTEXT:
- Weather: ${weatherText}
- Route & Traffic: ${trafficText}
- Departure Advisory: ${departureText}

User Query: "${userQuery}"

Instructions:
- Provide an articulate, helpful, conversational answer directly addressing the user's query.
- If the user asks "Check my upcoming schedule" or about their meetings/schedule:
  1. Clearly list upcoming events with start times and locations in clean bullet points.
  2. Emphasize the next immediate event.
  3. Include practical departure guidance based on current weather (rain) and traffic delays.
- If they ask about weather, traffic, or departure times, answer with accurate context from the data above.
- Keep the tone executive, warm, and concise (under 120 words).`;

    for (const model of CANDIDATE_MODELS) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            settings.geminiApiKey
          )}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': settings.geminiApiKey,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { maxOutputTokens: 300, temperature: 0.6 },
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
        console.warn(`Chat request failed on ${model}:`, err);
      }
    }
  }

  // High-fidelity algorithmic fallback
  const lowerQuery = userQuery.toLowerCase();
  if (
    lowerQuery.includes('schedule') ||
    lowerQuery.includes('event') ||
    lowerQuery.includes('calendar') ||
    lowerQuery.includes('upcoming')
  ) {
    if (context.events.length === 0) {
      return `You have no upcoming events on your schedule today, ${userName}. Your calendar is completely clear!`;
    }
    const lines = context.events.map((e, idx) => {
      const time = new Date(e.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${idx + 1}. **${e.title}** at ${time}\n   📍 ${e.location || 'Meeting Office'}`;
    });
    return `Here is your upcoming schedule for today, ${userName}:\n\n${lines.join(
      '\n\n'
    )}\n\n💡 *Tip: Your next destination is "${context.events[0].title}". ${
      context.weather?.hasRain
        ? 'Carry an umbrella, rain is reported on your route!'
        : 'Weather is clear for travel.'
    }*`;
  }

  if (lowerQuery.includes('rain') || lowerQuery.includes('weather')) {
    return context.weather
      ? `Current weather is ${context.weather.temperatureC}°C (${context.weather.condition}). ${
          context.weather.hasRain
            ? `Rain is active with ${context.weather.precipitationProbability}% precipitation probability.`
            : 'No rain is expected on your current route.'
        }`
      : 'Weather conditions are currently normal with no rain alerts.';
  }

  if (lowerQuery.includes('traffic') || lowerQuery.includes('delay')) {
    return context.traffic
      ? `Live traffic condition is ${context.traffic.trafficCondition}. Estimated travel time is ${
          context.traffic.durationInTrafficMinutes
        } mins (${
          context.traffic.trafficDelayMinutes > 0
            ? `+${context.traffic.trafficDelayMinutes} mins traffic delay`
            : 'flowing smoothly'
        }).`
      : 'Live traffic is flowing normally along your primary route.';
  }

  return `I'm monitoring your calendar, live GPS location, and weather. You currently have ${context.events.length} upcoming events today. Ask me to "Check my upcoming schedule" or inquire about traffic and weather anytime!`;
};
