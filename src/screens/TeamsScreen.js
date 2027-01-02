import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { Avatar } from '../components/common/Avatar';
import { EmojiPickerModal } from '../components/common/EmojiPickerModal';
import { COLORS } from '../theme/colors';
import {
  Hash,
  MessageCircle,
  Smile,
  Send,
  Sparkles,
  X,
  Pencil,
  Trash2,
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
    sendChannelReply,
    toggleChatReaction,
    editMessage,
    deleteMessage,
    deleteMessageForMe,
    theme,
    isDark,
  } = useApp();

  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [editingReply, setEditingReply] = useState(null);
  const [reactingPostId, setReactingPostId] = useState(null);

  const getChannelUnread = (ch) => {
    const key = ch?.id || ch?._id;
    return Number(unreadChannelCounts?.[key] || unreadChannelCounts?.[ch?._id] || 0);
  };

  const threadListRef = useRef(null);
  const {
    insets: modalInsets,
    isKeyboardVisible: isThreadKeyboardVisible,
    androidBottomPadding: threadBottomPadding,
    handleContainerLayout: handleThreadLayout,
  } = useKeyboardAvoidance({
    onShow: () => {
      setTimeout(() => threadListRef.current?.scrollToEnd({ animated: true }), 50);
    },
  });

  const brandKeys = Object.keys(COLORS.brands);
  const brandChannels = channels.filter(
    (ch) => !ch.brandId || ch.brandId === currentBrand
  );
  const visibleChannels = brandChannels.length > 0 ? brandChannels : channels;
  const topLevelPosts = channelMessages.filter((m) => !m.parentMessageId);
  const activeThreadPost = activeThreadId
    ? topLevelPosts.find((m) => String(m?._id || m?.id) === String(activeThreadId)) || null
    : null;
  const activeThreadReplies = Array.isArray(activeThreadPost?.replies)
    ? activeThreadPost.replies
    : [];
  const canPost = Boolean((postContent.trim() || postTitle.trim()) && currentChannel);

  const handleSendReply = async () => {
    if (!activeThreadPost || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      if (editingReply) {
        const ok = await editMessage(editingReply._id || editingReply.id, replyText.trim());
        if (ok) {
          setEditingReply(null);
          setReplyText('');
        }
        return;
      }
      const ok = await sendChannelReply(
        activeThreadPost._id || activeThreadPost.id,
        replyText.trim()
      );
      if (ok) {
        setReplyText('');
        setTimeout(() => threadListRef.current?.scrollToEnd({ animated: true }), 50);
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleDeleteReply = (rep) => {
    Alert.alert(
      'Delete Reply',
      'Choose how to delete this reply.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete for me',
          onPress: () => deleteMessageForMe(rep._id || rep.id, activeThreadPost?._id || activeThreadPost?.id),
        },
        {
          text: 'Delete for everyone',
          style: 'destructive',
          onPress: () => deleteMessage(rep._id || rep.id, activeThreadPost?._id || activeThreadPost?.id),
        },
      ]
    );
  };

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
      if (editingPost) {
        const ok = await editMessage(
          editingPost._id || editingPost.id,
          postContent.trim(),
          postTitle.trim()
        );
        if (ok) {
          setEditingPost(null);
          setPostTitle('');
          setPostContent('');
        }
        return;
      }
      const ok = await sendChannelPost(postContent.trim(), postTitle.trim());
      if (ok) {
        setPostTitle('');
        setPostContent('');
      }
    } finally {
      setPosting(false);
    }
  };

  const handleStartEditPost = (post) => {
    setEditingPost(post);
    setPostTitle(post.subject || post.title || '');
    setPostContent(post.text || post.content || post.body || '');
  };

  const handleDeletePost = (post) => {
    Alert.alert(
      'Delete Post',
      'Choose how to delete this post.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete for me',
          onPress: () => deleteMessageForMe(post._id || post.id),
        },
        {
          text: 'Delete for everyone',
          style: 'destructive',
          onPress: () => deleteMessage(post._id || post.id),
        },
      ]
    );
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
              .reduce((sum, ch) => sum + getChannelUnread(ch), 0);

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
            const isChannelActive =
              (currentChannel?.id && ch.id && currentChannel.id === ch.id) ||
              currentChannel?._id === ch._id;
            const activeBrandColor = COLORS.brands[currentBrand]?.color || COLORS.primary;
            const chUnread = getChannelUnread(ch);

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
        data={topLevelPosts}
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
                  borderColor={theme.surface}
                />
                <View style={styles.authorMeta}>
                  <Text style={[styles.authorName, { color: theme.text }]}>
                    {authorName}
                  </Text>
                  <Text style={[styles.authorDept, { color: theme.textMuted }]}>
                    {authorDept} • {new Date(postTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {item.edited ? ' • (edited)' : ''}
                  </Text>
                </View>
                {(String(item.sender?._id || item.sender || '') === String(user?._id || '') || user?.role === 'admin' || user?.isAdmin) && (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity onPress={() => handleStartEditPost(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Pencil size={15} color={theme.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeletePost(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Trash2 size={15} color="#C4314B" />
                    </TouchableOpacity>
                  </View>
                )}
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

              {/* Inline Recent Thread Replies Preview */}
              {Array.isArray(item.replies) && item.replies.length > 0 && (
                <TouchableOpacity
                  onPress={() => setActiveThreadId(item._id || item.id)}
                  activeOpacity={0.8}
                  style={[
                    styles.repliesPreviewBox,
                    {
                      backgroundColor: isDark ? '#1A1C24' : '#F6F7FB',
                      borderLeftColor: COLORS.brands[currentBrand]?.color || COLORS.primary,
                    },
                  ]}
                >
                  {item.replies.slice(-2).map((rep, rIdx) => {
                    const repAuthor =
                      rep.sender?.name || rep.user?.name || rep.author?.name || 'Member';
                    return (
                      <View
                        key={String(rep?._id || rep?.id || rIdx)}
                        style={styles.replyPreviewRow}
                      >
                        <Text
                          numberOfLines={2}
                          style={[styles.replyPreviewText, { color: theme.textSecondary }]}
                        >
                          <Text style={[styles.replyPreviewAuthor, { color: theme.text }]}>
                            {repAuthor}:{' '}
                          </Text>
                          {rep.text || rep.content || rep.body || ''}
                        </Text>
                      </View>
                    );
                  })}
                </TouchableOpacity>
              )}

              {/* Post Footer Actions */}
              <View style={[styles.postFooter, { borderTopColor: theme.border }]}>
                <TouchableOpacity
                  onPress={() => setActiveThreadId(item._id || item.id)}
                  style={styles.replyAction}
                  activeOpacity={0.7}
                >
                  <MessageCircle size={15} color={COLORS.primary} />
                  <Text style={[styles.replyActionText, { color: COLORS.primary }]}>
                    {(() => {
                      const count = Math.max(
                        Number(item.replyCount) || 0,
                        Array.isArray(item.replies) ? item.replies.length : 0
                      );
                      if (count === 0) return 'Reply in thread';
                      return `${count} ${count === 1 ? 'reply' : 'replies'} • Reply`;
                    })()}
                  </Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setReactingPostId((prev) => (prev === (item._id || item.id) ? null : (item._id || item.id)))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Smile size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                  {item.reactions && item.reactions.length > 0 && (
                    <View style={styles.reactionsRow}>
                      {item.reactions.map((r, idx) => (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => toggleChatReaction(item._id || item.id, r.emoji)}
                          style={[styles.reactionPill, { backgroundColor: theme.reactionBg }]}
                        >
                          <Text style={{ fontSize: 11 }}>{r.emoji} {r.users?.length || 1}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>

              {reactingPostId === (item._id || item.id) && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 }}>
                  {['👍', '❤️', '😂', '🎉', '🔥', '👏'].map((emoji) => (
                    <TouchableOpacity
                      key={emoji}
                      onPress={() => {
                        toggleChatReaction(item._id || item.id, emoji);
                        setReactingPostId(null);
                      }}
                      style={{ padding: 4 }}
                    >
                      <Text style={{ fontSize: 20 }}>{emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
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
        {editingPost && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.primary }}>
              Editing post
            </Text>
            <TouchableOpacity
              onPress={() => {
                setEditingPost(null);
                setPostTitle('');
                setPostContent('');
              }}
            >
              <X size={15} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
        )}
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

      {/* Thread Replies Modal */}
      <Modal
        visible={Boolean(activeThreadPost)}
        animationType="slide"
        onRequestClose={() => setActiveThreadId(null)}
      >
        <View
          onLayout={handleThreadLayout}
          style={[
            styles.threadModalContainer,
            {
              backgroundColor: theme.background,
              paddingBottom: threadBottomPadding,
            },
          ]}
        >
          <KeyboardAvoidingView
            style={styles.threadKeyboardWrap}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            enabled={Platform.OS === 'ios'}
          >
            {/* Thread Header */}
            <View
              style={[
                styles.threadHeader,
                {
                  backgroundColor: theme.surface,
                  borderBottomColor: theme.border,
                  paddingTop: Math.max(modalInsets.top + 8, 16),
                },
              ]}
            >
              <View style={styles.threadHeaderLeft}>
                <MessageCircle size={18} color={COLORS.primary} />
                <Text style={[styles.threadHeaderTitle, { color: theme.text }]}>
                  Thread in #{currentChannel?.name || 'channel'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setActiveThreadId(null);
                  setReplyText('');
                }}
                style={styles.threadCloseBtn}
              >
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Replies List */}
            {activeThreadPost && (
              <FlatList
                ref={threadListRef}
                data={activeThreadReplies}
                keyExtractor={(rep, index) =>
                  String(rep?._id || rep?.id || `${rep?.createdAt || 'rep'}-${index}`)
                }
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.threadListContent}
                ListHeaderComponent={
                  <View
                    style={[
                      styles.threadParentCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.postAuthorRow}>
                      <Avatar
                        name={
                          activeThreadPost.sender?.name ||
                          activeThreadPost.user?.name ||
                          'Member'
                        }
                        size={36}
                        fontSize={13}
                        bgColor={COLORS.primary}
                      />
                      <View style={styles.authorMeta}>
                        <Text style={[styles.authorName, { color: theme.text }]}>
                          {activeThreadPost.sender?.name ||
                            activeThreadPost.user?.name ||
                            'Member'}
                        </Text>
                        <Text style={[styles.authorDept, { color: theme.textMuted }]}>
                          {new Date(
                            activeThreadPost.createdAt ||
                            activeThreadPost.timestamp ||
                            Date.now()
                          ).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      </View>
                    </View>
                    {Boolean(activeThreadPost.subject || activeThreadPost.title) && (
                      <Text style={[styles.postTitle, { color: theme.text }]}>
                        {activeThreadPost.subject || activeThreadPost.title}
                      </Text>
                    )}
                    <Text style={[styles.postContent, { color: theme.text, marginBottom: 4 }]}>
                      {activeThreadPost.text ||
                        activeThreadPost.content ||
                        activeThreadPost.body ||
                        ''}
                    </Text>
                  </View>
                }
                renderItem={({ item: rep }) => {
                  const repAuthor =
                    rep.sender?.name || rep.user?.name || rep.author?.name || 'Member';
                  const repTime = rep.createdAt || rep.timestamp || Date.now();
                  return (
                    <View
                      style={[
                        styles.threadReplyCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <Avatar
                        name={repAuthor}
                        size={30}
                        fontSize={11}
                        bgColor={COLORS.primaryDark}
                      />
                      <View style={styles.threadReplyBody}>
                        <View style={styles.threadReplyTop}>
                          <Text style={[styles.threadReplyAuthor, { color: theme.text }]}>
                            {repAuthor}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={[styles.threadReplyTime, { color: theme.textMuted }]}>
                              {rep.edited ? '(edited) • ' : ''}
                              {new Date(repTime).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </Text>
                            {(String(rep.sender?._id || rep.sender || '') === String(user?._id || '') || user?.role === 'admin' || user?.isAdmin) && (
                              <>
                                <TouchableOpacity
                                  onPress={() => {
                                    setEditingReply(rep);
                                    setReplyText(rep.text || rep.content || rep.body || '');
                                  }}
                                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                >
                                  <Pencil size={12} color={theme.textMuted} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => handleDeleteReply(rep)}
                                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                >
                                  <Trash2 size={12} color="#C4314B" />
                                </TouchableOpacity>
                              </>
                            )}
                          </View>
                        </View>
                        <Text style={[styles.threadReplyText, { color: theme.text }]}>
                          {rep.text || rep.content || rep.body || ''}
                        </Text>
                      </View>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <Text style={[styles.threadEmptyText, { color: theme.textMuted }]}>
                    No replies yet. Be the first to reply in this thread!
                  </Text>
                }
              />
            )}

            {/* Thread Reply Input */}
            {editingReply && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 6, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.primary }}>Editing reply</Text>
                <TouchableOpacity onPress={() => { setEditingReply(null); setReplyText(''); }}>
                  <X size={15} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            )}
            <View
              style={[
                styles.threadComposer,
                {
                  backgroundColor: theme.surface,
                  borderTopColor: theme.border,
                  paddingBottom: isThreadKeyboardVisible
                    ? 10
                    : Math.max(modalInsets.bottom, 12),
                },
              ]}
            >
              <TextInput
                style={[
                  styles.threadInput,
                  { color: theme.text, backgroundColor: theme.inputBg },
                ]}
                placeholder="Reply in thread..."
                placeholderTextColor={theme.textMuted}
                value={replyText}
                onChangeText={setReplyText}
                multiline
              />
              <TouchableOpacity
                onPress={handleSendReply}
                disabled={!replyText.trim() || sendingReply}
                style={[
                  styles.composerSendBtn,
                  {
                    backgroundColor:
                      replyText.trim() && !sendingReply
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
          </KeyboardAvoidingView>
        </View>
      </Modal>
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
  repliesPreviewBox: {
    borderLeftWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    gap: 4,
  },
  replyPreviewRow: {
    flexDirection: 'row',
  },
  replyPreviewText: {
    fontSize: 12,
    lineHeight: 16,
  },
  replyPreviewAuthor: {
    fontWeight: '700',
  },
  threadModalContainer: {
    flex: 1,
  },
  threadKeyboardWrap: {
    flex: 1,
  },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  threadHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  threadHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  threadCloseBtn: {
    padding: 4,
  },
  threadListContent: {
    padding: 16,
    paddingBottom: 24,
  },
  threadParentCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  threadReplyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  threadReplyBody: {
    flex: 1,
  },
  threadReplyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  threadReplyAuthor: {
    fontSize: 13,
    fontWeight: '700',
  },
  threadReplyTime: {
    fontSize: 10,
  },
  threadReplyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  threadEmptyText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 20,
  },
  threadComposer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  threadInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    maxHeight: 100,
  },
});
