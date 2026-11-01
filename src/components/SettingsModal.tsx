import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppSettings } from '../types';
import { getStoredSettings, saveStoredSettings } from '../services/storage';
import { resetSupabaseClient } from '../services/supabase';
import {
  CURRENT_APP_VERSION,
  CURRENT_BUILD_NUMBER,
  checkForAppUpdates,
  AppUpdateInfo,
} from '../services/AppUpdateService';
import { AppUpdateModal } from './AppUpdateModal';
import { theme } from '../config/theme';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (settings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ visible, onClose, onSaved }) => {
  const insets = useSafeAreaInsets();
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState('');
  const [openWeatherApiKey, setOpenWeatherApiKey] = useState('');
  const [googleClientId, setGoogleClientId] = useState('');
  const [bufferMinutes, setBufferMinutes] = useState('15');
  const [saving, setSaving] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);

  // Hidden / Masked Developer Controls
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSupabaseUrl, setShowSupabaseUrl] = useState(false);
  const [showSupabaseKey, setShowSupabaseKey] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showGoogleMapsKey, setShowGoogleMapsKey] = useState(false);
  const [showOpenWeatherKey, setShowOpenWeatherKey] = useState(false);
  const [showGoogleClientId, setShowGoogleClientId] = useState(false);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatusText(null);
    try {
      const info = await checkForAppUpdates();
      if (info.hasUpdate) {
        setUpdateInfo(info);
        setShowUpdateModal(true);
      } else if (info.checkFailed) {
        setUpdateStatusText(info.errorMessage || 'Could not reach update server.');
      } else {
        setUpdateStatusText(`You're on the latest version (v${CURRENT_APP_VERSION})`);
      }
    } catch (e: any) {
      setUpdateStatusText('Could not check updates.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    if (visible) {
      getStoredSettings().then((s) => {
        setSupabaseUrl(s.supabaseUrl || '');
        setSupabaseAnonKey(s.supabaseAnonKey || '');
        setGeminiApiKey(s.geminiApiKey || '');
        setGoogleMapsApiKey(s.googleMapsApiKey || '');
        setOpenWeatherApiKey(s.openWeatherApiKey || '');
        setGoogleClientId(s.googleClientId || '');
        setBufferMinutes(String(s.advanceNoticeBufferMinutes || 15));
      });
      // Always reset advanced collapsed state on modal open
      setShowAdvanced(false);
      setShowSupabaseUrl(false);
      setShowSupabaseKey(false);
      setShowGeminiKey(false);
      setShowGoogleMapsKey(false);
      setShowOpenWeatherKey(false);
      setShowGoogleClientId(false);
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveStoredSettings({
        supabaseUrl,
        supabaseAnonKey,
        geminiApiKey,
        googleMapsApiKey,
        openWeatherApiKey,
        googleClientId,
        advanceNoticeBufferMinutes: parseInt(bufferMinutes, 10) || 15,
      });
      resetSupabaseClient();
      onSaved(updated);
      onClose();
    } catch (e) {
      console.error('Failed to save configuration:', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={[styles.modalContent, { paddingBottom: Math.max(22, insets.bottom + 14) }]}>
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>App Settings & Preferences</Text>
              <Text style={styles.headerSubtitle}>System intelligence & departure controls</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
            {/* 1. Secure Pre-configured Services (Keys Hidden / Protected) */}
            <View style={styles.servicesContainer}>
              <Text style={styles.servicesHeader}>Cloud & AI Services</Text>

              {/* Gemini AI Status Card */}
              <View style={styles.secureCardGemini}>
                <View style={styles.secureCardHeader}>
                  <Ionicons name="sparkles" size={15} color={theme.colors.success} />
                  <Text style={styles.secureCardTitleGemini}>Gemini AI Commute Intelligence</Text>
                  <View style={styles.activePillGemini}>
                    <Text style={styles.activePillText}>ACTIVE</Text>
                  </View>
                </View>
                <Text style={styles.secureCardDescGemini}>
                  Pre-configured in environment. Synthesizes welcome greetings and context-aware departure alerts.
                </Text>
              </View>

              {/* Google Maps Status Card */}
              <View style={styles.secureCardMaps}>
                <View style={styles.secureCardHeader}>
                  <Ionicons name="map" size={15} color={theme.colors.info} />
                  <Text style={styles.secureCardTitleMaps}>Google Maps & Traffic Engine</Text>
                  <View style={styles.activePillMaps}>
                    <Text style={styles.activePillText}>ACTIVE</Text>
                  </View>
                </View>
                <Text style={styles.secureCardDescMaps}>
                  Pre-configured in environment. Computes live bottlenecks, transit distances, and traffic delays.
                </Text>
              </View>

              {/* Supabase Cloud Backend Card */}
              <View style={styles.secureCardSupabase}>
                <View style={styles.secureCardHeader}>
                  <Ionicons name="cloud-done" size={15} color={theme.colors.primary} />
                  <Text style={styles.secureCardTitleSupabase}>Supabase Cloud Backend</Text>
                  <View style={styles.activePillSupabase}>
                    <Text style={styles.activePillText}>ACTIVE</Text>
                  </View>
                </View>
                <Text style={styles.secureCardDescSupabase}>
                  Pre-configured in environment. Manages encrypted user sessions, OAuth, and alert synchronization.
                </Text>
              </View>

              {/* Weather & Doppler Card */}
              <View style={styles.secureCardWeather}>
                <View style={styles.secureCardHeader}>
                  <Ionicons name="rainy" size={15} color={theme.colors.info} />
                  <Text style={styles.secureCardTitleWeather}>Open-Meteo & Doppler Radar</Text>
                  <View style={styles.activePillWeather}>
                    <Text style={styles.activePillText}>ACTIVE</Text>
                  </View>
                </View>
                <Text style={styles.secureCardDescWeather}>
                  Zero-key required. Live precipitation, storm risk index, and hourly rain forecasting.
                </Text>
              </View>
            </View>

            {/* 2. User Departure Preferences */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Default Advance Notice Buffer (Minutes)</Text>
              <TextInput
                style={styles.input}
                value={bufferMinutes}
                onChangeText={setBufferMinutes}
                keyboardType="numeric"
                placeholder="15"
                placeholderTextColor={theme.colors.textMuted}
              />
              <Text style={styles.hint}>
                How many minutes before recommended departure you want to be alerted.
              </Text>
            </View>

            {/* 3. In-App OTA Update Section */}
            <View style={styles.updateCard}>
              <View style={styles.updateCardHeader}>
                <View>
                  <Text style={styles.updateCardTitle}>DynamicScheduler App</Text>
                  <Text style={styles.updateCardVersion}>v{CURRENT_APP_VERSION} (Build {CURRENT_BUILD_NUMBER})</Text>
                </View>
                <TouchableOpacity
                  style={styles.checkUpdateBtn}
                  onPress={handleCheckUpdate}
                  disabled={checkingUpdate}
                  activeOpacity={0.8}
                >
                  {checkingUpdate ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  ) : (
                    <>
                      <Ionicons name="refresh-outline" size={14} color={theme.colors.primary} />
                      <Text style={styles.checkUpdateBtnText}>Check Updates</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
              {updateStatusText && (
                <Text style={styles.updateStatusText}>{updateStatusText}</Text>
              )}
            </View>

            {/* 4. Collapsible Advanced / Developer Key Overrides (Hidden by default) */}
            <View style={styles.advancedSection}>
              <TouchableOpacity
                style={styles.advancedToggleBtn}
                onPress={() => setShowAdvanced(!showAdvanced)}
                activeOpacity={0.7}
              >
                <View style={styles.advancedToggleLeft}>
                  <Ionicons name="key-outline" size={15} color={theme.colors.textSecondary} />
                  <Text style={styles.advancedToggleText}>Custom API Keys (Developer)</Text>
                </View>
                <Ionicons
                  name={showAdvanced ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>

              {showAdvanced && (
                <View style={styles.advancedContent}>
                  <Text style={styles.advancedNote}>
                    All keys are secured and hidden by default. Only enter values here if you are overriding default cloud infrastructure.
                  </Text>

                  {/* Supabase URL Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Supabase Project URL</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={supabaseUrl}
                        onChangeText={setSupabaseUrl}
                        placeholder="https://your-project.supabase.co"
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showSupabaseUrl}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowSupabaseUrl(!showSupabaseUrl)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showSupabaseUrl ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Supabase Anon Key Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Supabase Anon Key</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={supabaseAnonKey}
                        onChangeText={setSupabaseAnonKey}
                        placeholder="eyJhbGciOi..."
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showSupabaseKey}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowSupabaseKey(!showSupabaseKey)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showSupabaseKey ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Gemini API Key Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Gemini API Key</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={geminiApiKey}
                        onChangeText={setGeminiApiKey}
                        placeholder="AIzaSy..."
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showGeminiKey}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowGeminiKey(!showGeminiKey)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showGeminiKey ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Google Maps API Key Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Google Maps API Key</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={googleMapsApiKey}
                        onChangeText={setGoogleMapsApiKey}
                        placeholder="AIzaSy..."
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showGoogleMapsKey}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowGoogleMapsKey(!showGoogleMapsKey)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showGoogleMapsKey ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* OpenWeather API Key Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>OpenWeather API Key (Optional)</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={openWeatherApiKey}
                        onChangeText={setOpenWeatherApiKey}
                        placeholder="Leave blank for built-in Open-Meteo"
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showOpenWeatherKey}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowOpenWeatherKey(!showOpenWeatherKey)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showOpenWeatherKey ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Google Client ID Field */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Google OAuth Client ID</Text>
                    <View style={styles.passwordRow}>
                      <TextInput
                        style={styles.passwordInput}
                        value={googleClientId}
                        onChangeText={setGoogleClientId}
                        placeholder="e.g. 123456789-abc.apps.googleusercontent.com"
                        placeholderTextColor={theme.colors.textMuted}
                        secureTextEntry={!showGoogleClientId}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => setShowGoogleClientId(!showGoogleClientId)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showGoogleClientId ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
            </View>

            <View style={{ height: 16 }} />
          </ScrollView>

          <AppUpdateModal
            visible={showUpdateModal}
            updateInfo={updateInfo}
            onClose={() => setShowUpdateModal(false)}
          />

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
              <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Settings'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 14,
    paddingHorizontal: 18,
    paddingBottom: 22,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.modal,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    marginTop: 10,
  },
  servicesContainer: {
    marginBottom: 12,
  },
  servicesHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 8,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: theme.colors.textPrimary,
    fontSize: 13,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: theme.colors.textPrimary,
    fontSize: 13,
  },
  eyeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    marginTop: 3,
  },
  secureCardGemini: {
    backgroundColor: theme.colors.successLight,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  secureCardMaps: {
    backgroundColor: theme.colors.infoLight,
    borderWidth: 1,
    borderColor: theme.colors.infoBorder,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  secureCardSupabase: {
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  secureCardWeather: {
    backgroundColor: theme.colors.infoLight,
    borderWidth: 1,
    borderColor: theme.colors.infoBorder,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  secureCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  secureCardTitleGemini: {
    color: theme.colors.successText,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  secureCardTitleMaps: {
    color: theme.colors.infoText,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  secureCardTitleSupabase: {
    color: theme.colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  secureCardTitleWeather: {
    color: theme.colors.infoText,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  activePillGemini: {
    backgroundColor: theme.colors.success,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  activePillMaps: {
    backgroundColor: theme.colors.info,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  activePillSupabase: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  activePillWeather: {
    backgroundColor: theme.colors.info,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  activePillText: {
    color: theme.colors.textInverse,
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  secureCardDescGemini: {
    color: theme.colors.successText,
    fontSize: 10.5,
    lineHeight: 15,
  },
  secureCardDescMaps: {
    color: theme.colors.infoText,
    fontSize: 10.5,
    lineHeight: 15,
  },
  secureCardDescSupabase: {
    color: theme.colors.primaryDark,
    fontSize: 10.5,
    lineHeight: 15,
  },
  secureCardDescWeather: {
    color: theme.colors.infoText,
    fontSize: 10.5,
    lineHeight: 15,
  },
  updateCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    marginTop: 4,
    marginBottom: 10,
  },
  updateCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  updateCardTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  updateCardVersion: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  checkUpdateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
  },
  checkUpdateBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  updateStatusText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 8,
  },
  advancedSection: {
    marginTop: 4,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
    overflow: 'hidden',
  },
  advancedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  advancedToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  advancedToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  advancedContent: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 10,
  },
  advancedNote: {
    fontSize: 10.5,
    color: theme.colors.textMuted,
    lineHeight: 14,
    marginBottom: 10,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    color: theme.colors.textInverse,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
