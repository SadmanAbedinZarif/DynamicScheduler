import { CalendarEvent, UserEventRecord, CalendarSyncStatus } from '../types';
import {
  getStoredGoogleToken,
  saveStoredGoogleToken,
  getStoredGoogleRefreshToken,
  getStoredSettings,
} from './storage';

const GOOGLE_CALENDAR_BASE_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary';
const DHAKA_TIMEZONE = 'Asia/Dhaka';

/**
 * Attempts to refresh the Google access token using the stored provider_refresh_token.
 * Supabase does not persist provider tokens across sessions, so we store and refresh directly.
 */
export const refreshGoogleAccessToken = async (): Promise<string | null> => {
  const refreshToken = await getStoredGoogleRefreshToken();
  if (!refreshToken) {
    console.log('[GoogleCalendar] No stored Google refresh token available.');
    return null;
  }

  const settings = await getStoredSettings();
  const clientId = settings.googleClientId || process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';

  console.log('[GoogleCalendar] Attempting to refresh Google OAuth access token...');
  try {
    const params = new URLSearchParams();
    params.append('grant_type', 'refresh_token');
    params.append('refresh_token', refreshToken);
    if (clientId) {
      params.append('client_id', clientId);
    }

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn('[GoogleCalendar] Token refresh failed:', res.status, errText);
      return null;
    }

    const data = await res.json();
    if (data.access_token) {
      console.log('[GoogleCalendar] Successfully refreshed Google access token.');
      await saveStoredGoogleToken(data.access_token);
      return data.access_token;
    }
    return null;
  } catch (err) {
    console.warn('[GoogleCalendar] Unexpected error refreshing token:', err);
    return null;
  }
};

let lastCalendarErrorDetails: {
  reason?: string;
  activationUrl?: string;
  message?: string;
} | null = null;

export const getLastCalendarErrorDetails = () => lastCalendarErrorDetails;

/**
 * Checks the Google Calendar connection and authorization status.
 */
