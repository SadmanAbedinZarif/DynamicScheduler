import 'react-native-url-polyfill/auto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { UserProfile, ScheduledDeparturePlan } from '../types';
import { getStoredSettings, saveStoredUser, saveStoredGoogleToken } from './storage';

WebBrowser.maybeCompleteAuthSession();

let supabaseInstance: SupabaseClient | null = null;

export const getSupabaseClient = async (): Promise<SupabaseClient> => {
  const settings = await getStoredSettings();
  if (supabaseInstance) return supabaseInstance;

  supabaseInstance = createClient(settings.supabaseUrl, settings.supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return supabaseInstance;
};

/**
 * Initiates Supabase Google OAuth flow with Google Calendar & Profile scopes
 */
export const signInWithGoogle = async (): Promise<{ user: UserProfile | null; error?: string }> => {
  try {
    const settings = await getStoredSettings();
    const redirectUrl = AuthSession.makeRedirectUri({
      scheme: 'dynamicscheduler',
      path: 'auth/callback',
    });

    const supabase = await getSupabaseClient();

    // Request Google Calendar Readonly and profile scopes
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        scopes: 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile',
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      console.warn('Supabase signInWithOAuth error:', error.message);
      return { user: null, error: error.message };
    }

    if (data?.url) {
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type === 'success' && result.url) {
        // Extract tokens from URL hash or query params
        const params = new URL(result.url);
        const fragment = params.hash ? new URLSearchParams(params.hash.replace(/^#/, '')) : params.searchParams;

        const accessToken = fragment.get('access_token');
        const refreshToken = fragment.get('refresh_token');
        const providerToken = fragment.get('provider_token'); // Google's OAuth access token

        if (accessToken && refreshToken) {
          const { data: sessionData, error: sessionErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionErr) throw sessionErr;

          const currentUser = sessionData.user;
          if (currentUser) {
            const profile: UserProfile = {
              id: currentUser.id,
              email: currentUser.email || 'user@gmail.com',
              name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'Schedule User',
              avatarUrl: currentUser.user_metadata?.avatar_url,
              googleAccessToken: providerToken || undefined,
            };

            await saveStoredUser(profile);
            if (providerToken) {
              await saveStoredGoogleToken(providerToken);
            }
            return { user: profile };
          }
        }
      }
    }

    return { user: null, error: 'Authentication canceled or incomplete' };
  } catch (err: any) {
    console.error('Google Auth exception:', err);
    return { user: null, error: err?.message || 'Failed to authenticate with Google' };
  }
};

/**
 * Sign in with Demo / Test Account for immediate validation without external credentials
 */
export const signInWithDemo = async (): Promise<UserProfile> => {
  const demoUser: UserProfile = {
    id: 'demo-user-123',
    email: 'alex.smarttraveler@gmail.com',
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
export const signOutUser = async (): Promise<void> => {
  try {
    const supabase = await getSupabaseClient();
    await supabase.auth.signOut();
  } catch (err) {
    console.warn('Sign out warning:', err);
  } finally {
    await saveStoredUser(null);
    await saveStoredGoogleToken(null);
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
