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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppSettings } from '../types';
import { getStoredSettings, saveStoredSettings } from '../services/storage';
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
            <Text style={styles.headerTitle}>API Keys & Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionSubtitle}>
              Configure custom API keys or leave blank to utilize built-in test & demo engines.
            </Text>

            {/* Gemini AI Status Card */}
            <View style={styles.secureCardGemini}>
              <View style={styles.secureCardHeader}>
                <Ionicons name="shield-checkmark" size={15} color={theme.colors.success} />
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

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Google OAuth Client ID</Text>
              <TextInput
                style={styles.input}
                value={googleClientId}
                onChangeText={setGoogleClientId}
                placeholder="e.g. 123456789-abc.apps.googleusercontent.com"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>From Google Cloud Console. Needed for Google Sign-In & Calendar sync.</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Supabase Project URL</Text>
              <TextInput
                style={styles.input}
                value={supabaseUrl}
                onChangeText={setSupabaseUrl}
                placeholder="https://your-project.supabase.co"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Supabase Anon Key</Text>
              <TextInput
                style={styles.input}
                value={supabaseAnonKey}
                onChangeText={setSupabaseAnonKey}
                placeholder="eyJhbGciOi..."
                placeholderTextColor={theme.colors.textMuted}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>OpenWeather API Key (Optional)</Text>
              <TextInput
                style={styles.input}
                value={openWeatherApiKey}
                onChangeText={setOpenWeatherApiKey}
                placeholder="Leave blank for built-in Open-Meteo"
                placeholderTextColor={theme.colors.textMuted}
                secureTextEntry
              />
              <Text style={styles.hint}>Built-in Open-Meteo handles precipitation if left empty.</Text>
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
            </View>

            <View style={{ height: 16 }} />
          </ScrollView>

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
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    marginBottom: 12,
    lineHeight: 16,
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
    marginBottom: 10,
  },
  secureCardMaps: {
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
