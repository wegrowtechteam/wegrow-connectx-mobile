import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { COLORS } from '../../theme/colors';
import {
  Bell,
  MessageSquare,
  Users2,
  PhoneCall,
  User,
} from 'lucide-react-native';

export const BottomTabs = () => {
  const insets = useSafeAreaInsets();
  const {
    currentTab,
    setCurrentTab,
    theme,
    isDark,
    unreadActivitiesCount,
    unreadChatsCount,
    unreadTeamsCount,
  } = useApp();

  const tabs = [
    {
      id: 'activity',
      label: 'Activity',
      icon: Bell,
      badge: unreadActivitiesCount,
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      badge: unreadChatsCount,
    },
    {
      id: 'teams',
      label: 'Teams',
      icon: Users2,
      badge: unreadTeamsCount,
    },
    {
      id: 'calls',
      label: 'Calls',
      icon: PhoneCall,
      badge: 0,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: User,
      badge: 0,
    },
  ];

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: theme.tabBarBg,
          borderTopColor: theme.border,
        },
      ]}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = currentTab === tab.id;
        const activeColor = isDark ? '#9EA2FF' : COLORS.primary;
        const inactiveColor = theme.inactiveTab;

        return (
          <TouchableOpacity
            key={tab.id}
            onPress={() => setCurrentTab(tab.id)}
            style={styles.tabButton}
            activeOpacity={0.7}
          >
            {/* Top active indicator line */}
            {isActive && (
              <View
                style={[
                  styles.activeIndicator,
                  { backgroundColor: activeColor },
                ]}
              />
            )}

            <View style={styles.iconContainer}>
              <Icon
                size={22}
                color={isActive ? activeColor : inactiveColor}
                strokeWidth={isActive ? 2.4 : 1.8}
              />
              {tab.badge > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.tabLabel,
                {
                  color: isActive ? activeColor : inactiveColor,
                  fontWeight: isActive ? '700' : '500',
                },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingVertical: 4,
  },
  activeIndicator: {
    position: 'absolute',
    top: -8,
    width: 28,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  iconContainer: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#C4314B',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 4,
  },
});
