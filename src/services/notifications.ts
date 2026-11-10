import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ScheduledDeparturePlan, DepartureAlarm } from '../types';
import { NOTIFICATION_CHANNELS } from '../config/constants';

// Configure notification behavior when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Initialize notification channels on Android and request permission
 */
export const initializeNotifications = async (): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('Notification permission not granted.');
      return false;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.DEPARTURE_ALERTS, {
        name: 'Context-Aware Departure Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6366F1',
        sound: 'default',
        enableVibrate: true,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.DEPARTURE_ALARM, {
        name: 'Exact Departure Alarm',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500, 250, 500],
        lightColor: '#EF4444',
        sound: 'default',
        enableVibrate: true,
      });
    }

    return true;
  } catch (err) {
    console.warn('Notification initialization error:', err);
    return false;
  }
};

/**
 * Schedules an advance notification for a departure plan
 */
export const scheduleDepartureNotification = async (
  plan: ScheduledDeparturePlan
): Promise<string | null> => {
  try {
    const hasPermission = await initializeNotifications();
    if (!hasPermission) return null;

    const departureDate = new Date(plan.calculatedDepartureTime);
    const now = new Date();

    // Trigger time: if departure time is in the past or within 10 seconds, trigger in 5 seconds
    const secondsUntilDeparture = Math.max(5, Math.round((departureDate.getTime() - now.getTime()) / 1000));

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: plan.analysis.notificationTitle,
        body: plan.analysis.contextAwareExplanation,
        sound: true,
        data: {
          eventId: plan.eventId,
          eventTitle: plan.eventTitle,
          destination: plan.destination,
          reasons: plan.analysis.reasons,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntilDeparture,
      },
    });

    return notificationId;
  } catch (err) {
    console.warn('Failed to schedule departure notification:', err);
    return null;
  }
};

/**
 * Triggers an immediate test context-aware alert to verify system on device
 */
export const sendImmediateTestAlert = async (
  eventTitle: string,
  explanation: string
): Promise<void> => {
  if (Platform.OS === 'web') {
    console.info(`[Web Notice] Test departure alert: ${eventTitle} - ${explanation}`);
    return;
  }
  try {
    await initializeNotifications();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🚨 Dynamic Departure Alert: ${eventTitle}`,
        body: explanation,
        sound: true,
      },
      trigger: null, // immediate
    });
  } catch (err) {
    console.warn('Failed to send immediate test alert:', err);
  }
};

/**
 * Schedules an exact departure alarm notification
 */
export const scheduleAlarmNotification = async (
  alarm: DepartureAlarm
): Promise<string | null> => {
  try {
    const hasPermission = await initializeNotifications();
    if (!hasPermission) return null;

    const triggerDate = new Date(alarm.alarmTriggerTime);
    const now = new Date();
    const secondsUntilAlarm = Math.max(
      1,
      Math.round((triggerDate.getTime() - now.getTime()) / 1000)
    );

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⏰ Departure Alarm: ${alarm.title}`,
        body: `Time to leave for ${alarm.destination}! Tap to view route and traffic.`,
        sound: true,
        data: {
          isAlarm: true,
          alarmId: alarm.id,
          ringtoneId: alarm.ringtoneId,
          destination: alarm.destination,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntilAlarm,
        channelId: NOTIFICATION_CHANNELS.DEPARTURE_ALARM,
      },
    });

    return notificationId;
  } catch (err) {
    console.warn('Failed to schedule alarm notification:', err);
    return null;
  }
};

/**
 * Cancels a scheduled alarm notification
 */
export const cancelAlarmNotification = async (notificationId?: string): Promise<void> => {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (err) {
    console.warn('Failed to cancel alarm notification:', err);
  }
};
