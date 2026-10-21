import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ActivityIndicator, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';

import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsModal } from './src/components/SettingsModal';
import { UserProfile, AppSettings } from './src/types';
import { getStoredUser, saveStoredUser } from './src/services/storage';
import { initializeNotifications } from './src/services/notifications';
import { theme } from './src/config/theme';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        // Enforce portrait-only orientation so auto-rotate on Android does not affect the app
        if (Platform.OS !== 'web') {
          try {
            await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
          } catch (orientationErr) {
            console.warn('Orientation lock warning:', orientationErr);
          }
        }

        await initializeNotifications();
        const storedUser = await getStoredUser();
        if (storedUser) {
          setUser(storedUser);
        }
      } catch (e) {
        console.warn('App bootstrap warning:', e);
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, []);

  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    await saveStoredUser(loggedInUser);
  };

  const handleLogout = async () => {
    setUser(null);
    await saveStoredUser(null);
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
            onSaved={(newSettings: AppSettings) => {
              setSettingsVersion((v) => v + 1);
            }}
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
