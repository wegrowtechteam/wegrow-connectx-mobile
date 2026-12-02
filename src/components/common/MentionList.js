import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useApp } from '../../context/AppContext';
import { Avatar } from './Avatar';
import { COLORS } from '../../theme/colors';

export const MentionList = ({ visible, filterText = '', onSelectUser }) => {
  const { users, theme, isDark } = useApp();

  if (!visible) return null;

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(filterText.toLowerCase())
  );

  if (filteredUsers.length === 0) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.headerText, { color: theme.textMuted }]}>
          Mention Someone (Sends Email & Notification)
        </Text>
      </View>
      <ScrollView style={styles.scrollList} keyboardShouldPersistTaps="handled">
        {filteredUsers.slice(0, 5).map((u) => (
          <TouchableOpacity
            key={u._id}
            onPress={() => onSelectUser(u)}
            style={[
              styles.userRow,
              { borderBottomColor: isDark ? '#262626' : '#F0F0F0' },
            ]}
            activeOpacity={0.7}
          >
            <Avatar name={u.name} status={u.status} size={30} fontSize={11} />
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: theme.text }]}>
                {u.name}
              </Text>
              <Text style={[styles.userDept, { color: theme.textSecondary }]}>
                {u.department || u.email}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 64,
    left: 12,
    right: 12,
    maxHeight: 200,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 999,
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  headerText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  scrollList: {
    maxHeight: 160,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 13,
    fontWeight: '600',
  },
  userDept: {
    fontSize: 11,
  },
});
