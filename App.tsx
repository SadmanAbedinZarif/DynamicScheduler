import React, { useState, useEffect } from 'react';
import { StyleSheet, ActivityIndicator, Platform, Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';

import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsModal } from './src/components/SettingsModal';
import { AppUpdateModal } from './src/components/AppUpdateModal';
import { UserProfile, AppSettings } from './src/types';
import {
  getStoredUser,
  saveStoredUser,
  getStoredGoogleToken,
  saveStoredGoogleToken,
  saveStoredGoogleRefreshToken,
  clearAllUserData,
} from './src/services/storage';
import { initializeNotifications } from './src/services/notifications';
import { checkForAppUpdates, AppUpdateInfo } from './src/services/AppUpdateService';
import {
  getSupabaseClient,
  handleAuthRedirectUrl,
  createUserProfileFromSession,
} from './src/services/supabase';
import { theme } from './src/config/theme';
import * as Font from 'expo-font';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);

  useEffect(() => {
    let authUnsubscribe: (() => void) | undefined;

    const bootstrap = async () => {
      try {
        // Preload vector icon fonts so web and mobile render icons immediately without missing glyphs
        try {
          await Font.loadAsync({
            ...Ionicons.font,
            ...MaterialCommunityIcons.font,
          });
        } catch (fontErr) {
          console.warn('Vector icon fonts preload notice:', fontErr);
        }

        // Inject modern Plus Jakarta Sans typography for Web mode (without overriding icon font families)
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          if (!document.getElementById('dynamic-scheduler-web-font')) {
            const fontLink = document.createElement('link');
            fontLink.id = 'dynamic-scheduler-web-font';
            fontLink.rel = 'stylesheet';
            fontLink.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
            document.head.appendChild(fontLink);
          }

          let fontStyle = document.getElementById('dynamic-scheduler-web-font-style');
          if (!fontStyle) {
            fontStyle = document.createElement('style');
            fontStyle.id = 'dynamic-scheduler-web-font-style';
            document.head.appendChild(fontStyle);
          }
          fontStyle.innerHTML = `
            body, input, textarea, select, button {
              font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
          `;
        }

        // Enforce portrait-only orientation so auto-rotate on Android does not affect the app
        if (Platform.OS !== 'web') {
          try {
            await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
          } catch (orientationErr) {
            console.warn('Orientation lock warning:', orientationErr);
          }
        }

        await initializeNotifications();

        // 1. Restore cached local user if present
        const storedUser = await getStoredUser();
        if (storedUser) {
          setUser(storedUser);
        }

        // Check for in-app OTA updates from Supabase
        checkForAppUpdates()
          .then((info) => {
            if (info.hasUpdate) {
              setUpdateInfo(info);
              setUpdateModalVisible(true);
            }
          })
          .catch((err) => console.warn('App update check error:', err));

        // 2. Setup Supabase onAuthStateChange listener for session changes
        try {
          const supabase = await getSupabaseClient();
          const { data: authListener } = supabase.auth.onAuthStateChange(
            async (event, session) => {
              if (session?.user) {
                const storedToken = await getStoredGoogleToken();
                const effectiveToken = session.provider_token || storedToken || undefined;
                const profile = createUserProfileFromSession(session, effectiveToken);
                setUser(profile);
                await saveStoredUser(profile);
                if (session.provider_token) {
                  await saveStoredGoogleToken(session.provider_token);
                }
                if (session.provider_refresh_token) {
                  await saveStoredGoogleRefreshToken(session.provider_refresh_token);
                }
              } else if (event === 'SIGNED_OUT') {
                const current = await getStoredUser();
                // Avoid logging out if demo user is active
                if (current && current.id !== 'demo-user-123') {
                  setUser(null);
                  await clearAllUserData(current?.id);
                }
              }
            }
          );
          authUnsubscribe = () => authListener.subscription.unsubscribe();
        } catch (authInitErr) {
          console.warn('Supabase auth state listener warning:', authInitErr);
        }

        // 3. Cold Launch: Check initial URL for deep link tokens (Mobile & Web)
        const initialUrl = await Linking.getInitialURL();
        if (
          initialUrl &&
          (initialUrl.includes('auth-callback') ||
            initialUrl.includes('access_token') ||
            initialUrl.includes('code='))
        ) {
          try {
            const profile = await handleAuthRedirectUrl(initialUrl);
            if (profile) {
              setUser(profile);
            }
          } catch (err) {
            console.warn('Cold launch OAuth deep link error:', err);
          }
        }

        // Web origin redirect check (when Supabase redirects back to window origin)
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
          const href = window.location.href;
          if (href.includes('access_token') || href.includes('code=')) {
            try {
              const profile = await handleAuthRedirectUrl(href);
              if (profile) {
                setUser(profile);
                if (window.history && window.history.replaceState) {
                  window.history.replaceState({}, document.title, window.location.pathname);
                }
              }
            } catch (err) {
              console.warn('Web URL token extraction error:', err);
            }
          }
        }
      } catch (e) {
        console.warn('App bootstrap warning:', e);
      } finally {
        setLoading(false);
      }
    };

    bootstrap();

    // 4. Warm / Foreground Launch: Listen for deep links delivered while the app is active
    const linkSubscription = Linking.addEventListener('url', async (event) => {
      if (
        event.url &&
        (event.url.includes('auth-callback') ||
          event.url.includes('access_token') ||
          event.url.includes('code='))
      ) {
        try {
          const profile = await handleAuthRedirectUrl(event.url);
          if (profile) {
            setUser(profile);
          }
        } catch (err) {
          console.warn('Warm launch OAuth deep link error:', err);
        }
      }
    });

    return () => {
      linkSubscription.remove();
      if (authUnsubscribe) {
        authUnsubscribe();
      }
    };
  }, []);

  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    await saveStoredUser(loggedInUser);
  };

  const handleLogout = async () => {
    setUser(null);
    await saveStoredUser(null);
    await saveStoredGoogleToken(null);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {loading ? (
        <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom', 'left', 'right']}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </SafeAreaView>
      ) : (
        <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
          {user ? (
            <HomeScreen user={user} onLogout={handleLogout} />
          ) : (
            <LoginScreen
              onLoginSuccess={handleLoginSuccess}
              onOpenSettings={() => setSettingsModalVisible(true)}
              settingsVersion={settingsVersion}
            />
          )}

          <SettingsModal
            visible={settingsModalVisible}
            onClose={() => setSettingsModalVisible(false)}
            onSaved={(_newSettings: AppSettings) => {
              setSettingsVersion((v) => v + 1);
            }}
          />

          <AppUpdateModal
            visible={updateModalVisible}
            updateInfo={updateInfo}
            onClose={() => setUpdateModalVisible(false)}
          />
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
