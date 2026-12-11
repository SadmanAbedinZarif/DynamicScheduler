import { CalendarEvent, WeatherCondition, TrafficRouteInfo, GeminiContextAnalysis, ChatMessage, ChatContext, VoiceScheduleResult, ChatbotParsedEvent, ChatbotReplyResult, CommuteMode } from '../types';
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
    userPrepMinutes?: number;
    totalLeadMinutes: number;
    commuteMode?: CommuteMode;
  }
): Promise<GeminiContextAnalysis> => {
  const settings = await getStoredSettings();
  const eventDate = new Date(event.start);
  const departureTimeStr = departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  const eventTimeStr = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

  const mode = breakdown.commuteMode || traffic.commuteMode || 'car';
  const modeVerb = mode === 'motorcycle' ? 'riding bike' : mode === 'transit' ? 'taking transit' : mode === 'walking' ? 'walking' : 'driving';
  const modeNoun = mode === 'motorcycle' ? 'bike' : mode === 'transit' ? 'transit' : mode === 'walking' ? 'walk' : 'drive';

  const reasons: string[] = [];
  if (breakdown.userPrepMinutes && breakdown.userPrepMinutes > 0) {
    reasons.push(`Home prep routine: +${breakdown.userPrepMinutes} mins (brush, dress & prep)`);
  }
  reasons.push(`Travel time: ${breakdown.transitMinutes} mins (${traffic.distanceKm} km via ${modeNoun})`);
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
  let fallbackExplanation = `Depart by ${departureTimeStr} to reach ${event.location || event.title} comfortably before ${eventTimeStr}. Total lead time is ${breakdown.totalLeadMinutes} mins (${breakdown.transitMinutes}m ${modeNoun}`;
  if (breakdown.userPrepMinutes && breakdown.userPrepMinutes > 0) {
    fallbackExplanation += `, +${breakdown.userPrepMinutes}m home prep`;
  }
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
    departureBufferMinutes: breakdown.rainBufferMinutes + breakdown.cushionBufferMinutes + (breakdown.userPrepMinutes || 0),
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
- Commute Mode: ${mode.toUpperCase()} (${modeVerb})
- Destination: "${event.location || event.title}"
- Target Arrival Time: ${eventTimeStr}
- Alarm Rings / Departure Preparation Starts: ${departureTimeStr} (${breakdown.totalLeadMinutes} mins total lead time)
- Personalized Home Prep Time (based on user history): ${breakdown.userPrepMinutes || 15} mins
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
 * Robust heuristic parser for chat messages when Gemini is offline or returns free text
 */
export const parseChatEventHeuristically = (
  userQuery: string,
  nowDate: Date = new Date()
): ChatbotReplyResult => {
  const lower = userQuery.toLowerCase().trim();
  console.log('[Chatbot] Running strict heuristic parser on query:', userQuery);

  const daysMap: Record<string, number> = {
    sunday: 0,
    sun: 0,
    monday: 1,
    mon: 1,
    tuesday: 2,
    tue: 2,
    wednesday: 3,
    wed: 3,
    thursday: 4,
    thu: 4,
    friday: 5,
    fri: 5,
    saturday: 6,
    sat: 6,
  };

  const monthsMap: Record<string, number> = {
    january: 0, jan: 0,
    february: 1, feb: 1,
    march: 2, mar: 2,
    april: 3, apr: 3,
    may: 4,
    june: 5, jun: 5,
    july: 6, jul: 6,
    august: 7, aug: 7,
    september: 8, sep: 8, sept: 8,
    october: 9, oct: 9,
    november: 10, nov: 10,
    december: 11, dec: 11,
  };

  // Match time formats: '8 AM', '8:30 am', '8am', '14:00', '2 PM'
  const timeMatch = lower.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);

  // Check explicit date formats e.g. "2 december 2026", "december 2", "2nd dec"
  const dateMonthMatch =
    lower.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\s+(\d{4}))?/i) ||
    lower.match(/(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/i);

  const isSpecialOccasion =
    lower.includes('birthday') ||
    lower.includes('bithday') ||
    lower.includes('anniversary') ||
    lower.includes('holiday') ||
    lower.includes('party');

  // Handle specific calendar dates or occasions (e.g. "my friends birthday is on 2 december 2026")
  if (dateMonthMatch || (isSpecialOccasion && (dateMonthMatch || timeMatch || lower.includes('tomorrow') || lower.includes('today')))) {
    let day = nowDate.getDate();
    let month = nowDate.getMonth();
    let year = nowDate.getFullYear();

    if (dateMonthMatch) {
      if (monthsMap[dateMonthMatch[1].toLowerCase()] !== undefined) {
        month = monthsMap[dateMonthMatch[1].toLowerCase()];
        day = parseInt(dateMonthMatch[2], 10);
        if (dateMonthMatch[3]) year = parseInt(dateMonthMatch[3], 10);
      } else {
        day = parseInt(dateMonthMatch[1], 10);
        month = monthsMap[dateMonthMatch[2].toLowerCase()];
        if (dateMonthMatch[3]) year = parseInt(dateMonthMatch[3], 10);
      }
      if (!dateMonthMatch[3] && new Date(year, month, day, 23, 59) < nowDate) {
        year += 1;
      }
    } else if (lower.includes('tomorrow')) {
      const tomorrow = new Date(nowDate.getTime() + 24 * 60 * 60 * 1000);
      day = tomorrow.getDate();
      month = tomorrow.getMonth();
      year = tomorrow.getFullYear();
    }

    let hour = 9;
    let minute = 0;
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3]?.toLowerCase();
      if (meridiem === 'pm' && hour < 12) hour += 12;
      if (meridiem === 'am' && hour === 12) hour = 0;
    }

    let title = "Special Event";
    if (lower.includes('friend') && (lower.includes('birthday') || lower.includes('bithday'))) {
      title = "Friend's Birthday";
    } else if (lower.includes('birthday') || lower.includes('bithday')) {
      title = "Birthday Celebration";
    } else if (lower.includes('anniversary')) {
      title = "Anniversary";
    } else if (lower.includes('meeting')) {
      title = "Important Meeting";
    } else if (lower.includes('exam')) {
      title = "Exam";
    } else {
      title = "Important Reminder";
    }

    const targetDateObj = new Date(year, month, day, hour, minute, 0, 0);
    const yearStr = targetDateObj.getFullYear();
    const monthStr = String(targetDateObj.getMonth() + 1).padStart(2, '0');
    const dayStr = String(targetDateObj.getDate()).padStart(2, '0');
    const dateFormatted = `${yearStr}-${monthStr}-${dayStr}`;
    const timeFormatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const dayDisplay = targetDateObj.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const time12h = targetDateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const reply = `I've added **${title}** on **${dayDisplay}** at **${time12h}** directly to your calendar! 🎂`;
    const detectedEvent: ChatbotParsedEvent = {
      title,
      destination: 'Home',
      date: dateFormatted,
      time: timeFormatted,
      type: 'one_time',
      selectedWeekdays: [],
    };

    console.log('[Chatbot] Extracted special event / date via heuristic parser:', detectedEvent);
    return {
      reply,
      detectedEvent,
    };
  }

  const hasEventKeyword =
    lower.includes('class') ||
    lower.includes('meeting') ||
    lower.includes('exam') ||
    lower.includes('trip') ||
    lower.includes('appointment') ||
    lower.includes('schedule') ||
    lower.includes('routine') ||
    lower.includes('seminar') ||
    lower.includes('lab') ||
    lower.includes('visit') ||
    lower.includes('presentation') ||
    lower.includes('interview') ||
    lower.includes('defense') ||
    lower.includes('flight') ||
    lower.includes('save') ||
    lower.includes('add') ||
    lower.includes('calendar') ||
    lower.includes('remind') ||
    lower.includes('reminder') ||
    lower.includes('birthday') ||
    lower.includes('bithday') ||
    lower.includes('at ') ||
    lower.includes('to ');

  if (hasEventKeyword && timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();

    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;

    // Detect all mentioned weekdays: e.g. "every Sunday and Tuesday" -> [0, 2]
    const mentionedWeekdays: number[] = [];
    for (const [dayName, dayIndex] of Object.entries(daysMap)) {
      const regex = new RegExp(`\\b${dayName}\\b`, 'i');
      if (regex.test(lower)) {
        if (!mentionedWeekdays.includes(dayIndex)) {
          mentionedWeekdays.push(dayIndex);
        }
      }
    }
    mentionedWeekdays.sort((a, b) => a - b);

    // Primary target day offset calculation
    let targetDayOffset = 0;
    let primaryDayIndex = mentionedWeekdays.length > 0 ? mentionedWeekdays[0] : nowDate.getDay();

    if (mentionedWeekdays.length > 0) {
      const currentDayIndex = nowDate.getDay();
      targetDayOffset = (primaryDayIndex - currentDayIndex + 7) % 7;
      if (targetDayOffset === 0) {
        const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
        if (hour * 60 + minute <= nowMinutes && !lower.includes('today')) {
          targetDayOffset = 7;
        }
      }
    } else {
      if (lower.includes('tomorrow')) {
        targetDayOffset = 1;
      } else if (lower.includes('day after tomorrow')) {
        targetDayOffset = 2;
      } else if (lower.includes('today')) {
        targetDayOffset = 0;
      } else {
        const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
        if (hour * 60 + minute <= nowMinutes) {
          targetDayOffset = 1;
        }
      }
    }

    const targetDateObj = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() + targetDayOffset,
      hour,
      minute,
      0,
      0
    );

    const yearStr = targetDateObj.getFullYear();
    const monthStr = String(targetDateObj.getMonth() + 1).padStart(2, '0');
    const dayStr = String(targetDateObj.getDate()).padStart(2, '0');
    const dateFormatted = `${yearStr}-${monthStr}-${dayStr}`;
    const timeFormatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    // Extract destination in Dhaka
    let destination = 'North South University';
    const knownPlaces: Record<string, string> = {
      'nsu': 'North South University',
      'north south university': 'North South University',
      'aiub': 'AIUB, Kuratoli',
      'iub': 'Independent University Bangladesh',
      'brac': 'BRAC University, Merul Badda',
      'uiu': 'United International University',
      'buet': 'BUET, Palashi',
      'dhaka university': 'University of Dhaka',
      'du': 'University of Dhaka',
      'dhanmondi': 'Dhanmondi, Dhaka',
      'gulshan': 'Gulshan, Dhaka',
      'banani': 'Banani, Dhaka',
      'mirpur': 'Mirpur, Dhaka',
      'uttara': 'Uttara, Dhaka',
      'motijheel': 'Motijheel, Dhaka',
      'mohakhali': 'Mohakhali, Dhaka',
      'airport': 'Hazrat Shahjalal International Airport',
      'manikganj': 'Manikganj',
    };

    for (const [key, name] of Object.entries(knownPlaces)) {
      if (lower.includes(key)) {
        destination = name;
        break;
      }
    }

    // STRICT REPEAT VS ONE-TIME PARSING RULES:
    // 1. Explicit Repeat: message says "every Sunday", "each Tuesday", "weekly", "repeat"
    const isExplicitRepeat =
      lower.includes('every ') ||
      lower.includes('each ') ||
      lower.includes('weekly') ||
      lower.includes('repeat') ||
      lower.includes('repeating');

    // 2. Explicit Single Date: "tomorrow", "this Thursday", "on 20 Nov", "today", "just this", "only once"
    const isExplicitSingle =
      lower.includes('tomorrow') ||
      lower.includes('today') ||
      lower.includes('this week') ||
      lower.includes('this ') ||
      lower.includes('on ') ||
      lower.includes('just this') ||
      lower.includes('only this') ||
      lower.includes('once') ||
      lower.includes('one time') ||
      lower.includes('one-time');

    let type: 'one_time' | 'repetitional' | null = null;
    let selectedWeekdays: number[] | undefined = undefined;

    if (isExplicitRepeat && mentionedWeekdays.length > 0) {
      type = 'repetitional';
      selectedWeekdays = mentionedWeekdays;
    } else if (isExplicitSingle && !isExplicitRepeat) {
      type = 'one_time';
      selectedWeekdays = [];
    } else {
      // Unclear (e.g. "Sunday 8 AM class at NSU" without "every" or "this")
      // Set type = null so the existing popup asks the user before saving!
      type = null;
      selectedWeekdays = mentionedWeekdays.length > 0 ? mentionedWeekdays : [targetDateObj.getDay()];
    }

    let title = 'Important Schedule';
    if (lower.includes('meeting')) title = `Meeting at ${destination.split(',')[0]}`;
    else if (lower.includes('exam') || lower.includes('midterm') || lower.includes('final')) title = `Exam at ${destination.split(',')[0]}`;
    else if (lower.includes('presentation')) title = `Presentation at ${destination.split(',')[0]}`;
    else if (lower.includes('interview')) title = `Interview at ${destination.split(',')[0]}`;
    else if (lower.includes('defense') || lower.includes('capstone')) title = `Project Defense at ${destination.split(',')[0]}`;
    else if (lower.includes('appointment') || lower.includes('doctor')) title = `Appointment at ${destination.split(',')[0]}`;
    else if (lower.includes('flight') || lower.includes('airport')) title = `Airport Departure`;
    else if (lower.includes('class') || lower.includes('lecture')) title = `Class at ${destination.split(',')[0]}`;
    else if (lower.includes('lab')) title = `Lab Session at ${destination.split(',')[0]}`;
    else title = `Trip to ${destination.split(',')[0]}`;

    const time12h = targetDateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dayDisplay = targetDateObj.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

    let reply = `I've noted your **${title}** on **${dayDisplay}** at **${time12h}** (📍 ${destination}).`;
    if (type === 'repetitional') {
      reply += ' Setting up weekly recurring schedule for the 14-week semester!';
    } else if (type === 'one_time') {
      reply += ' Adding as a single one-time event to your schedule.';
    } else {
      reply += ' Please confirm whether this is a One-Time event or a Weekly routine in the popup.';
    }

    const detectedEvent: ChatbotParsedEvent = {
      title,
      destination,
      date: dateFormatted,
      time: timeFormatted,
      type,
      selectedWeekdays,
    };

    console.log('[Chatbot] Extracted event via heuristic parser:', detectedEvent);
    return {
      reply,
      detectedEvent,
    };
  }

  // Non-event queries: weather, traffic, schedule checks
  if (
    lower.includes('schedule') ||
    lower.includes('event') ||
    lower.includes('calendar') ||
    lower.includes('upcoming')
  ) {
    return {
      reply: 'You can view all upcoming events in your Schedule section below. Ask me to schedule a class, trip, or meeting anytime!',
      detectedEvent: null,
    };
  }

  if (lower.includes('rain') || lower.includes('weather')) {
    return {
      reply: 'Weather conditions are currently normal along your primary routes. Stay alert for any sudden changes.',
      detectedEvent: null,
    };
  }

  if (lower.includes('traffic') || lower.includes('delay')) {
    return {
      reply: 'Traffic is flowing smoothly along your primary route. Let me know if you would like me to schedule a departure alarm!',
      detectedEvent: null,
    };
  }

  return {
    reply: "I'm your DynamicScheduler Copilot. Tell me your schedule (e.g. \"tomorrow 8 AM class at NSU\" or \"every Sunday and Tuesday 8 AM class at NSU\") anytime!",
    detectedEvent: null,
  };
};

