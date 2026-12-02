import React from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { X } from 'lucide-react-native';

const EMOJI_CATEGORIES = [
  {
    name: 'Frequent & Reactions',
    emojis: ['👍', '❤️', '😂', '🎉', '🔥', '👏', '🙏', '💯', '✨', '🚀'],
  },
  {
    name: 'Smileys & Emotion',
    emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😎', '🤩', '🤔', '🤗', '🤝'],
  },
  {
    name: 'Gestures & Work',
    emojis: ['👋', '👌', '✌️', '💪', '🎯', '💡', '📌', '📎', '💼', '📊', '📈', '✅', '⚠️', '⭐', '☕', '💻'],
  },
];

export const EmojiPickerModal = ({ visible, onClose, onSelectEmoji }) => {
  const { theme, isDark } = useApp();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.modalContent,
                {
                  backgroundColor: theme.surface,
                  borderTopColor: theme.border,
                },
              ]}
            >
              {/* Header */}
              <View style={[styles.header, { borderBottomColor: theme.border }]}>
                <Text style={[styles.headerTitle, { color: theme.text }]}>
                  Select Emoji
                </Text>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <X size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Categories */}
              <ScrollView style={styles.scrollArea}>
                {EMOJI_CATEGORIES.map((cat, idx) => (
                  <View key={idx} style={styles.categoryBlock}>
                    <Text style={[styles.categoryTitle, { color: theme.textMuted }]}>
                      {cat.name}
                    </Text>
                    <View style={styles.grid}>
                      {cat.emojis.map((emoji, eIdx) => (
                        <TouchableOpacity
                          key={eIdx}
                          onPress={() => {
                            onSelectEmoji(emoji);
                            onClose();
                          }}
                          style={[
                            styles.emojiBtn,
                            { backgroundColor: isDark ? '#262626' : '#F2F3F7' },
                          ]}
                          activeOpacity={0.6}
                        >
                          <Text style={styles.emojiText}>{emoji}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    maxHeight: 380,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  scrollArea: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  categoryBlock: {
    marginBottom: 16,
  },
  categoryTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: 22,
  },
});
