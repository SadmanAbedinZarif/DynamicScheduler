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
import { getStoredSettings, saveStoredSettings, getStoredUser } from '../services/storage';
import { fetchUserSettings, saveUserSettings } from '../services/userSettings';
import { UserSettingsRecord } from '../types';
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
  userId?: string;
  onClose: () => void;
  onSaved: (settings: AppSettings, userSettings?: UserSettingsRecord) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ visible, userId, onClose, onSaved }) => {
  const insets = useSafeAreaInsets();
  const [bufferMinutes, setBufferMinutes] = useState('15');
  const [homeLocation, setHomeLocation] = useState('Bashundhara R/A, Dhaka');
  const [saving, setSaving] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);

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
        setBufferMinutes(String(s.advanceNoticeBufferMinutes || 15));
      });
      getStoredUser().then((u) => {
        const uid = userId || u?.id || 'demo-user-123';
        fetchUserSettings(uid).then((us) => {
          if (us) {
            setHomeLocation(us.home_location || 'Bashundhara R/A, Dhaka');
            if (us.prep_buffer) setBufferMinutes(String(us.prep_buffer));
          }
        });
      });
      setUpdateStatusText(null);
    }
  }, [visible, userId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const buffer = parseInt(bufferMinutes, 10) || 15;
      const updated = await saveStoredSettings({
        advanceNoticeBufferMinutes: buffer,
      });

      const currentUser = await getStoredUser();
      const effectiveUserId = userId || currentUser?.id || 'demo-user-123';
      const userSettingsRecord: UserSettingsRecord = {
        user_id: effectiveUserId,
        home_location: homeLocation.trim() || 'Bashundhara R/A, Dhaka',
        prep_buffer: buffer,
      };

      await saveUserSettings(userSettingsRecord);
      onSaved(updated, userSettingsRecord);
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
              <Text style={styles.label}>Home Location / Commute Origin</Text>
              <TextInput
                style={styles.input}
                value={homeLocation}
                onChangeText={setHomeLocation}
                placeholder="e.g. Bashundhara R/A, Dhaka"
                placeholderTextColor={theme.colors.textMuted}
              />
              <Text style={styles.hint}>
                Your default departure location saved to your profile in Supabase with RLS.
              </Text>
            </View>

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
