import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Avatar } from '../components/common/Avatar';
import { COLORS } from '../theme/colors';
import { Phone, Video, Search, PhoneCall, ShieldCheck } from 'lucide-react-native';

export const CallsScreen = () => {
  const { users, startDirectCall, theme, isDark } = useApp();
  const [searchQuery, setSearchQuery] = useState('');

  const onlineCount = users.filter(
    (u) => u.status && u.status !== 'offline'
  ).length;

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (u.department && u.department.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Search Header */}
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
            placeholder="Search colleagues to direct call..."
            placeholderTextColor={theme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* Direct Call Banner */}
      <View style={[styles.infoBanner, { backgroundColor: isDark ? '#1C1D24' : '#EEF0F8' }]}>
        <PhoneCall size={18} color="#5B5FC7" />
        <View style={styles.bannerInfo}>
          <Text style={[styles.bannerTitle, { color: theme.text }]}>
            Microsoft Teams Direct Calling • {onlineCount} Online
          </Text>
          <Text style={[styles.bannerSubtitle, { color: theme.textSecondary }]}>
            Tap Phone or Video to ring immediately with standard Teams ringtones.
          </Text>
        </View>
      </View>

      {/* Users Directory */}
      <FlatList
        data={filteredUsers}
        keyExtractor={(item, index) =>
          String(item?._id || item?.id || item?.email || `call-user-${index}`)
        }
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View
            style={[
              styles.userRow,
              {
                backgroundColor: theme.surface,
                borderBottomColor: theme.border,
              },
            ]}
          >
            <Avatar
              name={item.name}
              status={item.status || 'offline'}
              size={46}
              fontSize={15}
              bgColor={COLORS.primary}
            />

            <View style={styles.userInfo}>
              <View style={styles.userNameRow}>
                <Text style={[styles.userName, { color: theme.text }]}>
                  {item.name}
                </Text>
                {item.role === 'admin' && (
                  <ShieldCheck size={14} color="#5B5FC7" />
                )}
              </View>
              <Text style={[styles.userDept, { color: theme.textSecondary }]}>
                {item.title || item.department || item.email}
              </Text>
              <Text style={[styles.statusText, { color: COLORS.status[item.status] || COLORS.status.offline }]}>
                ● {(item.status || 'offline').toUpperCase()}
              </Text>
            </View>

            {/* Direct Calling Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                onPress={() => startDirectCall(item, 'audio')}
                style={[styles.callBtn, { backgroundColor: isDark ? '#262832' : '#F0F2F8' }]}
                activeOpacity={0.7}
              >
                <Phone size={18} color="#2F7D4F" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => startDirectCall(item, 'video')}
                style={[styles.callBtn, { backgroundColor: isDark ? '#262832' : '#F0F2F8' }]}
                activeOpacity={0.7}
              >
                <Video size={18} color="#5B5FC7" />
              </TouchableOpacity>
            </View>
          </View>
        )}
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
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginVertical: 10,
    padding: 12,
    borderRadius: 12,
  },
  bannerInfo: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  bannerSubtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  listContent: {
    paddingBottom: 20,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userDept: {
    fontSize: 12,
    marginBottom: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
