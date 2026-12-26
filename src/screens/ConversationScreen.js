import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  BackHandler,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { Avatar } from '../components/common/Avatar';
import { EmojiPickerModal } from '../components/common/EmojiPickerModal';
import { MentionList } from '../components/common/MentionList';
import { COLORS } from '../theme/colors';
import {
  ArrowLeft,
  Phone,
  Video,
  Smile,
  Send,
  Pencil,
  Trash2,
  X,
} from 'lucide-react-native';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '👏'];

export const ConversationScreen = () => {
  const { user } = useAuth();
  const {
    activeConversation,
    setActiveConversation,
    chatMessages,
    sendChatMessage,
    toggleChatReaction,
    editMessage,
    deleteMessage,
    startDirectCall,
    theme,
    isDark,
  } = useApp();

  const [inputText, setInputText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [showMentions, setShowMentions] = useState(false);
  const [selectedMessageForReaction, setSelectedMessageForReaction] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);

  const flatListRef = useRef(null);

  // Back button closes reaction toolbar / cancels edit / closes mentions before leaving conversation
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedMessageForReaction) {
        setSelectedMessageForReaction(null);
        return true;
      }
      if (editingMessage) {
        setEditingMessage(null);
        setInputText('');
        return true;
      }
      if (showMentions) {
        setShowMentions(false);
        return true;
      }
      setActiveConversation(null);
      return true;
    });
    return () => sub.remove();
  }, [selectedMessageForReaction, editingMessage, showMentions, setActiveConversation]);

  const {
    insets,
    isKeyboardVisible,
    androidBottomPadding,
    handleContainerLayout,
  } = useKeyboardAvoidance({
    onShow: () => {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
    },
  });

  if (!activeConversation) return null;

  // Find other participant
  const otherUser =
    activeConversation.type === 'direct'
      ? activeConversation.participants?.find((p) => p._id !== user?._id)
      : null;

  const title = otherUser?.name || activeConversation.name || 'Conversation';
  const subtitle = otherUser?.title || otherUser?.department || `${activeConversation.participants?.length || 0} members`;

  // Handle text input changes & detect '@'
  const handleTextChange = (text) => {
    setInputText(text);

    // Check if user is typing a mention
    const match = text.match(/@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionFilter(match[1]);
      setShowMentions(true);
    } else {
      setShowMentions(false);
    }
  };

  const handleSelectMention = (mentionedUser) => {
    const newText = inputText.replace(/@([a-zA-Z0-9_]*)$/, `@${mentionedUser.name} `);
    setInputText(newText);
    setShowMentions(false);
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (editingMessage) {
      const ok = await editMessage(editingMessage._id, trimmed);
      if (ok) {
        setEditingMessage(null);
        setInputText('');
        setShowMentions(false);
      }
      return;
    }
    sendChatMessage(trimmed);
    setInputText('');
    setShowMentions(false);
  };

  const handleStartEdit = (msg) => {
    setSelectedMessageForReaction(null);
    setEditingMessage(msg);
    setInputText(msg.text || msg.content || msg.body || '');
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setInputText('');
  };

  const handleConfirmDelete = (msg) => {
    setSelectedMessageForReaction(null);
    Alert.alert(
      'Delete Message',
      'Are you sure you want to delete this message?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteMessage(msg._id),
        },
      ]
    );
  };

  const handleSelectEmoji = (emoji) => {
    if (selectedMessageForReaction) {
      toggleChatReaction(selectedMessageForReaction._id, emoji);
      setSelectedMessageForReaction(null);
    } else {
      setInputText((prev) => prev + emoji);
    }
  };

  return (
    <View
      onLayout={handleContainerLayout}
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          paddingBottom: androidBottomPadding,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
      >
        {/* Header Bar */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.border,
              paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 12 : 8),
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveConversation(null)}
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <ArrowLeft size={22} color={theme.text} />
          </TouchableOpacity>

          <Avatar
            name={title}
            status={otherUser?.status || (activeConversation.type === 'direct' ? 'offline' : null)}
            size={38}
            fontSize={14}
            bgColor={COLORS.primary}
            borderColor={theme.surface}
          />

          <View style={styles.headerInfo}>
            <Text numberOfLines={1} style={[styles.headerTitle, { color: theme.text }]}>
              {title}
            </Text>
            <Text numberOfLines={1} style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              {subtitle}
            </Text>
          </View>

          {/* Direct Call Actions (Teams calling format) */}
          <View style={styles.callActions}>
            <TouchableOpacity
              onPress={() => otherUser && startDirectCall(otherUser, 'audio')}
              style={[styles.callBtn, { backgroundColor: theme.inputBg }]}
              activeOpacity={0.7}
            >
              <Phone size={18} color="#5B5FC7" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => otherUser && startDirectCall(otherUser, 'video')}
              style={[styles.callBtn, { backgroundColor: theme.inputBg }]}
              activeOpacity={0.7}
            >
              <Video size={18} color="#5B5FC7" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Message Bubble List */}
        <FlatList
          ref={flatListRef}
          data={chatMessages}
          keyExtractor={(item, index) =>
            String(item?._id || item?.id || `${item?.createdAt || 'msg'}-${index}`)
          }
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.messageList,
            {
              paddingLeft: Math.max(insets.left + 16, 16),
              paddingRight: Math.max(insets.right + 16, 16),
            },
          ]}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => {
            const isMe = String(item.sender?._id || item.sender || '') === String(user?._id || '');
            const canModify = isMe || user?.role === 'admin' || user?.isAdmin;
            const senderName = item.sender?.name || 'Colleague';

            return (
              <View
                style={[
                  styles.messageRow,
                  isMe ? styles.messageRowMe : styles.messageRowOther,
                ]}
              >
                {!isMe && (
                  <Avatar
                    name={senderName}
                    size={28}
                    fontSize={11}
                    showStatus={false}
                    bgColor={COLORS.primaryDark}
                  />
                )}

                <View
                  style={[
                    styles.bubbleContainer,
                    isMe ? styles.bubbleContainerMe : styles.bubbleContainerOther,
                  ]}
                >
                  {!isMe && (
                    <Text style={[styles.senderLabel, { color: theme.textSecondary }]}>
                      {senderName}
                    </Text>
                  )}

                  <TouchableOpacity
                    onPress={() => {
                      if (selectedMessageForReaction) {
                        setSelectedMessageForReaction(null);
                      } else {
                        setSelectedMessageForReaction(item);
                      }
                    }}
                    onLongPress={() => setSelectedMessageForReaction(item)}
                    activeOpacity={0.9}
                    style={[
                      styles.bubble,
                      isMe
                        ? [styles.bubbleMe, { backgroundColor: theme.bubbleSent }]
                        : [styles.bubbleOther, { backgroundColor: theme.bubbleReceived }],
                    ]}
                  >
                    <Text
                      style={[
                        styles.messageText,
                        { color: isMe ? '#FFFFFF' : theme.text },
                      ]}
                    >
                      {item.text || item.content || item.body || ''}
                    </Text>

                    <Text
                      style={[
                        styles.timestampText,
                        { color: isMe ? 'rgba(255,255,255,0.7)' : theme.textMuted },
                      ]}
                    >
                      {item.edited ? '(edited) • ' : ''}
                      {new Date(item.createdAt || item.timestamp || Date.now()).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </TouchableOpacity>

                  {/* Visible subtle quick actions (React / Edit / Delete) */}
                  <View
                    style={[
                      styles.inlineMsgActions,
                      isMe ? styles.inlineMsgActionsMe : styles.inlineMsgActionsOther,
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => setSelectedMessageForReaction(item)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={styles.inlineActionBtn}
                    >
                      <Smile size={13} color={theme.textMuted} />
                    </TouchableOpacity>
                    {canModify && (
                      <>
                        <TouchableOpacity
                          onPress={() => handleStartEdit(item)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.inlineActionBtn}
                        >
                          <Pencil size={13} color={theme.textMuted} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleConfirmDelete(item)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.inlineActionBtn}
                        >
                          <Trash2 size={13} color="#C4314B" />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>

                  {/* Attached Emoji Reactions */}
                  {item.reactions && item.reactions.length > 0 && (
                    <View style={styles.reactionsRow}>
                      {item.reactions.map((r, rIdx) => (
                        <TouchableOpacity
                          key={rIdx}
                          onPress={() => toggleChatReaction(item._id, r.emoji)}
                          style={[
                            styles.reactionPill,
                            {
                              backgroundColor: theme.reactionBg,
                              borderColor: theme.border,
                            },
                          ]}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.reactionEmoji}>{r.emoji}</Text>
                          <Text style={[styles.reactionCount, { color: theme.textSecondary }]}>
                            {r.users?.length || 1}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />

        {/* Quick Reaction & Message Action Popup with outside-tap dismiss */}
        {selectedMessageForReaction && (
          <TouchableWithoutFeedback onPress={() => setSelectedMessageForReaction(null)}>
            <View style={styles.reactionOverlay}>
              <TouchableWithoutFeedback onPress={() => {}}>
                <View style={[styles.reactionSheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <View style={styles.quickReactionRow}>
                    {QUICK_REACTIONS.map((emoji) => (
                      <TouchableOpacity
                        key={emoji}
                        onPress={() => {
                          toggleChatReaction(selectedMessageForReaction._id, emoji);
                          setSelectedMessageForReaction(null);
                        }}
                        style={styles.quickEmojiBtn}
                      >
                        <Text style={styles.quickEmojiText}>{emoji}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      onPress={() => setShowEmojiPicker(true)}
                      style={styles.moreEmojiBtn}
                    >
                      <Text style={{ fontSize: 16 }}>➕</Text>
                    </TouchableOpacity>
                  </View>

                  {(String(selectedMessageForReaction.sender?._id || selectedMessageForReaction.sender || '') === String(user?._id || '') ||
                    user?.role === 'admin' || user?.isAdmin) && (
                    <View style={[styles.msgActionsRow, { borderTopColor: theme.border }]}>
                      <TouchableOpacity
                        onPress={() => handleStartEdit(selectedMessageForReaction)}
                        style={styles.msgActionBtn}
                      >
                        <Pencil size={15} color={COLORS.primary} />
                        <Text style={[styles.msgActionText, { color: theme.text }]}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleConfirmDelete(selectedMessageForReaction)}
                        style={styles.msgActionBtn}
                      >
                        <Trash2 size={15} color="#C4314B" />
                        <Text style={[styles.msgActionText, { color: '#C4314B' }]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        )}

        {/* Editing Banner */}
        {editingMessage && (
          <View style={[styles.editingBanner, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
            <Pencil size={14} color={COLORS.primary} />
            <Text numberOfLines={1} style={[styles.editingBannerText, { color: theme.text }]}>
              Editing message
            </Text>
            <TouchableOpacity onPress={handleCancelEdit} style={styles.editingCloseBtn}>
              <X size={16} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {/* Mention Autocomplete Card */}
        <MentionList
          visible={showMentions}
          filterText={mentionFilter}
          onSelectUser={handleSelectMention}
        />

        {/* Input Composer */}
        <View
          style={[
            styles.composerContainer,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              paddingBottom: isKeyboardVisible
                ? 8
                : Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 8),
              paddingLeft: Math.max(insets.left + 12, 12),
              paddingRight: Math.max(insets.right + 12, 12),
            },
          ]}
        >
          {/* Emoji Toggle */}
          <TouchableOpacity
            onPress={() => setShowEmojiPicker(true)}
            style={styles.composerIconBtn}
            activeOpacity={0.7}
          >
            <Smile size={22} color={theme.textSecondary} />
          </TouchableOpacity>

          {/* Text Input */}
          <TextInput
            style={[styles.composerInput, { color: theme.text, backgroundColor: theme.inputBg }]}
            placeholder="Type a message or use @ to mention..."
            placeholderTextColor={theme.textMuted}
            value={inputText}
            onChangeText={handleTextChange}
            multiline
          />

          {/* Send Button */}
          <TouchableOpacity
            onPress={handleSend}
            disabled={!inputText.trim()}
            style={[
              styles.sendBtn,
              {
                backgroundColor: inputText.trim()
                  ? COLORS.primary
                  : isDark
                  ? '#2C2D35'
                  : '#E0E2EC',
              },
            ]}
            activeOpacity={0.8}
          >
            <Send size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Full Emoji Picker Modal */}
        <EmojiPickerModal
          visible={showEmojiPicker}
          onClose={() => setShowEmojiPicker(false)}
          onSelectEmoji={handleSelectEmoji}
        />
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    padding: 6,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 11,
  },
  callActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageList: {
    paddingVertical: 14,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 12,
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowOther: {
    justifyContent: 'flex-start',
  },
  bubbleContainer: {
    maxWidth: '82%',
  },
  bubbleContainerMe: {
    alignItems: 'flex-end',
  },
  bubbleContainerOther: {
    alignItems: 'flex-start',
  },
  senderLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
    marginLeft: 4,
  },
  bubble: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 18,
    minWidth: 64,
  },
  bubbleMe: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  timestampText: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  reactionEmoji: {
    fontSize: 12,
  },
  reactionCount: {
    fontSize: 10,
    fontWeight: '700',
  },
  reactionOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.22)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 76,
    paddingHorizontal: 18,
    zIndex: 50,
  },
  reactionSheet: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
    width: '100%',
    maxWidth: 340,
  },
  quickReactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  msgActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    borderTopWidth: 1,
    marginTop: 8,
    paddingTop: 8,
  },
  msgActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 10,
  },
  msgActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  editingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderTopWidth: 1,
  },
  editingBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  editingCloseBtn: {
    padding: 4,
  },
  inlineMsgActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 3,
    paddingHorizontal: 4,
  },
  inlineMsgActionsMe: {
    justifyContent: 'flex-end',
  },
  inlineMsgActionsOther: {
    justifyContent: 'flex-start',
  },
  inlineActionBtn: {
    padding: 2,
  },
  quickEmojiBtn: {
    padding: 4,
  },
  quickEmojiText: {
    fontSize: 20,
  },
  moreEmojiBtn: {
    padding: 4,
  },
  composerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  composerIconBtn: {
    padding: 6,
  },
  composerInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
