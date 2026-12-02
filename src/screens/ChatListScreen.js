import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/common/Avatar';
import { COLORS } from '../theme/colors';
import { Search, Plus, MessageSquarePlus, Phone } from 'lucide-react-native';

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const ChatListScreen = () => {
  const { user } = useAuth();
  const {
    chats,
    users,
    setActiveConversation,
    startDirectCall,
    loadData,
    theme,
    isDark,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  // Find other participant in a 1-on-1 chat
  const getChatDetails = (chat) => {
    if (chat.type === 'direct') {
      const other = chat.participants?.find((p) => p._id !== user?._id);
      return {
        name: other?.name || 'Direct Chat',
        avatarUser: other,
        status: other?.status || 'available',
        title: other?.title || other?.department,
      };
    }
    return {
      name: chat.name || 'Group Chat',
      avatarUser: { name: chat.name },
      status: null,
      title: `${chat.participants?.length || 0} members`,
    };
  };

  const filteredChats = chats.filter((c) => {
    const details = getChatDetails(c);
    return details.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Search & Actions Bar */}
      <View style={[styles.searchRow, { borderBottomColor: theme.border }]}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.inputBg, borderColor: theme.border },
          ]}
        >
          <Search size={16} color={theme.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search chats and contacts..."
            placeholderTextColor={theme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* Direct Chat List */}
      <FlatList
        data={filteredChats}
        keyExtractor={(item, index) =>
          String(item?._id || item?.id || `chat-${index}`)
        }
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          users.length > 0 ? (
            <View style={styles.quickContactsSection}>
              <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                Quick Connect & Call
              </Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={users}
                keyExtractor={(u, index) =>
                  String(u?._id || u?.id || u?.email || `user-${index}`)
                }
                contentContainerStyle={styles.horizontalContacts}
                renderItem={({ item: u }) => (
                  <TouchableOpacity
                    onPress={() => startDirectCall(u, 'audio')}
                    style={styles.contactChip}
                    activeOpacity={0.7}
                  >
                    <Avatar
                      name={u.name}
                      status={u.status || 'available'}
                      size={42}
                      fontSize={14}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.contactName, { color: theme.text }]}
                    >
                      {u.name.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const details = getChatDetails(item);
          const unread = Number(item.unreadCounts?.[user?._id] || 0);
          const lastMsg =
            item.lastMessage?.message &&
            typeof item.lastMessage.message === 'object'
              ? item.lastMessage.message
              : item.lastMessage;
          const previewText =
            lastMsg?.text ||
            lastMsg?.content ||
            lastMsg?.body ||
            (lastMsg?.attachments?.length ? '📎 Attachment' : '') ||
            'No messages yet. Tap to chat!';
          const lastTime =
            lastMsg?.createdAt || lastMsg?.timestamp || item.updatedAt;

          return (
            <TouchableOpacity
              onPress={() => setActiveConversation(item)}
              style={[
                styles.chatItem,
                {
                  backgroundColor:
                    unread > 0
                      ? isDark
                        ? '#1E202B'
                        : '#F4F6FF'
                      : theme.surface,
                  borderBottomColor: theme.border,
                },
              ]}
              activeOpacity={0.7}
            >
              <Avatar
                name={details.name}
                status={details.status}
                size={48}
                fontSize={16}
                bgColor={COLORS.primary}
              />

              <View style={styles.chatInfo}>
                <View style={styles.chatTopLine}>
                  <Text
                    numberOfLines={1}
                    style={[styles.chatName, { color: theme.text }]}
                  >
                    {details.name}
                  </Text>
                  <Text
                    style={[
                      styles.chatTime,
                      {
                        color: unread > 0 ? COLORS.primary : theme.textMuted,
                        fontWeight: unread > 0 ? '700' : '400',
                      },
                    ]}
                  >
                    {formatTime(lastTime)}
                  </Text>
                </View>

                <View style={styles.chatBottomLine}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.chatPreview,
                      {
                        color: unread > 0 ? theme.text : theme.textSecondary,
                        fontWeight: unread > 0 ? '700' : '400',
                      },
                    ]}
                  >
                    {previewText}
                  </Text>

                  {unread > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>
                        {unread > 99 ? '99+' : unread}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MessageSquarePlus size={44} color={COLORS.primary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No Conversations Yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
              Start a new direct chat or choose a colleague from above.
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
  searchRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  listContent: {
    paddingBottom: 24,
  },
  quickContactsSection: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150, 150, 150, 0.15)',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  horizontalContacts: {
    gap: 14,
  },
  contactChip: {
    alignItems: 'center',
    width: 58,
  },
  contactName: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  chatInfo: {
    flex: 1,
  },
  chatTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  chatName: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  chatTime: {
    fontSize: 11,
  },
  chatBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chatPreview: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  unreadBadge: {
    backgroundColor: '#C4314B',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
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
    marginTop: 14,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
});
