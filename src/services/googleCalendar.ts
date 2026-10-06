import { CalendarEvent } from '../types';
import { getStoredGoogleToken } from './storage';

/**
 * Generates realistic fallback upcoming events with locations for MVP demo & testing
 */
export const getMockUpcomingEvents = (): CalendarEvent[] => {
  const now = new Date();

  // Event 1: in 2 hours
  const event1Start = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const event1End = new Date(event1Start.getTime() + 60 * 60 * 1000);

  // Event 2: in 5 hours
  const event2Start = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const event2End = new Date(event2Start.getTime() + 90 * 60 * 1000);

  // Event 3: tomorrow morning
  const event3Start = new Date(now.getTime() + 18 * 60 * 60 * 1000);
  const event3End = new Date(event3Start.getTime() + 45 * 60 * 1000);

  return [
    {
      id: 'mock-evt-1',
      title: 'Quarterly Strategic Client Briefing',
      description: 'Discuss Q4 roadmap, milestones, and deliverable commitments with external leadership.',
      start: event1Start.toISOString(),
      end: event1End.toISOString(),
      location: '742 Evergreen Terrace, Downtown Tech Hub',
    },
    {
      id: 'mock-evt-2',
      title: 'Architectural Innovation Lab',
      description: 'Hands-on review of AI pipeline integrations and cloud latency benchmarks.',
      start: event2Start.toISOString(),
      end: event2End.toISOString(),
      location: '500 Howard Street, Metro Convention Hall',
    },
    {
      id: 'mock-evt-3',
      title: 'Team Product Sync & Breakfast',
      description: 'Weekly sprint kickoff and design retrospective.',
      start: event3Start.toISOString(),
      end: event3End.toISOString(),
      location: '120 Market Street, Innovation Center',
    },
  ];
};

/**
 * Fetches upcoming Google Calendar events for the authenticated user
 */
export const fetchGoogleCalendarEvents = async (providedToken?: string): Promise<CalendarEvent[]> => {
  const token = providedToken || (await getStoredGoogleToken());

  // If no token or demo token, provide realistic mock events
  if (!token || token === 'demo_token_active') {
    return getMockUpcomingEvents();
  }

  try {
    const timeMin = new Date().toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      timeMin
    )}&singleEvents=true&orderBy=startTime&maxResults=10`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      console.warn(`Google Calendar API returned status ${response.status}. Falling back to demo events.`);
      return getMockUpcomingEvents();
    }

    const data = await response.json();
    if (!data.items || !Array.isArray(data.items)) {
      return getMockUpcomingEvents();
    }

    const events: CalendarEvent[] = data.items
      .filter((item: any) => item.start?.dateTime || item.start?.date)
      .map((item: any) => ({
        id: item.id || `evt-${Math.random().toString(36).substring(7)}`,
        title: item.summary || 'Untitled Calendar Event',
        description: item.description || '',
        start: item.start?.dateTime || new Date(item.start?.date).toISOString(),
        end: item.end?.dateTime || new Date(item.end?.date).toISOString(),
        location: item.location || 'Meeting Office Headquarters',
        isAllDay: !item.start?.dateTime,
      }));

    return events.length > 0 ? events : getMockUpcomingEvents();
  } catch (error) {
    console.error('Error fetching Google Calendar events:', error);
    return getMockUpcomingEvents();
  }
};
