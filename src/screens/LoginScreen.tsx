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
  settingsVersion?: number;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onOpenSettings,
}) => {
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setLoadingGoogle(true);
    try {
      const { user, error } = await signInWithGoogle();
      if (user) {
        onLoginSuccess(user);
      } else if (error) {
        setErrorMessage(error);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Google Sign-In failed. Please check your Supabase setup or use Demo Mode.'
      );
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
          AI-Powered Dynamic Departure Advisories & Commute Scheduling
        </Text>
      </View>

      {/* Error Banner */}
      {errorMessage && (
        <View style={styles.errorBox}>
          <Ionicons name="warning" size={16} color={theme.colors.danger} />
          <Text style={styles.errorText}>{errorMessage}</Text>
          <TouchableOpacity onPress={() => setErrorMessage(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={14} color={theme.colors.dangerText} />
          </TouchableOpacity>
        </View>
      )}

      {/* Feature Highlights */}
      <View style={styles.featureList}>
        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#EEF2FF' }]}>
            <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Google Calendar Sync</Text>
            <Text style={styles.featureDesc}>Extracts upcoming events, scheduled times, and destination locations</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#F0FDF4' }]}>
            <Ionicons name="navigate-outline" size={18} color="#16A34A" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Live Traffic & Detour Models</Text>
            <Text style={styles.featureDesc}>Calibrated for Dhaka rush hours, flyovers, and route bottlenecks</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="rainy-outline" size={18} color={theme.colors.info} />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Precipitation & Rain Guard</Text>
            <Text style={styles.featureDesc}>Open-Meteo forecasts + 30-year climate baselines prevent waterlogging delays</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="sparkles-outline" size={18} color="#D97706" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Gemini AI Commute Reasoning</Text>
            <Text style={styles.featureDesc}>Synthesizes weather, traffic, and buffers into exact departure notifications</Text>
          </View>
        </View>
      </View>

      {/* Auth Action Buttons */}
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
          <Text style={styles.configBtnText}>Configure Supabase & API Settings</Text>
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
    marginBottom: 24,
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
    marginBottom: 12,
  },
  appName: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 300,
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
  featureList: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
    gap: 12,
    ...theme.shadows.card,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  featureDesc: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
    lineHeight: 15,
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
