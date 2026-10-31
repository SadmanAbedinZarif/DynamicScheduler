import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  AppUpdateInfo,
  DownloadProgress,
  canInstallUnknownApps,
  openInstallPermissionSettings,
  triggerInAppUpdate,
} from '../services/AppUpdateService';
import { theme } from '../config/theme';

interface AppUpdateModalProps {
  visible: boolean;
  updateInfo: AppUpdateInfo | null;
  onClose: () => void;
}

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({
  visible,
  updateInfo,
  onClose,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress>({ percent: 0, bytesRead: 0, totalBytes: 0 });
  const [hasInstallPermission, setHasInstallPermission] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (visible && Platform.OS === 'android') {
      canInstallUnknownApps().then(setHasInstallPermission);
    }
  }, [visible]);

  if (!updateInfo) return null;

  const handleStartUpdate = async () => {
    setErrorMessage(null);

    // On Android 8.0+, verify unknown sources install permission
    if (Platform.OS === 'android') {
      const allowed = await canInstallUnknownApps();
      if (!allowed) {
        setHasInstallPermission(false);
        await openInstallPermissionSettings();
        return;
      }
    }

    setDownloading(true);
    setProgress({ percent: 0, bytesRead: 0, totalBytes: 0 });

    try {
      await triggerInAppUpdate(
        updateInfo.downloadUrl,
        updateInfo.latestVersion,
        (p) => {
          setProgress(p);
        }
      );
      // Close modal after triggering installer
      setTimeout(() => {
        setDownloading(false);
        onClose();
      }, 1500);
    } catch (err: any) {
      console.error('Update install error:', err);
      setErrorMessage(err?.message || 'Failed to download update.');
      setDownloading(false);
    }
  };

  const formatMb = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0 MB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header Badge */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="cloud-download-outline" size={26} color={theme.colors.primary} />
            </View>
            <View style={styles.headerText}>
              <View style={styles.badgeRow}>
                <Text style={styles.title}>Update Available</Text>
                <View style={styles.versionBadge}>
                  <Text style={styles.versionBadgeText}>v{updateInfo.latestVersion}</Text>
                </View>
              </View>
              <Text style={styles.subTitle}>
                Current version: v{updateInfo.currentVersion}
              </Text>
            </View>
          </View>

          {/* Release Notes */}
          <View style={styles.body}>
            <Text style={styles.sectionHeading}>What's New</Text>
            <View style={styles.notesBox}>
              <Text style={styles.notesText}>{updateInfo.releaseNotes}</Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="hardware-chip-outline" size={14} color={theme.colors.textSecondary} />
                <Text style={styles.metaText}>Optimized Build: {updateInfo.apkSizeMb || '< 35 MB'}</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="shield-checkmark-outline" size={14} color="#16A34A" />
                <Text style={styles.metaText}>Verified Package</Text>
              </View>
            </View>

            {/* Error Message */}
            {errorMessage && (
              <View style={styles.errorBox}>
                <Ionicons name="warning" size={14} color={theme.colors.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* Download Progress Bar */}
            {downloading && (
              <View style={styles.progressContainer}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>Downloading APK...</Text>
                  <Text style={styles.progressPercent}>{progress.percent}%</Text>
                </View>
                <View style={styles.progressBarTrack}>
                  <View style={[styles.progressBarFill, { width: `${Math.min(100, Math.max(0, progress.percent))}%` }]} />
                </View>
                {progress.totalBytes > 0 && (
                  <Text style={styles.progressDetails}>
                    {formatMb(progress.bytesRead)} / {formatMb(progress.totalBytes)}
                  </Text>
                )}
              </View>
            )}

            {!hasInstallPermission && (
              <View style={styles.permissionNotice}>
                <Ionicons name="information-circle-outline" size={15} color={theme.colors.warning} />
                <Text style={styles.permissionNoticeText}>
                  Please allow "Install unknown apps" in Settings to complete the update.
                </Text>
              </View>
            )}
          </View>

          {/* Actions */}
          <View style={styles.footer}>
            {!downloading && (
              <TouchableOpacity style={styles.laterBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.laterBtnText}>Later</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.installBtn, downloading && styles.installBtnDisabled]}
              onPress={handleStartUpdate}
              disabled={downloading}
              activeOpacity={0.85}
            >
              {downloading ? (
                <>
                  <ActivityIndicator size="small" color={theme.colors.textInverse} />
                  <Text style={styles.installBtnText}>Installing...</Text>
                </>
              ) : !hasInstallPermission ? (
                <>
                  <Ionicons name="settings-outline" size={16} color={theme.colors.textInverse} />
                  <Text style={styles.installBtnText}>Grant Permission</Text>
                </>
              ) : (
                <>
                  <Ionicons name="download-outline" size={16} color={theme.colors.textInverse} />
                  <Text style={styles.installBtnText}>
                    {Platform.OS === 'web' ? 'Download APK' : 'Update & Install Now'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    width: '100%',
    maxWidth: 420,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: '#F8FAFC',
    gap: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  versionBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  versionBadgeText: {
    color: theme.colors.textInverse,
    fontSize: 11,
    fontWeight: '700',
  },
  subTitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  body: {
    padding: 18,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  notesBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  notesText: {
    fontSize: 13,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
  },
  progressContainer: {
    marginTop: 6,
    marginBottom: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 4,
  },
  progressDetails: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 4,
    textAlign: 'right',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.dangerLight,
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
    gap: 6,
  },
  errorText: {
    color: theme.colors.dangerText,
    fontSize: 11,
    flex: 1,
  },
  permissionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
    gap: 6,
  },
  permissionNoticeText: {
    color: '#B45309',
    fontSize: 11,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 10,
  },
  laterBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  laterBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  installBtn: {
    flex: 2,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
  },
  installBtnDisabled: {
    opacity: 0.7,
  },
  installBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.colors.textInverse,
  },
});