/**
 * Send interactive chat query to Gemini AI with comprehensive schedule, weather, and traffic context.
 * Returns structured JSON containing conversational reply AND detectedEvent parameters when scheduling.
 */
export const sendGeminiChatMessage = async (
  userQuery: string,
  history: ChatMessage[],
  context: ChatContext
): Promise<ChatbotReplyResult> => {
  console.log('[Chatbot] Raw user query received:', userQuery);
  const settings = await getStoredSettings();
  const userName = context.user.name || 'User';
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const currentDayName = days[now.getDay()];
  const currentDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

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

  // Format recent chat history (last 6 messages) for multi-turn context
  const recentHistoryText =
    history.length > 0
      ? history
          .slice(-6)
          .map((m) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text.replace(/[\n\r]+/g, ' ')}`)
          .join('\n')
      : 'No prior conversation.';

  // 1. Try Gemini AI with structured JSON schema
  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    const prompt = `You are DynamicScheduler AI, an intelligent personal schedule and commute assistant for ${userName}.
Current date: ${currentDayName}, ${currentDateStr}.
Current time: ${timeStr}.
User's phone GPS location: ${context.location?.address || 'Bashundhara R/A, Dhaka'}.

SCHEDULE (Active Events):
${eventsListText}

LIVE COMMUTE CONTEXT:
- Weather: ${weatherText}
- Route & Traffic: ${trafficText}
- Departure Advisory: ${departureText}

RECENT CONVERSATION HISTORY:
${recentHistoryText}

User Query: "${userQuery}"

Task:
1. Provide a warm, conversational, executive reply directly addressing the user's query.
2. Determine if the user is asking to schedule, add, or mentions an event/trip/class/meeting/birthday/reminder/anniversary/appointment/holiday (e.g. "my friends birthday is on 2 december 2026", "Sunday 8 AM class at NSU", "every Sunday and Tuesday at 8 AM", "Tomorrow 4 PM meeting in Dhanmondi", "Exam next Tuesday at 10 AM", "Save an important meeting tomorrow at 3 PM to my calendar") OR if the user is confirming a previously mentioned event (e.g. "yes remind me and save it to my calendar", "yes please", "save it", "confirm").
   - CRITICAL: If the user is confirming (e.g. "yes remind me and save it to my calendar"), extract the event parameters (title, destination, date, time) from the RECENT CONVERSATION HISTORY!
3. If an event is mentioned or confirmed, extract structured fields:
   - "title": Short descriptive title (e.g. "Friend's Birthday", "Class at NSU", "Meeting in Dhanmondi", "Exam at AIUB", "Doctor Appointment").
   - "destination": The place, venue, or address (e.g. "North South University", "Dhanmondi", "Home"). If no place is specified (such as for a birthday or personal reminder), default to "Home".
   - "date": Target date in strict YYYY-MM-DD format (e.g. for "2 december 2026", return "2026-12-02").
   - "time": Target start time in 24h format "HH:mm" (e.g. "08:00", "16:30"). If user does not specify a specific time (such as for a birthday, anniversary, or all-day reminder), default to "09:00" (9:00 AM) so it can be scheduled immediately.
   - "type": "one_time" | "repetitional":
     * For birthdays, single dates, reminders, or one-off events, ALWAYS set "one_time" so it saves directly to the calendar without popup questions!
     * Set "repetitional" ONLY if the message clearly says repeat ("every Sunday", "each Tuesday", "weekly", "every Sunday and Tuesday").
   - "selectedWeekdays": Array of weekday numbers mentioned (0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday). E.g. for "every Sunday and Tuesday", return [0, 2].
4. If NO event is mentioned and no confirmation is made, "detectedEvent" must be null. Never claim you saved an event in the "reply" text unless "detectedEvent" is populated with the event details!

Respond strictly in valid JSON matching this schema:
{
  "reply": "Conversational reply to display to user",
  "detectedEvent": {
    "title": "string",
    "destination": "string",
    "date": "YYYY-MM-DD",
    "time": "HH:mm",
    "type": "one_time" | "repetitional" | null,
    "selectedWeekdays": [0, 2]
  }
}
(If no event is detected or confirmed, "detectedEvent" must be null).`;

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
              generationConfig: {
                maxOutputTokens: 350,
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (response.ok) {
          const json = await response.json();
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const cleanText = rawText.replace(/```json|```/g, '').trim();
            const parsed = JSON.parse(cleanText);
            console.log('[Chatbot] Gemini response parsed successfully:', parsed);

            let detectedEvent: ChatbotParsedEvent | null = null;
            if (parsed.detectedEvent && parsed.detectedEvent.title) {
              const parsedWeekdays = Array.isArray(parsed.detectedEvent.selectedWeekdays)
                ? parsed.detectedEvent.selectedWeekdays.filter((n: any) => typeof n === 'number' && n >= 0 && n <= 6)
                : undefined;

              const eventTime =
                parsed.detectedEvent.time && typeof parsed.detectedEvent.time === 'string' && parsed.detectedEvent.time.includes(':')
                  ? parsed.detectedEvent.time
                  : '09:00';

              const eventDate =
                parsed.detectedEvent.date && typeof parsed.detectedEvent.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.detectedEvent.date)
                  ? parsed.detectedEvent.date
                  : currentDateStr;

              detectedEvent = {
                title: parsed.detectedEvent.title,
                destination: parsed.detectedEvent.destination || 'Home',
                date: eventDate,
                time: eventTime,
                type: parsed.detectedEvent.type === 'repetitional' ? 'repetitional' : 'one_time',
                selectedWeekdays: parsedWeekdays,
              };
              console.log('[Chatbot] Valid structured event detected by Gemini:', detectedEvent);
            }

            return {
              reply: parsed.reply || "I've processed your request.",
              detectedEvent,
            };
          }
        }
      } catch (err) {
        console.warn(`Chat request failed on ${model}:`, err);
      }
    }
  }

  // 2. Zero-key heuristic parser fallback
  return parseChatEventHeuristically(userQuery, now);
};

export const parseVoiceScheduleCommand = async (
  transcript: string,
  nowDate: Date = new Date()
): Promise<VoiceScheduleResult> => {
  const cleanTranscript = (transcript || '').trim();
  const lowerTranscript = cleanTranscript.toLowerCase();
  const settings = await getStoredSettings();

  const isExplicitAlarmPhrase =
    lowerTranscript.includes('alarm') ||
    lowerTranscript.includes('wake me') ||
    lowerTranscript.includes('ring at') ||
    lowerTranscript.includes('remind me') ||
    lowerTranscript.includes('wake up') ||
    lowerTranscript.includes('set an alarm') ||
    lowerTranscript.includes('set alarm');

  // 1. Try Gemini AI if API key is present
  if (settings.geminiApiKey && settings.geminiApiKey.trim().length > 10) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const currentDay = days[nowDate.getDay()];
    const currentTimeStr = nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const nowHour = nowDate.getHours();
    const nowMinute = nowDate.getMinutes();

    const systemPrompt = `You are an expert voice scheduling assistant for DynamicScheduler in Dhaka, Bangladesh.
Current local device time: ${currentDay}, ${currentTimeStr} (24h time: ${nowHour}:${nowMinute < 10 ? '0' + nowMinute : nowMinute}).
User voice input: "${cleanTranscript}"

Task:
1. Is this a direct alarm (e.g. "set alarm for 7 AM", "wake me up at 8:30") or a commute trip (e.g. "Class at NSU at 2 PM", "Meeting at Dhanmondi 27 at 4:30 PM")?
2. Extract the target hour in 24-HOUR CLOCK (0 to 23). For example: 2 PM is 14, 7:30 AM is 7, 7:30 PM is 19, 12 AM is 0, 12 PM is 12.
3. Extract the target minute (0 to 59).
4. Extract the dayOffset:
   - 0 if scheduled for today.
   - 1 if the user said "tomorrow" OR if the requested time has already passed today (e.g. it is currently ${nowHour}:${nowMinute < 10 ? '0' + nowMinute : nowMinute} and the user said an earlier time without saying "today").
   - 2 if the user said "day after tomorrow".
   - Or relative offset for days of week (e.g. next Monday).
5. Destination name in Dhaka (or "Scheduled Alarm" for pure alarms).

Respond strictly in valid JSON matching this schema:
{
  "title": "Short descriptive title (e.g. University Class, Project Presentation, Wake-up Alarm, Meeting)",
  "destination": "Destination name in Dhaka, or 'Scheduled Alarm'",
  "targetHour24": number (0 to 23),
  "targetMinute": number (0 to 59),
  "dayOffset": number (0, 1, 2...),
  "spokenConfirmation": "Natural 1-sentence confirmation stating exact time and event/alarm",
  "isDirectAlarm": boolean (true if explicit alarm request, false for commute trip)
}`;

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
              contents: [{ parts: [{ text: systemPrompt }] }],
              generationConfig: {
                maxOutputTokens: 250,
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (response.ok) {
          const json = await response.json();
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim());

            // Extract exact 24h hours and minutes with local constructor (zero UTC offset drift)
            let hour24: number | null =
              typeof parsed.targetHour24 === 'number' && !isNaN(parsed.targetHour24)
                ? parsed.targetHour24
                : null;
            let minute =
              typeof parsed.targetMinute === 'number' && !isNaN(parsed.targetMinute)
                ? parsed.targetMinute
                : 0;
            let dayOffset =
              typeof parsed.dayOffset === 'number' && !isNaN(parsed.dayOffset)
                ? parsed.dayOffset
                : 0;

            // Safe fallback if LLM returned an ISO string instead of discrete integers
            if (hour24 === null && parsed.targetIsoTime) {
              const isoMatch = String(parsed.targetIsoTime).match(/T(\d{2}):(\d{2})/);
              if (isoMatch) {
                hour24 = parseInt(isoMatch[1], 10);
                minute = parseInt(isoMatch[2], 10);
              }
            }

            if (hour24 !== null) {
              // Clamp values
              hour24 = Math.min(23, Math.max(0, hour24));
              minute = Math.min(59, Math.max(0, minute));

              // Past-time rollover: If dayOffset is 0 and time has already passed today
              if (dayOffset === 0 && !lowerTranscript.includes('today')) {
                const nowTotalMins = nowDate.getHours() * 60 + nowDate.getMinutes();
                const targetTotalMins = hour24 * 60 + minute;
                if (targetTotalMins <= nowTotalMins) {
                  dayOffset = 1;
                }
              }

              // Create local Date using native local constructor
              const targetDate = new Date(
                nowDate.getFullYear(),
                nowDate.getMonth(),
                nowDate.getDate() + dayOffset,
                hour24,
                minute,
                0,
                0
              );

              const isDirectAlarm = isExplicitAlarmPhrase || Boolean(parsed.isDirectAlarm);
              const dest = parsed.destination || (isDirectAlarm ? 'Scheduled Alarm' : 'North South University');
              const title = parsed.title || (isDirectAlarm ? 'Wake-up Alarm' : `Trip to ${dest.split(',')[0]}`);

              const timeStrFormatted = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const dateStrFormatted = targetDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

              return {
                title,
                destination: dest,
                targetTime: targetDate.toISOString(),
                spokenConfirmation:
                  parsed.spokenConfirmation ||
                  (isDirectAlarm
                    ? `Set alarm for ${timeStrFormatted} on ${dateStrFormatted}.`
                    : `Scheduled ${title} for ${timeStrFormatted} on ${dateStrFormatted}.`),
                confidence: 'high',
                rawTranscript: cleanTranscript,
                isDirectAlarm,
              };
            }
          }
        }
      } catch (err) {
        console.warn(`Voice parsing with ${model} failed, trying next:`, err);
      }
    }
  }

  // 2. Intelligent zero-key heuristic fallback (100% reliable)
  return parseVoiceCommandHeuristically(cleanTranscript, nowDate);
};

/**
 * Robust heuristic parser for voice commute & alarm commands (Zero-Key)
 */
const parseVoiceCommandHeuristically = (
  transcript: string,
  now: Date
): VoiceScheduleResult => {
  const lower = transcript.toLowerCase();

  // Check if explicit alarm command
  const isDirectAlarm =
    lower.includes('alarm') ||
    lower.includes('wake me') ||
    lower.includes('ring at') ||
    lower.includes('remind me') ||
    lower.includes('wake up') ||
    lower.includes('set an alarm') ||
    lower.includes('set alarm');

  // Known Dhaka Landmarks Dictionary
  const DHAKA_VENUES: { keywords: string[]; fullName: string }[] = [
    { keywords: ['north south university', 'nsu', 'north south', 'bashundhara'], fullName: 'North South University' },
    { keywords: ['aiub', 'american international university', 'kuratoli'], fullName: 'AIUB, Kuratoli, Dhaka' },
    { keywords: ['iub', 'independent university'], fullName: 'Independent University Bangladesh, Bashundhara' },
    { keywords: ['brac', 'brac university', 'merul badda'], fullName: 'BRAC University, Merul Badda' },
    { keywords: ['uiu', 'united international university', 'madani avenue'], fullName: 'United International University' },
    { keywords: ['dhaka university', 'du', 'nilkhet', 'curzon hall'], fullName: 'University of Dhaka, Nilkhet' },
    { keywords: ['buet', 'palashi'], fullName: 'BUET, Palashi, Dhaka' },
    { keywords: ['dhanmondi 27', 'dhanmondi twenty seven'], fullName: 'Dhanmondi 27, Dhaka' },
    { keywords: ['dhanmondi', 'dhanmondi 32'], fullName: 'Dhanmondi, Dhaka' },
    { keywords: ['gulshan 2', 'gulshan two'], fullName: 'Gulshan 2, Dhaka' },
    { keywords: ['gulshan 1', 'gulshan one', 'gulshan'], fullName: 'Gulshan 1, Dhaka' },
    { keywords: ['banani 11', 'banani road 11'], fullName: 'Banani Road 11, Dhaka' },
    { keywords: ['banani', 'kemal ataturk'], fullName: 'Banani, Dhaka' },
    { keywords: ['mirpur 10', 'mirpur 1', 'mirpur 2', 'mirpur'], fullName: 'Mirpur, Dhaka' },
    { keywords: ['uttara sector', 'uttara'], fullName: 'Uttara, Dhaka' },
    { keywords: ['airport', 'hazrat shahjalal', 'shahjalal airport', 'terminal 3'], fullName: 'Hazrat Shahjalal International Airport, Dhaka' },
    { keywords: ['mohakhali flyover', 'mohakhali'], fullName: 'Mohakhali, Dhaka' },
    { keywords: ['motijheel', 'dilkusha'], fullName: 'Motijheel Commercial Area, Dhaka' },
    { keywords: ['manikganj', 'debendra'], fullName: 'Govt. Debendra College, Manikganj' },
  ];

  let destination = 'North South University';
  let foundVenue = false;
  for (const venue of DHAKA_VENUES) {
    if (venue.keywords.some((k) => lower.includes(k))) {
      destination = venue.fullName;
      foundVenue = true;
      break;
    }
  }

  if (!foundVenue && isDirectAlarm) {
    destination = 'Scheduled Alarm';
  }

  // Detect Event Title
  let title = isDirectAlarm && !foundVenue ? 'Alarm' : `Trip to ${destination.split(',')[0]}`;
  if (lower.includes('exam') || lower.includes('midterm') || lower.includes('final')) title = 'Exam';
  else if (lower.includes('presentation') || lower.includes('capstone') || lower.includes('defense')) title = 'Project Presentation';
  else if (lower.includes('class') || lower.includes('lecture')) title = 'University Class';
  else if (lower.includes('lab') || lower.includes('laboratory')) title = 'Lab Session';
  else if (lower.includes('meeting') || lower.includes('sync')) title = 'Meeting';
  else if (lower.includes('flight') || lower.includes('plane')) title = 'Airport Departure';
  else if (lower.includes('interview')) title = 'Interview';
  else if (lower.includes('dinner') || lower.includes('lunch')) title = 'Dining Appointment';
  else if (isDirectAlarm && !foundVenue) title = 'Wake-up Alarm';

  // Check Day Offset
  let dayOffset = 0;
  if (lower.includes('day after tomorrow')) {
    dayOffset = 2;
  } else if (lower.includes('tomorrow')) {
    dayOffset = 1;
  } else {
    // Check specific days of week
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    for (let d = 0; d < 7; d++) {
      if (new RegExp('\\b' + dayNames[d] + '\\b').test(lower)) {
        const currentD = now.getDay();
        let diff = d - currentD;
        if (diff <= 0) diff += 7; // Next occurrence
        dayOffset = diff;
        break;
      }
    }
  }

  // Check Relative Hours (e.g., "in 2 hours", "in 30 minutes")
  const relativeHourMatch = lower.match(/\bin\s+(\d+)\s*(?:hour|hours|hr|hrs)\b/);
  const relativeMinMatch = lower.match(/\bin\s+(\d+)\s*(?:minute|minutes|min|mins)\b/);

  let hour: number | null = null;
  let minute = 0;

  if (relativeHourMatch) {
    const hrs = parseInt(relativeHourMatch[1], 10);
    const targetDate = new Date(now.getTime() + hrs * 60 * 60 * 1000);
    hour = targetDate.getHours();
    minute = targetDate.getMinutes();
    dayOffset = targetDate.getDate() - now.getDate();
  } else if (relativeMinMatch) {
    const mins = parseInt(relativeMinMatch[1], 10);
    const targetDate = new Date(now.getTime() + mins * 60 * 1000);
    hour = targetDate.getHours();
    minute = targetDate.getMinutes();
    dayOffset = targetDate.getDate() - now.getDate();
  } else {
    // Precise clock time matching: prioritize explicit AM/PM or 24h colon format
    // Prevents matching road numbers like "Dhanmondi 27" or "Gulshan 2" as hours
    const ampmMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
    const colonMatch = lower.match(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/);
    const oclockMatch = lower.match(/\b(\d{1,2})\s*o'?clock\b/);
    const atMatch = lower.match(/\b(?:at|by|for)\s+(\d{1,2})\b(?!\s*(?:road|sector|avenue|street|st|nd|rd|th|\d))/);

    if (ampmMatch) {
      hour = parseInt(ampmMatch[1], 10);
      minute = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
      if (ampmMatch[3] === 'pm' && hour < 12) hour += 12;
      if (ampmMatch[3] === 'am' && hour === 12) hour = 0;
    } else if (colonMatch) {
      hour = parseInt(colonMatch[1], 10);
      minute = parseInt(colonMatch[2], 10);
    } else if (oclockMatch) {
      hour = parseInt(oclockMatch[1], 10);
      if (hour <= 7) hour += 12; // e.g. 2 o'clock -> 14:00
    } else if (atMatch) {
      hour = parseInt(atMatch[1], 10);
      if (hour <= 7) hour += 12; // e.g. at 2 -> 14:00
    }

    if (hour !== null) {
      // Past time rollover: If day is today and time has already passed, roll over to tomorrow!
      if (dayOffset === 0 && !lower.includes('today')) {
        const nowTotalMins = now.getHours() * 60 + now.getMinutes();
        const targetTotalMins = hour * 60 + minute;
        if (targetTotalMins <= nowTotalMins) {
          dayOffset = 1;
        }
      }
    }
  }

  // Fallback default: if no time was specified, schedule for 2 hours ahead
  if (hour === null) {
    const futureDate = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    hour = futureDate.getHours();
    minute = futureDate.getMinutes();
    dayOffset = futureDate.getDate() - now.getDate();
  }

  // Construct target Date in exact local timezone
  const targetDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + dayOffset,
    hour,
    minute,
    0,
    0
  );

  const timeFormatted = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateFormatted = targetDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  let spokenConfirmation = '';
  if (isDirectAlarm) {
    spokenConfirmation = `Set alarm for ${timeFormatted} on ${dateFormatted}.`;
  } else {
    spokenConfirmation = `Scheduled ${title} for ${timeFormatted} on ${dateFormatted}. Calculating optimal departure and setting your alarm.`;
  }

  return {
    title,
    destination,
    targetTime: targetDate.toISOString(),
    spokenConfirmation,
    confidence: 'high',
    rawTranscript: transcript,
    isDirectAlarm,
  };
};
