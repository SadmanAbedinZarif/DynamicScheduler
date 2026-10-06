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
import { Ionicons } from '@expo/vector-icons';
import { AppSettings } from '../types';
import { getStoredSettings, saveStoredSettings } from '../services/storage';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (settings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ visible, onClose, onSaved }) => {
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState('');
  const [openWeatherApiKey, setOpenWeatherApiKey] = useState('');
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
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>API Keys & Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionSubtitle}>
              Configure your API keys below or leave blank to utilize built-in test & demo engines.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Gemini AI API Key</Text>
              <TextInput
                style={styles.input}
                value={geminiApiKey}
                onChangeText={setGeminiApiKey}
                placeholder="AIzaSy..."
                placeholderTextColor="#475569"
                secureTextEntry
              />
              <Text style={styles.hint}>Used for personalized welcome & context reasoning.</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Google Maps API Key</Text>
              <TextInput
                style={styles.input}
                value={googleMapsApiKey}
                onChangeText={setGoogleMapsApiKey}
                placeholder="AIzaSy..."
                placeholderTextColor="#475569"
                secureTextEntry
              />
              <Text style={styles.hint}>Used for live traffic duration & Directions API.</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Supabase Project URL</Text>
              <TextInput
                style={styles.input}
                value={supabaseUrl}
                onChangeText={setSupabaseUrl}
                placeholder="https://your-project.supabase.co"
                placeholderTextColor="#475569"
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
                placeholderTextColor="#475569"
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
                placeholderTextColor="#475569"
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
                placeholderTextColor="#475569"
              />
            </View>

            <View style={{ height: 20 }} />
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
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
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
  },
  form: {
    marginTop: 12,
  },
  sectionSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 16,
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  hint: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 14,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#94A3B8',
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
