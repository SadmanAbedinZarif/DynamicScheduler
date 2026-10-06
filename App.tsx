import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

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

  useEffect(() => {
    const bootstrap = async () => {
      try {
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

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        {user ? (
          <HomeScreen user={user} onLogout={handleLogout} />
        ) : (
          <LoginScreen
            onLoginSuccess={handleLoginSuccess}
            onOpenSettings={() => setSettingsModalVisible(true)}
          />
        )}

        <SettingsModal
          visible={settingsModalVisible}
          onClose={() => setSettingsModalVisible(false)}
          onSaved={(newSettings: AppSettings) => {
            // Updated settings stored
          }}
        />
      </SafeAreaView>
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
