import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';

import { signInWithDemo } from '../services/supabase';
import {
  GOOGLE_DISCOVERY,
  GOOGLE_SCOPES,
  getGoogleRedirectUri,
  completeGoogleSignIn,
} from '../services/googleAuth';
import { getStoredSettings } from '../services/storage';
import { UserProfile } from '../types';
import { theme } from '../config/theme';

// Enable WebBrowser auto-close on return
WebBrowser.maybeCompleteAuthSession();

interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  onOpenSettings: () => void;
  settingsVersion?: number;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onOpenSettings,
  settingsVersion = 0,
}) => {
  const [googleClientId, setGoogleClientId] = useState<string>('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfigNotice, setShowConfigNotice] = useState(false);

  // Load configured Client ID from storage or environment
  useEffect(() => {
    let isMounted = true;
    getStoredSettings().then((s) => {
      if (isMounted) {
        setGoogleClientId(s.googleClientId?.trim() || '');
      }
    });
    return () => {
      isMounted = false;
    };
  }, [settingsVersion]);

  const redirectUri = getGoogleRedirectUri();

  // Initialize standard Expo AuthRequest hook
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: googleClientId || 'unconfigured',
      scopes: GOOGLE_SCOPES,
      responseType: AuthSession.ResponseType.Token,
      redirectUri,
      usePKCE: false,
    },
    GOOGLE_DISCOVERY
  );

  // Handle redirect response from Google
  useEffect(() => {
    if (response?.type === 'success') {
      const accessToken =
        response.params?.access_token ||
        (response.authentication as any)?.accessToken;

      if (accessToken) {
        processGoogleAccessToken(accessToken);
      } else {
        setLoadingGoogle(false);
        setErrorMessage('Authentication succeeded but no access token was returned.');
      }
    } else if (response?.type === 'error') {
      setLoadingGoogle(false);
      setErrorMessage(response.error?.message || 'Google Sign-In failed.');
    } else if (response?.type === 'cancel' || response?.type === 'dismiss') {
      setLoadingGoogle(false);
    }
  }, [response]);

  const processGoogleAccessToken = async (token: string) => {
    setLoadingGoogle(true);
    setErrorMessage(null);
    try {
      const user = await completeGoogleSignIn(token);
      onLoginSuccess(user);
    } catch (err: any) {
      console.error('Profile fetch failed:', err);
      setErrorMessage(err?.message || 'Could not fetch Google profile.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);

    // Refresh client ID in case it was just saved in Settings
    const latestSettings = await getStoredSettings();
    const activeClientId = latestSettings.googleClientId?.trim() || googleClientId;

    if (!activeClientId) {
      setShowConfigNotice(true);
      return;
    }

    if (!request) {
      setErrorMessage('Google Sign-In service is initializing. Please tap again in a moment.');
      return;
    }

    setLoadingGoogle(true);
    try {
      const result = await promptAsync();
      if (result.type === 'success') {
        const accessToken =
          result.params?.access_token ||
          (result.authentication as any)?.accessToken;
        if (accessToken) {
          await processGoogleAccessToken(accessToken);
        }
      } else if (result.type === 'error') {
        setErrorMessage(result.error?.message || 'Google authentication error.');
        setLoadingGoogle(false);
      } else {
        setLoadingGoogle(false);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to open Google login prompt.');
      setLoadingGoogle(false);
    }
  };

  const handleDemoSignIn = async () => {
    setLoadingDemo(true);
    setErrorMessage(null);
    try {
      const user = await signInWithDemo();
      onLoginSuccess(user);
    } catch (e: any) {
      setErrorMessage(e?.message || 'Demo login failed');
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Top Brand Hero */}
      <View style={styles.brandHero}>
        <View style={styles.logoBadge}>
          <MaterialCommunityIcons name="clock-time-four" size={28} color={theme.colors.primary} />
        </View>
        <Text style={styles.appName}>DynamicScheduler</Text>
      </View>

      {errorMessage && (
        <View style={styles.errorBox}>
          <Ionicons name="warning" size={15} color={theme.colors.danger} />
          <Text style={styles.errorText}>{errorMessage}</Text>
          <TouchableOpacity onPress={() => setErrorMessage(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={14} color={theme.colors.dangerText} />
          </TouchableOpacity>
        </View>
      )}

      {/* Client ID Configuration Notice if not yet provided */}
      {showConfigNotice && (
        <View style={styles.noticeCard}>
          <View style={styles.noticeHeader}>
            <Ionicons name="information-circle" size={18} color={theme.colors.info} />
            <Text style={styles.noticeTitle}>Google Client ID Setup</Text>
            <TouchableOpacity onPress={() => setShowConfigNotice(false)}>
              <Ionicons name="close" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.noticeDesc}>
            To log in with your personal Google account and sync your calendar, add your Google OAuth Client ID in Settings.
          </Text>
          <View style={styles.noticeActions}>
            <TouchableOpacity
              style={styles.noticeButtonPrimary}
              onPress={() => {
                setShowConfigNotice(false);
                onOpenSettings();
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="settings-outline" size={14} color={theme.colors.textInverse} />
              <Text style={styles.noticeButtonPrimaryText}>Open Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.noticeButtonSecondary}
              onPress={handleDemoSignIn}
              activeOpacity={0.8}
            >
              <Text style={styles.noticeButtonSecondaryText}>Use Demo Mode</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Auth Actions */}
      <View style={styles.actionSection}>
        <TouchableOpacity
          style={styles.googleBtn}
          onPress={handleGoogleSignIn}
          disabled={loadingGoogle || loadingDemo}
          activeOpacity={0.85}
        >
          {loadingGoogle ? (
            <ActivityIndicator color={theme.colors.textPrimary} />
          ) : (
            <>
              <MaterialCommunityIcons name="google" size={18} color="#EA4335" />
              <Text style={styles.googleBtnText}>Sign in with Google</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.demoBtn}
          onPress={handleDemoSignIn}
          disabled={loadingGoogle || loadingDemo}
          activeOpacity={0.85}
        >
          {loadingDemo ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <>
              <MaterialCommunityIcons name="flash" size={16} color={theme.colors.textInverse} />
              <Text style={styles.demoBtnText}>Launch Instant Demo</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.configBtn}
          onPress={onOpenSettings}
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={14} color={theme.colors.textSecondary} />
          <Text style={styles.configBtnText}>Configure API Keys & Settings</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 20,
    paddingVertical: 28,
    justifyContent: 'center',
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  appName: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.dangerLight,
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
  },
  errorText: {
    color: theme.colors.dangerText,
    fontSize: 11.5,
    flex: 1,
  },
  noticeCard: {
    backgroundColor: theme.colors.infoLight,
    borderColor: theme.colors.infoBorder,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.infoText,
    flex: 1,
    marginLeft: 6,
  },
  noticeDesc: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    lineHeight: 16,
    marginBottom: 12,
  },
  noticeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  noticeButtonPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  noticeButtonPrimaryText: {
    color: theme.colors.textInverse,
    fontSize: 11.5,
    fontWeight: '700',
  },
  noticeButtonSecondary: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  noticeButtonSecondaryText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  actionSection: {
    gap: 10,
  },
  googleBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
    ...theme.shadows.card,
  },
  googleBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  demoBtn: {
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  demoBtnText: {
    color: theme.colors.textInverse,
    fontSize: 13.5,
    fontWeight: '700',
  },
  configBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 5,
    marginTop: 4,
  },
  configBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
  },
});
