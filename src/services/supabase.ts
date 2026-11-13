import 'react-native-url-polyfill/auto';
import { Platform, Linking } from 'react-native';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile, ScheduledDeparturePlan } from '../types';
import {
  getStoredSettings,
  saveStoredUser,
  saveStoredGoogleToken,
  saveStoredGoogleRefreshToken,
  clearAllUserData,
  getStoredUser,
} from './storage';

let supabaseInstance: SupabaseClient | null = null;

/**
 * 1. Supabase Client Configuration
 * - Session persistence via AsyncStorage
 * - detectSessionInUrl enabled only for Web
 * - autoRefreshToken and persistSession enabled
 */
export const getSupabaseClient = async (): Promise<SupabaseClient> => {
  const settings = await getStoredSettings();
  if (supabaseInstance) return supabaseInstance;

  supabaseInstance = createClient(settings.supabaseUrl, settings.supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
  return supabaseInstance;
};

/**
 * Resets the cached Supabase instance (useful when user updates Supabase settings)
 */
export const resetSupabaseClient = (): void => {
  supabaseInstance = null;
};

/**
 * Creates a standardized UserProfile object from a Supabase Session
 */
export const createUserProfileFromSession = (
  session: {
    user: any;
    provider_token?: string | null;
  },
  fallbackToken?: string | null
): UserProfile => {
  const u = session.user;
  return {
    id: u.id,
    email: u.email || '',
    name:
      u.user_metadata?.full_name ||
      u.user_metadata?.name ||
      u.email?.split('@')[0] ||
      'Google User',
    avatarUrl: u.user_metadata?.avatar_url || u.user_metadata?.picture,
    googleAccessToken: session.provider_token || fallbackToken || undefined,
  };
};

/**
 * Parses query parameters and hash fragments from deep link or redirect URLs.
 * Handles both #access_token=... and ?code=...
 */
export const extractParamsFromUrl = (url: string): Record<string, string> => {
  const params: Record<string, string> = {};

  // Extract from query string (?...)
  const queryIndex = url.indexOf('?');
  if (queryIndex !== -1) {
    const afterQuery = url.substring(queryIndex + 1);
    const queryPart = afterQuery.split('#')[0];
    const querySearch = new URLSearchParams(queryPart);
    querySearch.forEach((value, key) => {
      params[key] = value;
    });
  }

  // Extract from hash fragment (#...)
  const hashIndex = url.indexOf('#');
  if (hashIndex !== -1) {
    const hashPart = url.substring(hashIndex + 1);
    const hashSearch = new URLSearchParams(hashPart);
    hashSearch.forEach((value, key) => {
      params[key] = value;
    });
  }

  return params;
};

/**
 * 3. Universal Callback & Token Extraction (PKCE + Implicit Flow)
 * Parses deep links or web redirect URLs, handles both PKCE code exchange
 * and direct access_token/refresh_token session injection.
 */
export const handleAuthRedirectUrl = async (url: string): Promise<UserProfile | null> => {
  try {
    const params = extractParamsFromUrl(url);

    if (params.error || params.error_description) {
      const err = params.error_description || params.error || 'Authentication error';
      console.warn('OAuth redirect returned error:', err);
      throw new Error(err);
    }

    const supabase = await getSupabaseClient();

    // 1. Implicit Flow: access_token & refresh_token in hash fragment
    const accessToken = params.access_token;
    const refreshToken = params.refresh_token;
    const providerToken = params.provider_token;
    const providerRefreshToken = params.provider_refresh_token;

    if (accessToken && refreshToken) {
      const { data, error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) throw error;

      if (data?.session?.user) {
        const profile = createUserProfileFromSession({
          user: data.session.user,
          provider_token: providerToken || data.session.provider_token,
        });

        await saveStoredUser(profile);
        const pToken = providerToken || data.session.provider_token;
        const pRefreshToken = providerRefreshToken || data.session.provider_refresh_token;
        if (pToken) {
          await saveStoredGoogleToken(pToken);
        }
        if (pRefreshToken) {
          await saveStoredGoogleRefreshToken(pRefreshToken);
        }
        return profile;
      }
    }

    // 2. PKCE Flow: authorization code in query parameters
    const code = params.code;
    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;

      if (data?.session?.user) {
        const profile = createUserProfileFromSession({
          user: data.session.user,
          provider_token: data.session.provider_token,
        });

        await saveStoredUser(profile);
        if (data.session.provider_token) {
          await saveStoredGoogleToken(data.session.provider_token);
        }
        if (data.session.provider_refresh_token) {
          await saveStoredGoogleRefreshToken(data.session.provider_refresh_token);
        }
        return profile;
      }
    }

    return null;
  } catch (err: any) {
    console.error('handleAuthRedirectUrl error:', err);
    throw err;
  }
};

/**
 * 2. Dual-Platform Google OAuth Initiation
 * - Web: redirects within the browser via window.location.origin
 * - Mobile: generates dynamicscheduler://auth-callback and opens system browser
 */
export const signInWithGoogle = async (): Promise<{ user: UserProfile | null; error?: string }> => {
  try {
    const supabase = await getSupabaseClient();
    const scopes =
      'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';

    if (Platform.OS === 'web') {
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'http://localhost:8081';

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: origin,
          scopes,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) throw error;
      return { user: null };
    } else {
      const redirectUrl = 'dynamicscheduler://auth-callback';

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
          scopes,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) throw error;

      if (data?.url) {
        await Linking.openURL(data.url);
      } else {
        throw new Error('Supabase did not return an authorization URL.');
      }

      return { user: null };
    }
  } catch (err: any) {
    console.error('signInWithGoogle error:', err);
    return { user: null, error: err?.message || 'Failed to authenticate with Google' };
  }
};

/**
 * Sign in with Demo / Test Account for immediate validation without external credentials
 */
export const signInWithDemo = async (): Promise<UserProfile> => {
  const demoUser: UserProfile = {
    id: 'demo-user-123',
    email: 'demo.commuter@local.app',
    name: 'Alex Rivera',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    googleAccessToken: 'demo_token_active',
  };

  await saveStoredUser(demoUser);
  await saveStoredGoogleToken('demo_token_active');
  return demoUser;
};

/**
 * Sign out current user
 */
export const signOutUser = async (userId?: string): Promise<void> => {
  try {
    const currentUser = await getStoredUser();
    const effectiveUserId = userId || currentUser?.id;
    const supabase = await getSupabaseClient();
    await supabase.auth.signOut();
    await clearAllUserData(effectiveUserId);
  } catch (err) {
    console.warn('Sign out warning:', err);
    await clearAllUserData(userId);
  }
};

/**
 * Sync departure alert plan to Supabase table `trip_departure_alerts`
 */
export const recordDepartureAlert = async (plan: ScheduledDeparturePlan, userId: string): Promise<boolean> => {
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.from('trip_departure_alerts').upsert({
      id: plan.id,
      user_id: userId,
      event_id: plan.eventId,
      event_title: plan.eventTitle,
      destination: plan.destination,
      departure_time: plan.calculatedDepartureTime,
      alert_time: plan.alertNotificationTime,
      buffer_minutes: plan.analysis.departureBufferMinutes,
      weather_has_rain: plan.weather.hasRain,
      weather_summary: plan.weather.summary,
      traffic_delay_minutes: plan.traffic.trafficDelayMinutes,
      context_explanation: plan.analysis.contextAwareExplanation,
      scheduled_at: new Date().toISOString(),
    });

    if (error) {
      console.warn('Supabase DB save alert skipped or non-fatal:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Database record error (non-fatal):', err);
    return false;
  }
};
