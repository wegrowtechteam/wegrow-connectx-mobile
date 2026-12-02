import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/common/Avatar';
import { EmojiPickerModal } from '../components/common/EmojiPickerModal';
import { COLORS } from '../theme/colors';
import {
  Hash,
  MessageCircle,
  Smile,
  Send,
  Layers,
  Sparkles,
} from 'lucide-react-native';

export const TeamsScreen = () => {
  const { user } = useAuth();
  const {
    currentBrand,
    setCurrentBrand,
    channels,
    currentChannel,
    setCurrentChannel,
    channelMessages,
    unreadChannelCounts,
    sendChannelPost,
    theme,
    isDark,
  } = useApp();

  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const brandKeys = Object.keys(COLORS.brands);
  const brandChannels = channels.filter(
    (ch) => !ch.brandId || ch.brandId === currentBrand
  );
  const visibleChannels = brandChannels.length > 0 ? brandChannels : channels;
  const canPost = Boolean((postContent.trim() || postTitle.trim()) && currentChannel);

  const handleSelectBrand = (brandKey) => {
    setCurrentBrand(brandKey);
    const nextChannels = channels.filter(
      (ch) => !ch.brandId || ch.brandId === brandKey
    );
    if (nextChannels.length > 0) {
      setCurrentChannel(nextChannels[0]);
    }
  };

  const handlePost = async () => {
    if (!canPost || posting) return;
    setPosting(true);
    try {
      const ok = await sendChannelPost(postContent.trim(), postTitle.trim());
      if (ok) {
        setPostTitle('');
        setPostContent('');
      }
    } finally {
      setPosting(false);
    }
  };

  const handleSelectEmoji = (emoji) => {
    setPostContent((prev) => prev + emoji);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Brand Switcher Pill Bar */}
      <View style={[styles.brandBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={styles.brandRow}>
          {brandKeys.map((key) => {
            const b = COLORS.brands[key];
            const isSelected = currentBrand === key;
            const brandUnread = channels
              .filter((ch) => ch.brandId === key)
              .reduce((sum, ch) => sum + (Number(unreadChannelCounts?.[ch._id]) || 0), 0);

            return (
              <TouchableOpacity
                key={key}
                onPress={() => handleSelectBrand(key)}
                style={[
                  styles.brandPill,
                  {
                    backgroundColor: isSelected
                      ? b.color
                      : isDark
                        ? '#242428'
                        : '#F0F2F6',
                    borderColor: isSelected ? b.color : theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.brandDot,
                    { backgroundColor: isSelected ? '#FFFFFF' : b.color },
                  ]}
                />
                <Text
                  style={[
                    styles.brandPillText,
                    {
                      color: isSelected
                        ? '#FFFFFF'
                        : isDark
                          ? '#C0C0C8'
                          : '#404048',
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                >
                  {b.name}
                </Text>
                {brandUnread > 0 && (
                  <View style={styles.unreadPillBadge}>
                    <Text style={styles.unreadPillText}>
                      {brandUnread > 99 ? '99+' : brandUnread}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Channel Horizontal Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.channelsScroll}
        >
          {visibleChannels.map((ch) => {
            const isChannelActive = currentChannel?._id === ch._id;
            const activeBrandColor = COLORS.brands[currentBrand]?.color || COLORS.primary;
            const chUnread = Number(unreadChannelCounts?.[ch._id] || 0);

            return (
              <TouchableOpacity
                key={ch._id}
                onPress={() => setCurrentChannel(ch)}
                style={[
                  styles.channelChip,
                  {
                    backgroundColor: isChannelActive
                      ? isDark
                        ? 'rgba(91, 95, 199, 0.25)'
                        : 'rgba(91, 95, 199, 0.12)'
                      : 'transparent',
                    borderColor: isChannelActive
                      ? activeBrandColor
                      : theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Hash
                  size={14}
                  color={isChannelActive ? activeBrandColor : theme.textMuted}
                />
                <Text
                  style={[
                    styles.channelChipText,
                    {
                      color: isChannelActive ? activeBrandColor : theme.textSecondary,
                      fontWeight: isChannelActive ? '700' : '500',
                    },
                  ]}
                >
                  {ch.name}
                </Text>
                {chUnread > 0 && (
                  <View style={styles.unreadPillBadge}>
                    <Text style={styles.unreadPillText}>
                      {chUnread > 99 ? '99+' : chUnread}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Channel Post Feed */}
      <FlatList
        data={channelMessages}
        keyExtractor={(item, index) =>
          String(item?._id || item?.id || `${item?.createdAt || 'post'}-${index}`)
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.feedContent}
        ListHeaderComponent={
          currentChannel ? (
            <View style={[styles.channelHeaderCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.channelHeaderTop}>
                <Hash size={20} color={COLORS.brands[currentBrand]?.color || COLORS.primary} />
                <Text style={[styles.channelTitle, { color: theme.text }]}>
                  {currentChannel.name}
                </Text>
              </View>
              <Text style={[styles.channelDesc, { color: theme.textSecondary }]}>
                {currentChannel.description || 'Welcome to the channel! Share updates, files, and collaborate.'}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const authorName =
            item.sender?.name || item.user?.name || item.author?.name || 'Member';
          const authorDept =
            item.sender?.department || item.user?.department || 'WeGrow Team';
          const postHeading = item.subject || item.title;
          const postBody = item.text || item.content || item.body || '';
          const postTime = item.createdAt || item.timestamp || Date.now();

          return (
            <View
              style={[
                styles.postCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              {/* Post Author Bar */}
              <View style={styles.postAuthorRow}>
                <Avatar
                  name={authorName}
                  status={item.sender?.status || item.user?.status}
                  size={36}
                  fontSize={13}
                  bgColor={COLORS.primary}
                />
                <View style={styles.authorMeta}>
                  <Text style={[styles.authorName, { color: theme.text }]}>
                    {authorName}
                  </Text>
                  <Text style={[styles.authorDept, { color: theme.textMuted }]}>
                    {authorDept} • {new Date(postTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>

              {/* Optional Title / Subject */}
              {postHeading ? (
                <Text style={[styles.postTitle, { color: theme.text }]}>
                  {postHeading}
                </Text>
              ) : null}

              {/* Post Content */}
              {postBody ? (
                <Text style={[styles.postContent, { color: theme.text }]}>
                  {postBody}
                </Text>
              ) : null}

              {/* Post Footer Actions */}
              <View style={[styles.postFooter, { borderTopColor: theme.border }]}>
                <TouchableOpacity style={styles.replyAction} activeOpacity={0.7}>
                  <MessageCircle size={15} color={theme.textSecondary} />
                  <Text style={[styles.replyActionText, { color: theme.textSecondary }]}>
                    Reply in thread
                  </Text>
                </TouchableOpacity>

                {item.reactions && item.reactions.length > 0 && (
                  <View style={styles.reactionsRow}>
                    {item.reactions.map((r, idx) => (
                      <View key={idx} style={[styles.reactionPill, { backgroundColor: theme.reactionBg }]}>
                        <Text style={{ fontSize: 11 }}>{r.emoji} {r.users?.length || 1}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyFeed}>
            <Sparkles size={40} color={COLORS.primary} />
            <Text style={[styles.emptyFeedTitle, { color: theme.text }]}>
              Start a Conversation in #{currentChannel?.name || 'channel'}
            </Text>
            <Text style={[styles.emptyFeedSubtitle, { color: theme.textMuted }]}>
              Be the first to share an update, announce project news, or start a discussion.
            </Text>
          </View>
        }
      />

      {/* Post Composer Bar */}
      <View
        style={[
          styles.composerCard,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
          },
        ]}
      >
        <TextInput
          style={[styles.composerTitleInput, { color: theme.text }]}
          placeholder="Subject / Title (optional)"
          placeholderTextColor={theme.textMuted}
          value={postTitle}
          onChangeText={setPostTitle}
        />

        <View style={styles.composerBodyRow}>
          <TextInput
            style={[styles.composerContentInput, { color: theme.text }]}
            placeholder="Start a new post..."
            placeholderTextColor={theme.textMuted}
            value={postContent}
            onChangeText={setPostContent}
            multiline
          />

          <View style={styles.composerActions}>
            <TouchableOpacity
              onPress={() => setShowEmojiPicker(true)}
              style={styles.composerEmojiBtn}
            >
              <Smile size={20} color={theme.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePost}
              disabled={!canPost || posting}
              style={[
                styles.composerSendBtn,
                {
                  backgroundColor:
                    canPost && !posting
                      ? COLORS.brands[currentBrand]?.color || COLORS.primary
                      : isDark
                        ? '#2C2D35'
                        : '#E0E2EC',
                },
              ]}
              activeOpacity={0.8}
            >
              <Send size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <EmojiPickerModal
        visible={showEmojiPicker}
        onClose={() => setShowEmojiPicker(false)}
        onSelectEmoji={handleSelectEmoji}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  brandBar: {
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  brandPillText: {
    fontSize: 12,
  },
  channelsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  channelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  channelChipText: {
    fontSize: 12,
  },
  unreadPillBadge: {
    backgroundColor: '#C4314B',
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  feedContent: {
    padding: 16,
    paddingBottom: 24,
  },
  channelHeaderCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  channelHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  channelTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  channelDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  postCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  authorMeta: {
    flex: 1,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '700',
  },
  authorDept: {
    fontSize: 11,
  },
  postTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  postContent: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  postFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  replyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  replyActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  reactionsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  reactionPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  emptyFeed: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyFeedTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyFeedSubtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  composerCard: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  composerTitleInput: {
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 4,
    marginBottom: 4,
  },
  composerBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerContentInput: {
    flex: 1,
    fontSize: 13,
    maxHeight: 80,
    paddingVertical: 4,
  },
  composerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  composerEmojiBtn: {
    padding: 6,
  },
  composerSendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
