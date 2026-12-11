import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  ScrollView,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../config/theme';
import { VoiceScheduleResult } from '../types';
import { parseVoiceScheduleCommand } from '../services/gemini';

interface VoiceAssistantModalProps {
  visible: boolean;
  onClose: () => void;
  onScheduleTrip: (destination: string, targetTime: Date, title?: string, isDirectAlarm?: boolean) => void;
}

const SAMPLE_COMMANDS = [
  'Class at North South University tomorrow at 2 PM',
  'Important meeting at Dhanmondi 27 tomorrow at 4:30 PM',
  'Doctor appointment in Gulshan next Thursday at 5 PM',
  'Set alarm for 7:30 AM tomorrow',
  'Wake me up at 8:00 AM',
];

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  visible,
  onClose,
  onScheduleTrip,
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [customText, setCustomText] = useState<string>('');
  const [processing, setProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<VoiceScheduleResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation while listening
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isListening) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => {
      if (animation) animation.stop();
    };
  }, [isListening]);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setTranscript('');
      setCustomText('');
      setResult(null);
      setErrorMsg(null);
      setIsListening(false);
    } else {
      stopListening();
    }
  }, [visible]);

  // Speak AI confirmation using Chrome SpeechSynthesis
  const speakConfirmation = (textToSpeak: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel(); // Stop any pending speech
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.warn('Speech synthesis unavailable:', e);
      }
    }
  };

  // Start speech recognition in Chrome Web
  const startListening = () => {
    setErrorMsg(null);
    setResult(null);
    setTranscript('');

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setErrorMsg('Web Speech Recognition is not supported in this browser. Please use Google Chrome or type below.');
        return;
      }

      try {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.abort();
          } catch {}
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: any) => {
          let currentTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript;
          }
          setTranscript(currentTranscript);
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition error:', event.error);
          setIsListening(false);
          if (event.error === 'not-allowed') {
            setErrorMsg('Microphone access blocked. Click the lock icon in Chrome address bar to allow microphone, or type your schedule below.');
          } else if (event.error === 'no-speech') {
            setErrorMsg('No speech detected. Please speak clearly into your microphone.');
          } else {
            setErrorMsg(`Recognition notice: ${event.error}. You can also type below.`);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err: any) {
        console.error('Failed to start speech recognition:', err);
        setIsListening(false);
        setErrorMsg('Could not initialize microphone. Please ensure microphone permissions are granted in Chrome.');
      }
    } else {
      setErrorMsg('Native mobile speech module is best tested on Chrome Web or via direct input.');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  };

  // Process command through Gemini / Heuristic Parser
  const handleProcessCommand = async (commandToParse?: string) => {
    const textToProcess = (commandToParse || transcript || customText).trim();
    if (!textToProcess) {
      setErrorMsg('Please speak or type a schedule request first.');
      return;
    }

    stopListening();
    setProcessing(true);
    setErrorMsg(null);

    try {
      const parsed = await parseVoiceScheduleCommand(textToProcess);
      setResult(parsed);
      speakConfirmation(parsed.spokenConfirmation);
    } catch (err) {
      console.error('Voice parsing error:', err);
      setErrorMsg('Failed to parse voice command. Please try again or tap one of the suggested schedules.');
    } finally {
      setProcessing(false);
    }
  };

  // Confirm and apply schedule to the app
  const handleConfirmSchedule = (forceDirectAlarm?: boolean) => {
    if (!result) return;
    const targetDate = new Date(result.targetTime);
    const useDirectAlarm = forceDirectAlarm !== undefined ? forceDirectAlarm : Boolean(result.isDirectAlarm);
    onScheduleTrip(result.destination, targetDate, result.title, useDirectAlarm);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="mic" size={18} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.title}>AI Voice Commute Assistant</Text>
                <Text style={styles.subtitle}>Speak or type your destination and arrival time</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
            {/* Listening Section */}
            <View style={styles.micSection}>
              <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim }] }]}>
                <TouchableOpacity
                  style={[styles.micButton, isListening ? styles.micButtonListening : null]}
                  onPress={isListening ? stopListening : startListening}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={isListening ? 'stop' : 'mic'}
                    size={36}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </Animated.View>

              <Text style={styles.micStatusText}>
                {isListening
                  ? 'Listening in Chrome... Speak now'
                  : 'Tap the microphone to speak'}
              </Text>
              <Text style={styles.micHintText}>
                e.g., "Class at North South University tomorrow at 2 PM"
              </Text>
            </View>

            {/* Live Transcript Preview */}
            {(transcript.length > 0 || isListening) && (
              <View style={styles.transcriptBox}>
                <View style={styles.transcriptHeader}>
                  <Text style={styles.transcriptLabel}>LIVE TRANSCRIPT</Text>
                  {isListening && (
                    <View style={styles.listeningBadge}>
                      <View style={styles.redDot} />
                      <Text style={styles.listeningBadgeText}>RECORDING</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.transcriptText}>
                  {transcript || 'Awaiting voice input...'}
                </Text>
                {!isListening && transcript.length > 0 && !result && (
                  <TouchableOpacity
                    style={styles.processTranscriptBtn}
                    onPress={() => handleProcessCommand(transcript)}
                    disabled={processing}
                  >
                    {processing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                        <Text style={styles.processTranscriptBtnText}>Process Schedule</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Error Message */}
            {errorMsg && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={theme.colors.danger} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* Parsed Result Card */}
            {result && (
              <View style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <View style={styles.resultHeaderLeft}>
                    <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                    <Text style={styles.resultTitle}>
                      {result.isDirectAlarm ? 'Direct Alarm Detected' : 'Commute Schedule Detected'}
                    </Text>
                  </View>
                  <View style={styles.confidenceBadge}>
                    <Text style={styles.confidenceBadgeText}>
                      {result.isDirectAlarm ? 'ALARM' : 'TRIP'}
                    </Text>
                  </View>
                </View>

                <View style={styles.resultField}>
                  <Text style={styles.resultFieldLabel}>
                    {result.isDirectAlarm ? 'ALARM LABEL' : 'EVENT'}
                  </Text>
                  <Text style={styles.resultFieldValue}>{result.title}</Text>
                </View>

                {!result.isDirectAlarm && (
                  <View style={styles.resultField}>
                    <Text style={styles.resultFieldLabel}>DESTINATION</Text>
                    <Text style={styles.resultFieldValue}>📍 {result.destination}</Text>
                  </View>
                )}

                <View style={styles.resultField}>
                  <Text style={styles.resultFieldLabel}>
                    {result.isDirectAlarm ? 'ALARM TIME' : 'TARGET ARRIVAL TIME'}
                  </Text>
                  <Text style={styles.resultFieldValue}>
                    ⏰ {new Date(result.targetTime).toLocaleDateString([], {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    at{' '}
                    {new Date(result.targetTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                {!result.isDirectAlarm && (
                  <View style={styles.commuteNoticeBox}>
                    <Ionicons name="information-circle-outline" size={14} color={theme.colors.info} />
                    <Text style={styles.commuteNoticeText}>
                      Commute Alarm calculates live traffic and weather so the alarm rings with enough lead time to reach on time by{' '}
                      {new Date(result.targetTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                    </Text>
                  </View>
                )}

                <View style={styles.calendarSyncNoticeBox}>
                  <Ionicons name="calendar-outline" size={13} color="#059669" />
                  <Text style={styles.calendarSyncNoticeText}>
                    Syncs directly to your connected Google Calendar with departure reminders
                  </Text>
                </View>

                <View style={styles.spokenQuoteBox}>
                  <Ionicons name="volume-medium" size={16} color={theme.colors.primary} />
                  <Text style={styles.spokenQuoteText}>{result.spokenConfirmation}</Text>
                </View>

                {result.isDirectAlarm ? (
                  <TouchableOpacity
                    style={styles.applyBtn}
                    onPress={() => handleConfirmSchedule(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="alarm" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.applyBtnText}>
                      Set Alarm for {new Date(result.targetTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.actionButtonsContainer}>
                    <TouchableOpacity
                      style={styles.applyBtn}
                      onPress={() => handleConfirmSchedule(false)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="car-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.applyBtnText}>Set Commute & Departure Alarm</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.secondaryApplyBtn}
                      onPress={() => handleConfirmSchedule(true)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="alarm-outline" size={15} color={theme.colors.primary} style={{ marginRight: 6 }} />
                      <Text style={styles.secondaryApplyBtnText}>
                        Or Ring Exactly at {new Date(result.targetTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* Manual Text Input & Quick Suggestions */}
            <View style={styles.manualSection}>
              <Text style={styles.manualSectionTitle}>OR TYPE YOUR REQUEST</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Exam at AIUB next Sunday at 10 AM"
                  placeholderTextColor={theme.colors.textMuted}
                  value={customText}
                  onChangeText={setCustomText}
                  onSubmitEditing={() => handleProcessCommand(customText)}
                />
                <TouchableOpacity
                  style={styles.sendBtn}
                  onPress={() => handleProcessCommand(customText)}
                  disabled={processing || !customText.trim()}
                  activeOpacity={0.7}
                >
                  {processing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>

              {/* Sample Chips */}
              <Text style={styles.suggestionsTitle}>QUICK PRESETS FOR TESTING:</Text>
              <View style={styles.chipsRow}>
                {SAMPLE_COMMANDS.map((cmd, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.chip}
                    onPress={() => {
                      setCustomText(cmd);
                      handleProcessCommand(cmd);
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="flash-outline" size={12} color={theme.colors.primary} style={{ marginRight: 4 }} />
                    <Text style={styles.chipText}>{cmd}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '90%',
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 18,
  },
  micSection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  pulseCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(79, 70, 229, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  micButtonListening: {
    backgroundColor: theme.colors.danger,
    shadowColor: theme.colors.danger,
  },
  micStatusText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 14,
  },
  micHintText: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    marginTop: 3,
    textAlign: 'center',
  },
  transcriptBox: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  transcriptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  transcriptLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: theme.colors.textSecondary,
  },
  listeningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  redDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.danger,
    marginRight: 4,
  },
  listeningBadgeText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: theme.colors.danger,
  },
  transcriptText: {
    fontSize: 13,
    color: theme.colors.textPrimary,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  processTranscriptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  processTranscriptBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  errorText: {
    fontSize: 11.5,
    color: theme.colors.danger,
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
  },
  resultCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(16, 185, 129, 0.15)',
  },
  resultHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#065F46',
    marginLeft: 6,
  },
  confidenceBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  confidenceBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.5,
  },
  resultField: {
    marginBottom: 8,
  },
  resultFieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  resultFieldValue: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  spokenQuoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  spokenQuoteText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginLeft: 8,
    flex: 1,
    fontStyle: 'italic',
  },
  commuteNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 10,
    gap: 6,
  },
  commuteNoticeText: {
    flex: 1,
    fontSize: 10.5,
    color: '#0369A1',
    lineHeight: 14,
    fontWeight: '500',
  },
  calendarSyncNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 10,
    gap: 6,
  },
  calendarSyncNoticeText: {
    flex: 1,
    fontSize: 10.5,
    color: '#047857',
    fontWeight: '600',
    lineHeight: 14,
  },
  actionButtonsContainer: {
    flexDirection: 'column',
    gap: 8,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryApplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 9,
    borderRadius: 8,
  },
  secondaryApplyBtnText: {
    color: theme.colors.primary,
    fontWeight: '600',
    fontSize: 12,
  },
  manualSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  manualSectionTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    color: theme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: 42,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 12.5,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsTitle: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textMuted,
    marginTop: 12,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
  },
});
