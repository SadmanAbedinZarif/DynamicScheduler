import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../types';
import { theme } from '../config/theme';

interface HeaderProps {
  user: UserProfile;
  onOpenSettings: () => void;
  onOpenVoiceAssistant?: () => void;
  onOpenHistory?: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({ user, onOpenSettings, onOpenVoiceAssistant, onOpenHistory, onLogout }) => {
  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.left}>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.appName}>DynamicScheduler</Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user.email}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          {onOpenVoiceAssistant && (
            <TouchableOpacity
              style={[styles.iconButton, styles.voiceButton]}
              onPress={onOpenVoiceAssistant}
              activeOpacity={0.7}
              accessibilityLabel="AI Voice Commute Assistant"
            >
              <Ionicons name="mic" size={17} color={theme.colors.primary} />
            </TouchableOpacity>
          )}

          {onOpenHistory && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onOpenHistory}
              activeOpacity={0.7}
              accessibilityLabel="Travel & Commute History"
            >
              <Ionicons name="time-outline" size={18} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.iconButton}
            onPress={onOpenSettings}
            activeOpacity={0.7}
            accessibilityLabel="Settings"
          >
            <Ionicons name="settings-outline" size={17} color={theme.colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.iconButton, styles.logoutButton]}
            onPress={onLogout}
            activeOpacity={0.7}
            accessibilityLabel="Log Out"
          >
            <Ionicons name="log-out-outline" size={17} color={theme.colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 820,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: theme.colors.primaryBorder,
  },
  avatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: theme.colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  userInfo: {
    marginLeft: 10,
    flex: 1,
  },
  appName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  userEmail: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    marginTop: 0.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceButton: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primaryBorder,
  },
  logoutButton: {
    backgroundColor: theme.colors.dangerLight,
    borderColor: theme.colors.dangerBorder,
  },
});
