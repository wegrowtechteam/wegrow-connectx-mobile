import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Avatar } from '../components/common/Avatar';
import { COLORS } from '../theme/colors';
import {
  AtSign,
  CheckCheck,
  Bell,
  MessageSquare,
  PhoneCall,
  Sparkles,
} from 'lucide-react-native';

export const ActivityScreen = () => {
  const {
    activities,
    markActivityRead,
    markAllActivitiesRead,
    openChatById,
    openChannelById,
    theme,
    isDark,
  } = useApp();

  const handleActivityPress = (activity) => {
    markActivityRead(activity._id);
    const linkApp = activity.link?.app;
    const targetId = activity.link?.targetId;

    if (activity.chatId || (linkApp === 'chat' && targetId)) {
      openChatById(activity.chatId || targetId);
    } else if (activity.channelId || (linkApp === 'teams' && targetId)) {
      const chId = activity.channelId || targetId;
      const brandGuess = typeof chId === 'string' && chId.includes('-') ? chId.split('-')[0] : null;
      openChannelById(chId, brandGuess);
    }
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case 'mention':
        return <AtSign size={16} color="#FF6A13" />;
      case 'call':
        return <PhoneCall size={16} color="#2F7D4F" />;
      default:
        return <MessageSquare size={16} color="#5B5FC7" />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Top Action Header */}
      <View style={[styles.topBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={styles.titleRow}>
          <Bell size={18} color="#5B5FC7" />
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            Activity & Notifications
          </Text>
        </View>

        {activities.length > 0 && (
          <TouchableOpacity
            onPress={markAllActivitiesRead}
            style={styles.markAllBtn}
            activeOpacity={0.7}
          >
            <CheckCheck size={16} color="#5B5FC7" />
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Feed List */}
      <FlatList
        data={activities}
        keyExtractor={(item, index) =>
          String(item?._id || item?.id || `${item?.createdAt || 'act'}-${index}`)
        }
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const senderName =
            item.actor?.name || item.sender?.name || 'Someone';
          const bodyText =
            item.body || item.text || item.title || 'New notification';
          const titleText = item.title || senderName;
          const isUnread = !item.isRead;

          return (
            <TouchableOpacity
              onPress={() => handleActivityPress(item)}
              style={[
                styles.activityCard,
                {
                  backgroundColor: isUnread
                    ? isDark
                      ? '#20222C'
                      : '#F2F4FD'
                    : theme.surface,
                  borderBottomColor: theme.border,
                },
              ]}
              activeOpacity={0.7}
            >
              <View style={styles.avatarWrap}>
                <Avatar
                  name={senderName}
                  size={42}
                  fontSize={14}
                  bgColor={COLORS.primary}
                />
                <View style={styles.iconBadge}>
                  {getActivityIcon(item.type)}
                </View>
              </View>

              <View style={styles.cardInfo}>
                <View style={styles.topMeta}>
                  <Text
                    numberOfLines={1}
                    style={[styles.senderName, { color: theme.text, flex: 1, marginRight: 8 }]}
                  >
                    {titleText}
                  </Text>
                  <Text style={[styles.timeText, { color: theme.textMuted }]}>
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                <Text
                  numberOfLines={2}
                  style={[
                    styles.activityText,
                    {
                      color: isUnread ? theme.text : theme.textSecondary,
                      fontWeight: isUnread ? '600' : '400',
                    },
                  ]}
                >
                  {bodyText}
                </Text>

                {item.type === 'mention' && (
                  <View style={styles.mentionEmailBadge}>
                    <Text style={styles.mentionEmailText}>
                      📧 Email notification delivered via Resend
                    </Text>
                  </View>
                )}
              </View>

              {isUnread && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Sparkles size={40} color={COLORS.primary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              All Caught Up!
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
              When someone mentions you (@Name), calls you, or replies, notifications will appear here.
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markAllText: {
    color: '#5B5FC7',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 24,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  avatarWrap: {
    position: 'relative',
  },
  iconBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cardInfo: {
    flex: 1,
  },
  topMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  senderName: {
    fontSize: 14,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 11,
  },
  activityText: {
    fontSize: 13,
    lineHeight: 18,
  },
  mentionEmailBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 106, 19, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  mentionEmailText: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: '700',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#5B5FC7',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
