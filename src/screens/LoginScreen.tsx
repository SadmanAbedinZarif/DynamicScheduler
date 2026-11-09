import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { signInWithGoogle, signInWithDemo } from '../services/supabase';
import { UserProfile } from '../types';
import { theme } from '../config/theme';

interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
  onOpenSettings?: () => void;
  settingsVersion?: number;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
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
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Brand Logo & Name */}
        <View style={styles.brandHero}>
          <View style={styles.logoBadge}>
            <MaterialCommunityIcons name="clock-time-four" size={32} color={theme.colors.primary} />
          </View>
          <Text style={styles.appName}>DynamicScheduler</Text>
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

        {/* Action Buttons: Sign in with Google & Demo Mode Only */}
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
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 36,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1.5,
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
    marginBottom: 16,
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
    gap: 12,
  },
  googleBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 10,
    ...theme.shadows.card,
  },
  googleBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  demoBtn: {
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  demoBtnText: {
    color: theme.colors.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
});
