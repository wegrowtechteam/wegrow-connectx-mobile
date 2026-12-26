import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { Avatar } from './Avatar';
import { COLORS } from '../../theme/colors';
import { Sun, Moon, CheckSquare } from 'lucide-react-native';

const TASK_TOGGLE_URL = 'https://tasktoggle.vercel.app';

export const Header = () => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isDark, theme, toggleTheme, currentBrand, setCurrentTab } = useApp();

  const brandInfo = COLORS.brands[currentBrand] || COLORS.brands.wegrow;

  const handleOpenTaskToggle = () => {
    const empId = encodeURIComponent(user?.employeeId || user?.empId || '');
    const email = encodeURIComponent(user?.email || '');
    const name = encodeURIComponent(user?.name || '');
    const url = `${TASK_TOGGLE_URL}/?empId=${empId}&email=${email}&name=${name}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 12 : 8),
          backgroundColor: theme.headerBg,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <View style={styles.leftRow}>
        <View style={styles.brandTitle}>
          <Text style={[styles.titleWeGrow, { color: theme.text }]}>
            WeGrow <Text style={styles.titleConnectX}>ConnectX</Text>
          </Text>
        </View>

        {/* Ecosystem Brand Indicator */}
        <View
          style={[
            styles.brandBadge,
            {
              backgroundColor: isDark ? brandInfo.bgDark : brandInfo.bgLight,
              borderColor: brandInfo.color,
            },
          ]}
        >
          <View style={[styles.brandDot, { backgroundColor: brandInfo.color }]} />
          <Text style={[styles.brandName, { color: brandInfo.color }]}>
            {brandInfo.name}
          </Text>
        </View>
      </View>

      <View style={styles.rightRow}>
        {/* TaskToggle Quick Launch */}
        <TouchableOpacity
          onPress={handleOpenTaskToggle}
          style={[styles.iconButton, { backgroundColor: theme.inputBg }]}
          activeOpacity={0.7}
          accessibilityLabel="Open TaskToggle"
        >
          <CheckSquare size={17} color="#5B5FC7" />
        </TouchableOpacity>

        {/* Dark / Light Mode Toggle */}
        <TouchableOpacity
          onPress={toggleTheme}
          style={[styles.iconButton, { backgroundColor: theme.inputBg }]}
          activeOpacity={0.7}
        >
          {isDark ? (
            <Sun size={18} color="#FFAA44" />
          ) : (
            <Moon size={18} color="#5B5FC7" />
          )}
        </TouchableOpacity>

        {/* User Profile Avatar */}
        <TouchableOpacity
          onPress={() => setCurrentTab('profile')}
          activeOpacity={0.8}
          style={styles.avatarButton}
        >
          <Avatar
            name={user?.name || 'User'}
            status={user?.status || 'available'}
            size={34}
            fontSize={12}
            bgColor={COLORS.primary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandTitle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleWeGrow: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  titleConnectX: {
    color: COLORS.orange,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  brandName: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarButton: {
    padding: 1,
  },
});
