import { CalendarEvent } from '../types';
import { getStoredGoogleToken } from './storage';

/**
 * Deprecated mock events generator - returns empty array
 */
export const getMockUpcomingEvents = (): CalendarEvent[] => [];

/**
 * Fetches upcoming Google Calendar events for the authenticated user
 */
export const fetchGoogleCalendarEvents = async (providedToken?: string): Promise<CalendarEvent[]> => {
  const token = providedToken || (await getStoredGoogleToken());

  if (!token) {
    console.warn('[GoogleCalendar] No access token provided or stored. Calendar events cannot be fetched.');
    return [];
  }

  if (token === 'demo_token_active') {
    console.info('[GoogleCalendar] User is in Demo Mode. Real Google Calendar events will not be fetched.');
    return [];
  }

  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const timeMin = startOfToday.toISOString();

    const maskedToken = token.length > 8 ? `${token.substring(0, 4)}...${token.substring(token.length - 4)}` : '***';
    console.log(`[GoogleCalendar] Requesting primary calendar events from ${timeMin} using token (${maskedToken})...`);

    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      timeMin
    )}&singleEvents=true&orderBy=startTime&maxResults=25`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.warn(`[GoogleCalendar] Google Calendar API error (status ${response.status}):`, errorBody);
      return [];
    }

    const data = await response.json();
    if (!data.items || !Array.isArray(data.items)) {
      console.log('[GoogleCalendar] Response returned no items array:', data);
      return [];
    }

    const events: CalendarEvent[] = data.items
      .filter((item: any) => item.start?.dateTime || item.start?.date)
      .map((item: any) => ({
        id: item.id || `evt-${Math.random().toString(36).substring(7)}`,
        title: item.summary || 'Untitled Event',
        description: item.description || '',
        start: item.start?.dateTime || new Date(item.start?.date).toISOString(),
        end: item.end?.dateTime || new Date(item.end?.date).toISOString(),
        location: item.location || '',
        isAllDay: !item.start?.dateTime,
      }));

    console.log(`[GoogleCalendar] Successfully fetched ${events.length} real Google Calendar event(s).`);
    return events;
  } catch (error) {
    console.error('[GoogleCalendar] Unexpected error fetching Google Calendar events:', error);
    return [];
  }
};
