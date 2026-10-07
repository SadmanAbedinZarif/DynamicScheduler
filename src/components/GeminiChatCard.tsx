import React, { useState, useRef } from 'react';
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
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ChatMessage, ChatContext } from '../types';
import { sendGeminiChatMessage } from '../services/gemini';
import { theme } from '../config/theme';

interface GeminiChatCardProps {
  context: ChatContext;
}

const FAQ_CHIPS = [
  { id: 'schedule', label: '📅 Check my upcoming schedule', prompt: 'Check my upcoming schedule' },
  { id: 'traffic', label: '🚗 Any traffic delays?', prompt: 'Are there any live traffic delays on my route today?' },
  { id: 'rain', label: '🌧️ Will it rain today?', prompt: 'Is it going to rain today along my commute?' },
  { id: 'leave', label: '⏰ When should I leave?', prompt: 'When should I depart for my next scheduled event?' },
];

export const GeminiChatCard: React.FC<GeminiChatCardProps> = ({ context }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-bot',
      sender: 'gemini',
      text: `Hello ${context.user.name.split(' ')[0] || 'there'}! I'm your Gemini Commute & Schedule copilot. Tap **"Check my upcoming schedule"** below or ask me anything about your meetings, route traffic, or weather!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const scrollViewRef = useRef<ScrollView>(null);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || loading) return;

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    // Auto-scroll
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const reply = await sendGeminiChatMessage(query, messages, context);
      const geminiMessage: ChatMessage = {
        id: `gem-${Date.now()}`,
        sender: 'gemini',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, geminiMessage]);
    } catch {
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
        text: `Chat reset. Ask me to check your upcoming schedule or query live route conditions anytime!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <View style={styles.cardContainer}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="creation" size={16} color={theme.colors.primary} />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Talk with Gemini</Text>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>LIVE AI</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>Ask about your schedule, traffic & weather</Text>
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
          {/* FAQ Quick Prompts */}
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
                  style={[styles.faqChip, chip.id === 'schedule' && styles.primaryFaqChip]}
                  onPress={() => handleSendMessage(chip.prompt)}
                  disabled={loading}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.faqChipText,
                      chip.id === 'schedule' && styles.primaryFaqChipText,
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
                  <Text style={styles.loadingText}>Gemini is analyzing your schedule...</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Chat Input Bar */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
          >
            <View style={styles.inputBar}>
              <TextInput
                style={styles.textInput}
                value={inputText}
                onChangeText={setInputText}
                placeholder="Ask Gemini about your calendar or route..."
                placeholderTextColor={theme.colors.textMuted}
                onSubmitEditing={() => handleSendMessage()}
                returnKeyType="send"
                editable={!loading}
              />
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
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
    ...theme.shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: theme.colors.success,
  },
  liveBadgeText: {
    color: theme.colors.successText,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerActionBtn: {
    padding: 6,
  },
  faqSection: {
    marginTop: 12,
    marginBottom: 8,
  },
  faqHeaderLabel: {
    color: theme.colors.textMuted,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  faqScrollContent: {
    gap: 6,
  },
  faqChip: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  primaryFaqChip: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primaryBorder,
  },
  faqChipText: {
    color: theme.colors.textPrimary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  primaryFaqChipText: {
    color: theme.colors.primaryText,
    fontWeight: '700',
  },
  messagesContainer: {
    maxHeight: 240,
    minHeight: 120,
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
    maxWidth: '84%',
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
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 8,
    marginTop: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 12.5,
    color: theme.colors.textPrimary,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: theme.colors.border,
  },
});
