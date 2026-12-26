import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  StyleSheet,
} from 'react-native';
import { MessageSquare, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { COLORS } from '../theme/colors';
import { Header } from '../components/common/Header';
import { BottomTabs } from '../components/navigation/BottomTabs';
import { ChatListScreen } from './ChatListScreen';
import { ConversationScreen } from './ConversationScreen';
import { TeamsScreen } from './TeamsScreen';
import { CallsScreen } from './CallsScreen';
import { ActivityScreen } from './ActivityScreen';
import { ProfileScreen } from './ProfileScreen';
import { OutgoingCallModal } from '../components/call/OutgoingCallModal';
import { IncomingCallModal } from '../components/call/IncomingCallModal';
import { ActiveCallModal } from '../components/call/ActiveCallModal';

export const MainApp = () => {
  const {
    insets,
    isKeyboardVisible,
    androidBottomPadding,
    handleContainerLayout,
  } = useKeyboardAvoidance();
  const {
    currentTab,
    setCurrentTab,
    goBackTab,
    activeConversation,
    setActiveConversation,
    inAppNotification,
    dismissNotification,
    openChatById,
    openChannelById,
    theme,
    isDark,
  } = useApp();

  // Hardware back button handling: close conversation -> previous tab -> root exit
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeConversation) {
        setActiveConversation(null);
        return true;
      }
      if (typeof goBackTab === 'function' && goBackTab()) {
        return true;
      }
      if (currentTab !== 'chat') {
        setCurrentTab('chat');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeConversation, setActiveConversation, goBackTab, currentTab, setCurrentTab]);

  const handleNotificationPress = () => {
    const notif = inAppNotification;
    dismissNotification();
    if (!notif) return;
    if (notif.chatId) {
      openChatById(notif.chatId);
    } else if (notif.channelId) {
      openChannelById(notif.channelId, notif.brandId);
    } else if (notif.type === 'teams') {
      setCurrentTab('teams');
    } else if (notif.type === 'activity') {
      setCurrentTab('activity');
    }
  };

  const renderTabContent = () => {
    switch (currentTab) {
      case 'activity':
        return <ActivityScreen />;
      case 'chat':
        return <ChatListScreen />;
      case 'teams':
        return <TeamsScreen />;
      case 'calls':
        return <CallsScreen />;
      case 'profile':
        return <ProfileScreen />;
      default:
        return <ChatListScreen />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {activeConversation ? (
        <ConversationScreen />
      ) : (
        <View
          onLayout={handleContainerLayout}
          style={[styles.shell, { paddingBottom: androidBottomPadding }]}
        >
          <KeyboardAvoidingView
            style={styles.shell}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            enabled={Platform.OS === 'ios'}
          >
            {/* Top ConnectX Header */}
            <Header />

            {/* Active Tab Screen */}
            <View style={styles.mainContent}>{renderTabContent()}</View>

            {/* Bottom Tabs Navigation (hidden while typing so composers sit directly above keyboard) */}
            {!isKeyboardVisible && <BottomTabs />}
          </KeyboardAvoidingView>
        </View>
      )}

      {/* Global Calling Modals (Microsoft Teams Direct Calling) */}
      <OutgoingCallModal />
      <IncomingCallModal />
      <ActiveCallModal />

      {/* In-App Chat / Activity Notification Banner */}
      {inAppNotification && (
        <TouchableOpacity
          onPress={handleNotificationPress}
          activeOpacity={0.9}
          style={[
            styles.toastBanner,
            {
              top: Math.max(insets.top + 8, 16),
              backgroundColor: isDark ? '#242736' : '#FFFFFF',
              borderColor: COLORS.primary,
            },
          ]}
        >
          <View style={styles.toastIcon}>
            <MessageSquare size={18} color="#FFFFFF" />
          </View>
          <View style={styles.toastContent}>
            <Text
              numberOfLines={1}
              style={[styles.toastTitle, { color: theme.text }]}
            >
              {inAppNotification.title}
            </Text>
            <Text
              numberOfLines={2}
              style={[styles.toastBody, { color: theme.textSecondary }]}
            >
              {inAppNotification.body}
            </Text>
          </View>
          <TouchableOpacity
            onPress={dismissNotification}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.toastClose}
          >
            <X size={16} color={theme.textMuted} />
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  shell: {
    flex: 1,
    flexDirection: 'column',
  },
  mainContent: {
    flex: 1,
  },
  toastBanner: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 999,
  },
  toastIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastContent: {
    flex: 1,
  },
  toastTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  toastBody: {
    fontSize: 12,
    marginTop: 1,
  },
  toastClose: {
    padding: 4,
  },
});