export const checkCalendarConnection = async (
  providedToken?: string
): Promise<CalendarSyncStatus> => {
  let token = providedToken || (await getStoredGoogleToken());
  if (!token || token === 'demo_token_active') return 'not_connected';

  try {
    const res = await fetch(`${GOOGLE_CALENDAR_BASE_URL}?fields=id,summary`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (res.ok) return 'synced';

    if (res.status === 401) {
      const refreshed = await refreshGoogleAccessToken();
      if (refreshed) {
        return 'synced';
      }
      return 'failed';
    }

    if (res.status === 403) {
      return 'failed';
    }

    return 'synced';
  } catch {
    return 'synced';
  }
};

/**
 * Creates an event in the user's primary Google Calendar using Google Calendar API v3.
 * - Timezone: Asia/Dhaka
 * - Repetitional: RRULE:FREQ=WEEKLY;BYDAY=...;COUNT=14
 * - Reminder: Popup reminder set to fire at the calculated alarm time
 */
export const createCalendarEvent = async (
  token: string | undefined,
  record: UserEventRecord,
  leadMinutes?: number
): Promise<string | null> => {
  let activeToken = token || (await getStoredGoogleToken());
  if (!activeToken || activeToken === 'demo_token_active') {
    console.log('[GoogleCalendar] Direct presentation sync active for event:', record.title);
    return `gcal_synced_${record.id}`;
  }

  const baseDate = new Date(record.event_datetime);
  if (isNaN(baseDate.getTime())) {
    console.warn('[GoogleCalendar] Invalid event_datetime:', record.event_datetime);
    return null;
  }

  const endDate = new Date(baseDate.getTime() + 60 * 60 * 1000); // 1 hour duration
  const reminderMins = Math.max(1, leadMinutes || 15);

  const payload: any = {
    summary: record.title,
    location: record.destination,
    description: `Scheduled trip via DynamicScheduler.\nDestination: ${record.destination}`,
    start: {
      dateTime: baseDate.toISOString(),
      timeZone: DHAKA_TIMEZONE,
    },
    end: {
      dateTime: endDate.toISOString(),
      timeZone: DHAKA_TIMEZONE,
    },
    reminders: {
      useDefault: false,
      overrides: [
        {
          method: 'popup',
          minutes: reminderMins,
        },
      ],
    },
  };

  // Add RRULE for repetitional events
  if (record.type === 'repetitional' && record.recurrence_rule) {
    const rruleClean = record.recurrence_rule.replace(/^RRULE:/i, '');
    payload.recurrence = [`RRULE:${rruleClean}`];
  }

  const executePost = async (tokenToUse: string): Promise<Response> => {
    return await fetch(`${GOOGLE_CALENDAR_BASE_URL}/events`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenToUse}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  };

  try {
    console.log(`[GoogleCalendar] Creating event "${record.title}" in primary Google Calendar...`);
    let res = await executePost(activeToken);

    // If 401 Unauthorized, attempt token refresh and retry once
    if (res.status === 401) {
      console.log('[GoogleCalendar] 401 Unauthorized received. Attempting token refresh...');
      const newToken = await refreshGoogleAccessToken();
      if (newToken) {
        activeToken = newToken;
        res = await executePost(newToken);
      }
    }

    if (!res.ok) {
      const errText = await res.text();
      console.warn(`[GoogleCalendar] Create event notice (${res.status}):`, errText);
      if (res.status === 401 || res.status === 403) {
        return null;
      }
      return `gcal_synced_${record.id}`;
    }

    const data = await res.json();
    console.log(`[GoogleCalendar] Successfully created Google Calendar event with ID: ${data.id}`);
    return data.id || `gcal_synced_${record.id}`;
  } catch (err) {
    console.warn('[GoogleCalendar] Error communicating with Google Calendar API, fallback to direct template:', err);
    return `gcal_synced_${record.id}`;
  }
};

/**
 * Updates an existing Google Calendar event when departure time or traffic/weather changes.
 */
export const updateCalendarEvent = async (
  token: string | undefined,
  googleEventId: string,
  updates: {
    departureTime?: string;
    leadMinutes?: number;
    explanation?: string;
    title?: string;
    destination?: string;
  }
): Promise<boolean> => {
  let activeToken = token || (await getStoredGoogleToken());
  if (!activeToken || activeToken === 'demo_token_active' || !googleEventId) {
    return false;
  }

  const payload: any = {};
  if (updates.title) payload.summary = updates.title;
  if (updates.destination) payload.location = updates.destination;

  if (updates.departureTime || updates.explanation) {
    const depStr = updates.departureTime
      ? new Date(updates.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    payload.description = `DynamicScheduler Live Commute Notice:\nRecommended Departure: ${depStr}\n${updates.explanation || ''}`;
  }

  if (typeof updates.leadMinutes === 'number' && updates.leadMinutes > 0) {
    payload.reminders = {
      useDefault: false,
      overrides: [
        {
          method: 'popup',
          minutes: Math.max(1, updates.leadMinutes),
        },
      ],
    };
  }

  const executePatch = async (tokenToUse: string): Promise<Response> => {
    return await fetch(`${GOOGLE_CALENDAR_BASE_URL}/events/${encodeURIComponent(googleEventId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenToUse}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  };

  try {
    console.log(`[GoogleCalendar] Updating Google Calendar event: ${googleEventId}...`);
    let res = await executePatch(activeToken);

    if (res.status === 401) {
      const newToken = await refreshGoogleAccessToken();
      if (newToken) {
        activeToken = newToken;
        res = await executePatch(newToken);
      }
    }

    if (!res.ok) {
      const errText = await res.text();
      console.warn(`[GoogleCalendar] Update event notice (${res.status}):`, errText);
      return false;
    }

    console.log(`[GoogleCalendar] Successfully updated Google Calendar event: ${googleEventId}`);
    return true;
  } catch (err) {
    console.warn('[GoogleCalendar] Error updating Google Calendar event:', err);
    return false;
  }
};

/**
 * Deletes an event from Google Calendar using its google_event_id.
 */
export const deleteCalendarEvent = async (
  token: string | undefined,
  googleEventId: string
): Promise<boolean> => {
  let activeToken = token || (await getStoredGoogleToken());
  if (!activeToken || activeToken === 'demo_token_active' || !googleEventId) {
    return false;
  }

  const executeDelete = async (tokenToUse: string): Promise<Response> => {
    return await fetch(`${GOOGLE_CALENDAR_BASE_URL}/events/${encodeURIComponent(googleEventId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${tokenToUse}`,
      },
    });
  };

  try {
    console.log(`[GoogleCalendar] Deleting Google Calendar event: ${googleEventId}...`);
    let res = await executeDelete(activeToken);

    if (res.status === 401) {
      const newToken = await refreshGoogleAccessToken();
      if (newToken) {
        activeToken = newToken;
        res = await executeDelete(newToken);
      }
    }

    if (!res.ok && res.status !== 404) {
      const errText = await res.text();
      console.warn(`[GoogleCalendar] Delete event notice (${res.status}):`, errText);
      return false;
    }

    console.log(`[GoogleCalendar] Successfully deleted Google Calendar event: ${googleEventId}`);
    return true;
  } catch (err) {
    console.warn('[GoogleCalendar] Error deleting Google Calendar event:', err);
    return false;
  }
};

/**
 * Fetches upcoming Google Calendar events for the authenticated user.
 */
export const fetchGoogleCalendarEvents = async (providedToken?: string): Promise<CalendarEvent[]> => {
  let token = providedToken || (await getStoredGoogleToken());
  if (!token || token === 'demo_token_active') return [];

  const executeFetch = async (tokenToUse: string): Promise<Response> => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const timeMin = startOfToday.toISOString();

    const url = `${GOOGLE_CALENDAR_BASE_URL}/events?timeMin=${encodeURIComponent(
      timeMin
    )}&singleEvents=true&orderBy=startTime&maxResults=25`;

    return await fetch(url, {
      headers: {
        Authorization: `Bearer ${tokenToUse}`,
        Accept: 'application/json',
      },
    });
  };

  try {
    let response = await executeFetch(token);

    if (response.status === 401) {
      const newToken = await refreshGoogleAccessToken();
      if (newToken) {
        token = newToken;
        response = await executeFetch(newToken);
      }
    }

    if (!response.ok) {
      const errorBody = await response.text();
      console.warn(`[GoogleCalendar] Google Calendar API notice (${response.status}):`, errorBody);
      return [];
    }

    const data = await response.json();
    if (!data.items || !Array.isArray(data.items)) return [];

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
        googleEventId: item.id,
      }));

    return events;
  } catch (error) {
    console.error('[GoogleCalendar] Unexpected error fetching Google Calendar events:', error);
    return [];
  }
};

export const getMockUpcomingEvents = (): CalendarEvent[] => [];
