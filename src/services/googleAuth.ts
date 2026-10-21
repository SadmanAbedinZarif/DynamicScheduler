import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { UserProfile } from '../types';
import { saveStoredUser, saveStoredGoogleToken } from './storage';

// Ensure browser session can be completed if returning from external browser
WebBrowser.maybeCompleteAuthSession();

export const GOOGLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://www.googleapis.com/oauth2/v3/userinfo',
};

export const GOOGLE_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/calendar.readonly',
];

/**
 * Returns the appropriate redirect URI for Google OAuth:
 * - On Web: returns the browser origin (e.g. http://localhost:8081)
 * - On Native (Android/iOS): returns dynamicscheduler://
 */
export const getGoogleRedirectUri = (): string => {
  return AuthSession.makeRedirectUri({
    scheme: 'dynamicscheduler',
  });
};

/**
 * Fetches the user profile from Google's OpenID / UserInfo REST API
 */
export const fetchGoogleUserProfile = async (accessToken: string): Promise<UserProfile> => {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.warn('Failed to fetch Google user profile:', response.status, errorText);
    throw new Error(`Google UserInfo API returned ${response.status}`);
  }

  const data = await response.json();

  const profile: UserProfile = {
    id: data.sub || data.email || `google-${Date.now()}`,
    email: data.email || 'user@gmail.com',
    name: data.name || data.given_name || (data.email ? data.email.split('@')[0] : 'Google User'),
    avatarUrl: data.picture,
    googleAccessToken: accessToken,
  };

  return profile;
};

/**
 * Finalizes sign in: resolves user profile, caches user and token into AsyncStorage
 */
export const completeGoogleSignIn = async (accessToken: string): Promise<UserProfile> => {
  const user = await fetchGoogleUserProfile(accessToken);
  await saveStoredUser(user);
  await saveStoredGoogleToken(accessToken);
  return user;
};
