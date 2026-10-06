import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { signInWithGoogle, signInWithDemo } from '../services/supabase';
import { UserProfile } from '../types';
import { theme } from '../config/theme';

interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  onOpenSettings: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess, onOpenSettings }) => {
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoadingGoogle(true);
    setErrorMessage(null);
    try {
      const { user, error } = await signInWithGoogle();
      if (user) {
        onLoginSuccess(user);
      } else if (error) {
        setErrorMessage(error);
      }
    } catch (e: any) {
      setErrorMessage(e?.message || 'Login failed');
    } finally {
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
        <Text style={styles.tagline}>
          Context-Aware Commute & Calendar Intelligence Powered by Gemini AI
        </Text>
      </View>

      {/* Feature Highlights */}
      <View style={styles.featureList}>
        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: theme.colors.primaryLight }]}>
            <MaterialCommunityIcons name="google" size={15} color={theme.colors.primary} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Google Calendar Integration</Text>
            <Text style={styles.featureDesc}>Syncs upcoming events & locations automatically.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: theme.colors.infoLight }]}>
            <MaterialCommunityIcons name="weather-pouring" size={15} color={theme.colors.info} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Live Rain & Weather Guard</Text>
            <Text style={styles.featureDesc}>Monitors precipitation to buffer your travel time.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: theme.colors.warningLight }]}>
            <Ionicons name="car-sport" size={15} color={theme.colors.warning} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Google Maps Traffic Intelligence</Text>
            <Text style={styles.featureDesc}>Calculates live bottlenecks directly from phone GPS.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: theme.colors.successLight }]}>
            <MaterialCommunityIcons name="brain" size={15} color={theme.colors.success} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Gemini Early Departure Alerts</Text>
            <Text style={styles.featureDesc}>Clear contextual reasoning on when and why to leave.</Text>
          </View>
        </View>
      </View>

      {errorMessage && (
        <View style={styles.errorBox}>
          <Ionicons name="warning" size={15} color={theme.colors.danger} />
          <Text style={styles.errorText}>{errorMessage}</Text>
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

        <TouchableOpacity style={styles.configBtn} onPress={onOpenSettings} activeOpacity={0.7}>
          <Ionicons name="key-outline" size={13} color={theme.colors.textMuted} />
          <Text style={styles.configBtnText}>Configure API Credentials & Settings</Text>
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
    marginBottom: 20,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  appName: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 290,
  },
  featureList: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 10,
    ...theme.shadows.card,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  featureDesc: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    marginTop: 1,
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
  actionSection: {
    gap: 9,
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
    paddingVertical: 6,
    gap: 5,
    marginTop: 4,
  },
  configBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
  },
});
