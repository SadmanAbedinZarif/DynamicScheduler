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
    <ScrollView contentContainerStyle={styles.container}>
      {/* Top Brand Hero */}
      <View style={styles.brandHero}>
        <View style={styles.logoBadge}>
          <MaterialCommunityIcons name="clock-time-four" size={40} color="#818CF8" />
        </View>
        <Text style={styles.appName}>DynamicScheduler</Text>
        <Text style={styles.tagline}>
          Context-Aware Commute & Calendar Intelligence Powered by Gemini AI
        </Text>
      </View>

      {/* Feature Highlights */}
      <View style={styles.featureList}>
        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#4338CA30' }]}>
            <MaterialCommunityIcons name="google" size={18} color="#818CF8" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Google Calendar Integration</Text>
            <Text style={styles.featureDesc}>Syncs your upcoming events & destinations automatically.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#0284C730' }]}>
            <MaterialCommunityIcons name="weather-pouring" size={18} color="#38BDF8" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Live Rain & Weather Guard</Text>
            <Text style={styles.featureDesc}>Detects precipitation probability and adjusts buffer times.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#D9770630' }]}>
            <Ionicons name="car-sport" size={18} color="#FBBF24" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Google Maps Traffic Intelligence</Text>
            <Text style={styles.featureDesc}>Calculates live road bottlenecks from your exact phone GPS.</Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={[styles.featureIcon, { backgroundColor: '#05966930' }]}>
            <MaterialCommunityIcons name="brain" size={18} color="#34D399" />
          </View>
          <View style={styles.featureText}>
            <Text style={styles.featureTitle}>Gemini AI Early Departure Alerts</Text>
            <Text style={styles.featureDesc}>Notifies you with explicit reasons why you need to leave early.</Text>
          </View>
        </View>
      </View>

      {errorMessage && (
        <View style={styles.errorBox}>
          <Ionicons name="warning" size={16} color="#FCA5A5" />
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
            <ActivityIndicator color="#0F172A" />
          ) : (
            <>
              <MaterialCommunityIcons name="google" size={20} color="#EA4335" />
              <Text style={styles.googleBtnText}>Sign in with Google (Supabase)</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.demoBtn}
          onPress={handleDemoSignIn}
          disabled={loadingGoogle || loadingDemo}
          activeOpacity={0.8}
        >
          {loadingDemo ? (
            <ActivityIndicator color="#818CF8" />
          ) : (
            <>
              <MaterialCommunityIcons name="flash" size={18} color="#818CF8" />
              <Text style={styles.demoBtnText}>Try Demo Mode (Instant MVP Access)</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.configBtn} onPress={onOpenSettings} activeOpacity={0.7}>
          <Ionicons name="key-outline" size={14} color="#94A3B8" />
          <Text style={styles.configBtnText}>Configure API Keys (Gemini / Maps / Supabase)</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#0B0F19',
    paddingHorizontal: 24,
    paddingVertical: 40,
    justifyContent: 'center',
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1E1B4B',
    borderWidth: 2,
    borderColor: '#4338CA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  appName: {
    color: '#F8FAFC',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tagline: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    maxWidth: 320,
  },
  featureList: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '700',
  },
  featureDesc: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7F1D1D40',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#991B1B',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    flex: 1,
  },
  actionSection: {
    gap: 12,
  },
  googleBtn: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 10,
  },
  googleBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  demoBtn: {
    backgroundColor: '#1E1B4B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#3730A3',
  },
  demoBtnText: {
    color: '#C7D2FE',
    fontSize: 14,
    fontWeight: '600',
  },
  configBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 6,
    marginTop: 6,
  },
  configBtnText: {
    color: '#94A3B8',
    fontSize: 12,
  },
});
