import { Platform, Vibration } from 'react-native';

let Notifications = null;

if (Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    if (Notifications?.setNotificationHandler) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    }
  } catch (e) {
    Notifications = null;
  }
}

const CHAT_CHANNEL_ID = 'chat_messages';

class NotificationService {
  constructor() {
    this.initialized = false;
  }

  async init() {
    if (this.initialized || !Notifications || Platform.OS === 'web') return;
    this.initialized = true;

    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHAT_CHANNEL_ID, {
          name: 'Chat Messages',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 180, 100, 180],
          lightColor: '#5B5FC7',
          sound: 'default',
        });
      }

      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      if (existingStatus !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    } catch (e) {
      console.warn('[Notifications] Init error:', e?.message || e);
    }
  }

  async showChatNotification({ title, body, data = {} }) {
    if (Platform.OS !== 'web') {
      try {
        Vibration.vibrate(120);
      } catch (e) {
        // ignore vibration errors
      }
    }

    if (!Notifications || Platform.OS === 'web') return;

    try {
      await this.init();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: title || 'New Message',
          body: body || '',
          data,
          sound: 'default',
          ...(Platform.OS === 'android' ? { channelId: CHAT_CHANNEL_ID } : {}),
        },
        trigger: null,
      });
    } catch (e) {
      console.warn('[Notifications] Local notification error:', e?.message || e);
    }
  }

  async setBadgeCount(count) {
    if (!Notifications || Platform.OS === 'web') return;
    try {
      await Notifications.setBadgeCountAsync(Math.max(0, Number(count) || 0));
    } catch (e) {
      // ignore unsupported badge platforms
    }
  }

  async getInitialNotificationData() {
    if (!Notifications || Platform.OS === 'web') return null;
    try {
      const response = await Notifications.getLastNotificationResponseAsync();
      return response?.notification?.request?.content?.data || null;
    } catch (e) {
      return null;
    }
  }

  addTapListener(callback) {
    if (!Notifications || Platform.OS === 'web') {
      return { remove: () => {} };
    }
    try {
      return Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response?.notification?.request?.content?.data || {};
        callback(data);
      });
    } catch (e) {
      return { remove: () => {} };
    }
  }
}

export const notificationService = new NotificationService();
