import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ChatMessage, ChatContext, ChatbotParsedEvent } from '../types';
import { sendGeminiChatMessage } from '../services/gemini';
import { theme } from '../config/theme';

interface GeminiChatCardProps {
  context: ChatContext;
  onEventDetected?: (event: ChatbotParsedEvent) => void;
}

const FAQ_CHIPS = [
  { id: 'nsu_class', label: '🎓 Sunday 8 AM class at NSU', prompt: 'Sunday 8 AM class at NSU' },
  { id: 'schedule', label: '📅 Check my upcoming schedule', prompt: 'Check my upcoming schedule' },
  { id: 'traffic', label: '🚗 Any traffic delays?', prompt: 'Are there any live traffic delays on my route today?' },
  { id: 'rain', label: '🌧️ Will it rain today?', prompt: 'Is it going to rain today along my commute?' },
  { id: 'leave', label: '⏰ When should I leave?', prompt: 'When should I depart for my next scheduled event?' },
];

export const GeminiChatCard: React.FC<GeminiChatCardProps> = ({ context, onEventDetected }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-bot',
      sender: 'gemini',
      text: `Hello ${context.user.name.split(' ')[0] || 'there'}! I'm your Gemini AI Commute & Voice Scheduler. Speak 🎙️ or type your schedule (e.g. **"Sunday 8 AM class at NSU"**), or check live traffic & rain below!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const recognitionRef = useRef<any>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation when listening
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isListening) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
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

  // Chrome Web Speech Recognition
  const startListening = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        alert('Web Speech Recognition is not supported in this browser. Please use Google Chrome or type below.');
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
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: any) => {
          const transcript = event.results[0]?.[0]?.transcript || '';
          if (transcript.trim()) {
            setInputText(transcript);
            handleSendMessage(transcript);
          }
        };

        recognition.onerror = (event: any) => {
          console.warn('[Speech] Recognition notice:', event.error);
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        console.error('[Speech] Start error:', err);
        setIsListening(false);
      }
    } else {
      alert('Voice dictation is available in Chrome browser. You can type your request directly below.');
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

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || loading) return;

    stopListening();

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const result = await sendGeminiChatMessage(query, messages, context);
      const geminiMessage: ChatMessage = {
        id: `gem-${Date.now()}`,
        sender: 'gemini',
        text: result.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, geminiMessage]);

      if (result.detectedEvent) {
        console.log('[Chatbot] Event detected in message:', result.detectedEvent);
        onEventDetected?.(result.detectedEvent);
      }
    } catch (err) {
      console.error('[Chatbot] Send message error:', err);
      const fallbackMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'gemini',
        text: 'I encountered an issue connecting to Gemini. Please verify your connection and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackMessage]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        sender: 'gemini',
        text: `Chat reset. Speak 🎙️ or type your schedule (e.g. "Sunday 8 AM class at NSU") anytime!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <View style={styles.cardContainer}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="robot" size={18} color="#FFFFFF" />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.title}>AI Copilot & Voice Scheduler</Text>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>LIVE AI • VOICE</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>Speak or chat to schedule events & calculate alarms</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={handleClearChat}
            activeOpacity={0.7}
            accessibilityLabel="Clear Chat"
          >
            <Ionicons name="trash-outline" size={14} color={theme.colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => setIsExpanded(!isExpanded)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {isExpanded && (
        <>
          {/* Quick Preset Prompts */}
          <View style={styles.faqSection}>
            <Text style={styles.faqHeaderLabel}>QUICK PROMPTS</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.faqScrollContent}
            >
              {FAQ_CHIPS.map((chip) => (
                <TouchableOpacity
                  key={chip.id}
                  style={[
                    styles.faqChip,
                    chip.id === 'nsu_class' && styles.highlightFaqChip,
                  ]}
                  onPress={() => handleSendMessage(chip.prompt)}
                  disabled={loading}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.faqChipText,
                      chip.id === 'nsu_class' && styles.highlightFaqChipText,
                    ]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Messages Container */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesContainer}
            contentContainerStyle={styles.messagesContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <View
                  key={msg.id}
                  style={[styles.messageRow, isUser ? styles.userRow : styles.geminiRow]}
                >
                  {!isUser && (
                    <View style={styles.botAvatar}>
                      <MaterialCommunityIcons name="robot" size={13} color={theme.colors.primary} />
                    </View>
                  )}
                  <View
                    style={[
                      styles.bubble,
                      isUser ? styles.userBubble : styles.geminiBubble,
                    ]}
                  >
                    <Text
                      style={[
                        styles.messageText,
                        isUser ? styles.userMessageText : styles.geminiMessageText,
                      ]}
                    >
                      {msg.text}
                    </Text>
                    <Text
                      style={[
                        styles.timestampText,
                        isUser ? styles.userTimestamp : styles.geminiTimestamp,
                      ]}
                    >
                      {msg.timestamp}
                    </Text>
                  </View>
                </View>
              );
            })}

            {loading && (
              <View style={[styles.messageRow, styles.geminiRow]}>
                <View style={styles.botAvatar}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                </View>
                <View style={[styles.bubble, styles.geminiBubble, styles.loadingBubble]}>
                  <Text style={styles.loadingText}>Gemini is analyzing your schedule and route...</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Live Listening Banner */}
          {isListening && (
            <View style={styles.listeningBanner}>
              <View style={styles.recordingDot} />
              <Text style={styles.listeningText}>Listening in Chrome... Speak your schedule now</Text>
              <TouchableOpacity onPress={stopListening} style={styles.stopPill}>
                <Text style={styles.stopPillText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Unified Input Bar: Text + Mic + Send */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
          >
            <View style={styles.inputBar}>
              <TextInput
                style={styles.textInput}
                value={inputText}
                onChangeText={setInputText}
                placeholder={
                  isListening
                    ? 'Listening... speak now'
                    : 'Type or speak: "Sunday 8 AM class at NSU"...'
                }
                placeholderTextColor={theme.colors.textMuted}
                onSubmitEditing={() => handleSendMessage()}
                returnKeyType="send"
                editable={!loading}
              />

              {/* Integrated Voice Microphone Button */}
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity
                  style={[styles.micBtn, isListening && styles.micBtnListening]}
                  onPress={isListening ? stopListening : startListening}
                  activeOpacity={0.7}
                  accessibilityLabel="Voice dictate schedule"
                >
                  <Ionicons
                    name={isListening ? 'stop' : 'mic'}
                    size={16}
                    color={isListening ? '#EF4444' : theme.colors.primary}
                  />
                </TouchableOpacity>
              </Animated.View>

              {/* Send Button */}
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (!inputText.trim() || loading) && styles.sendBtnDisabled,
                ]}
                onPress={() => handleSendMessage()}
                disabled={!inputText.trim() || loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={theme.colors.textInverse} />
                ) : (
                  <Ionicons name="arrow-up" size={16} color={theme.colors.textInverse} />
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    gap: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: theme.colors.primary,
  },
  liveBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: theme.colors.surfaceMuted,
  },
  faqSection: {
    marginTop: 10,
    marginBottom: 6,
  },
  faqHeaderLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  faqScrollContent: {
    gap: 6,
    paddingRight: 8,
  },
  faqChip: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  highlightFaqChip: {
    backgroundColor: '#EEF2FF',
    borderColor: theme.colors.primaryBorder,
  },
  faqChipText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  highlightFaqChipText: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  messagesContainer: {
    maxHeight: 220,
    minHeight: 100,
    backgroundColor: theme.colors.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    marginVertical: 8,
  },
  messagesContent: {
    gap: 8,
    paddingBottom: 4,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  geminiRow: {
    justifyContent: 'flex-start',
  },
  botAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  bubble: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '85%',
  },
  userBubble: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 2,
  },
  geminiBubble: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderBottomLeftRadius: 2,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontStyle: 'italic',
  },
  messageText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  userMessageText: {
    color: theme.colors.textInverse,
    fontWeight: '500',
  },
  geminiMessageText: {
    color: theme.colors.textPrimary,
  },
  timestampText: {
    fontSize: 9,
    marginTop: 3,
    alignSelf: 'flex-end',
  },
  userTimestamp: {
    color: '#E0E7FF',
  },
  geminiTimestamp: {
    color: theme.colors.textMuted,
  },
  listeningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 6,
    gap: 8,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  listeningText: {
    fontSize: 11.5,
    color: '#B91C1C',
    fontWeight: '600',
    flex: 1,
  },
  stopPill: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stopPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
    marginTop: 2,
  },
  textInput: {
    flex: 1,
    fontSize: 12.5,
    color: theme.colors.textPrimary,
    paddingVertical: 6,
  },
  micBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnListening: {
    backgroundColor: '#FEE2E2',
  },
  sendBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: theme.colors.border,
  },
});
