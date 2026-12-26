import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
  Linking,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { Avatar } from '../components/common/Avatar';
import { getApiBase, setApiBase } from '../services/api';
import { COLORS } from '../theme/colors';
import {
  User,
  Shield,
  Moon,
  Sun,
  Server,
  LogOut,
  Check,
  Building,
  Mail,
  CheckSquare,
  ExternalLink,
} from 'lucide-react-native';

const TASK_TOGGLE_URL = 'https://tasktoggle.vercel.app';

const STATUS_LIST = [
  { id: 'available', label: 'Available', color: '#6BB700' },
  { id: 'busy', label: 'Busy', color: '#C4314B' },
  { id: 'dnd', label: 'Do not disturb', color: '#C4314B' },
  { id: 'brb', label: 'Be right back', color: '#FFAA44' },
  { id: 'away', label: 'Appear away', color: '#FFAA44' },
  { id: 'offline', label: 'Appear offline', color: '#8A8A8A' },
];

export const ProfileScreen = () => {
  const { user, logout, updateStatus } = useAuth();
  const { isDark, toggleTheme, theme } = useApp();

  const [statusMsg, setStatusMsg] = useState(user?.statusMessage || '');
  const [serverUrl, setServerUrl] = useState('');
  const [isEditingServer, setIsEditingServer] = useState(false);

  useEffect(() => {
    setStatusMsg(user?.statusMessage || '');
  }, [user?.statusMessage]);

  useEffect(() => {
    getApiBase().then((url) => setServerUrl(url || '')).catch(() => {});
  }, []);

  const handleOpenTaskToggle = () => {
    const empId = encodeURIComponent(user?.employeeId || user?.empId || '');
    const email = encodeURIComponent(user?.email || '');
    const name = encodeURIComponent(user?.name || '');
    Linking.openURL(`${TASK_TOGGLE_URL}/?empId=${empId}&email=${email}&name=${name}`).catch(() => {
      Alert.alert('Error', 'Could not open TaskToggle.');
    });
  };

  const handleSelectStatus = (statusId) => {
    updateStatus(statusId, statusMsg);
  };

  const handleSaveStatusMsg = () => {
    updateStatus(user?.status || 'available', statusMsg);
    Alert.alert('Updated', 'Status message updated!');
  };

  const handleSaveServer = async () => {
    if (serverUrl.trim()) {
      await setApiBase(serverUrl.trim());
      Alert.alert('Saved', 'Backend server URL updated! Please restart or reload app.');
      setIsEditingServer(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.scrollContent}
    >
      {/* User Info Header Card */}
      <View style={[styles.profileCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Avatar
          name={user?.name || 'User'}
          status={user?.status || 'available'}
          size={74}
          fontSize={26}
          bgColor={COLORS.primary}
        />

        <Text style={[styles.userName, { color: theme.text }]}>
          {user?.name || 'WeGrow Member'}
        </Text>
        <Text style={[styles.userTitle, { color: theme.textSecondary }]}>
          {user?.title || 'Team Member'}
        </Text>

        <View style={styles.detailRow}>
          <Building size={14} color={theme.textMuted} />
          <Text style={[styles.detailText, { color: theme.textSecondary }]}>
            {user?.department || 'Engineering'} • {user?.role === 'admin' ? 'Administrator' : 'Member'}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Mail size={14} color={theme.textMuted} />
          <Text style={[styles.detailText, { color: theme.textSecondary }]}>
            {user?.email}
          </Text>
        </View>
      </View>

      {/* Set Status Message */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Status Message
        </Text>
        <View style={styles.msgInputRow}>
          <TextInput
            style={[styles.msgInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
            placeholder="What's your current status?"
            placeholderTextColor={theme.textMuted}
            value={statusMsg}
            onChangeText={setStatusMsg}
          />
          <TouchableOpacity
            onPress={handleSaveStatusMsg}
            style={styles.saveMsgBtn}
            activeOpacity={0.8}
          >
            <Check size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Presence Status Selector */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Presence Status
        </Text>
        <View style={styles.statusGrid}>
          {STATUS_LIST.map((s) => {
            const isCurrent = (user?.status || 'available') === s.id;

            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => handleSelectStatus(s.id)}
                style={[
                  styles.statusOption,
                  {
                    backgroundColor: isCurrent
                      ? isDark
                        ? '#282933'
                        : '#EEF0FB'
                      : theme.inputBg,
                    borderColor: isCurrent ? COLORS.primary : 'transparent',
                  },
                ]}
                activeOpacity={0.7}
              >
                <View style={[styles.statusOptionDot, { backgroundColor: s.color }]} />
                <Text
                  style={[
                    styles.statusOptionLabel,
                    {
                      color: isCurrent ? COLORS.primary : theme.text,
                      fontWeight: isCurrent ? '700' : '500',
                    },
                  ]}
                >
                  {s.label}
                </Text>
                {isCurrent && <Check size={14} color={COLORS.primary} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Preferences (Dark Mode, Server Config) */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Preferences & Environment
        </Text>

        {/* Dark Mode Switch */}
        <View style={[styles.prefRow, { borderBottomColor: theme.border }]}>
          <View style={styles.prefLeft}>
            {isDark ? (
              <Moon size={18} color="#9EA2FF" />
            ) : (
              <Sun size={18} color="#FF6A13" />
            )}
            <Text style={[styles.prefLabel, { color: theme.text }]}>
              Dark Theme
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            thumbColor={isDark ? COLORS.primary : '#FFFFFF'}
            trackColor={{ false: '#D1D5DB', true: '#7F85F5' }}
          />
        </View>

        {/* Server Config Toggle */}
        <TouchableOpacity
          onPress={() => setIsEditingServer(!isEditingServer)}
          style={[styles.prefRow, { borderBottomColor: 'transparent' }]}
          activeOpacity={0.7}
        >
          <View style={styles.prefLeft}>
            <Server size={18} color={theme.textMuted} />
            <Text style={[styles.prefLabel, { color: theme.text }]}>
              Backend Server Endpoint
            </Text>
          </View>
          <Text style={[styles.prefValue, { color: COLORS.primary }]}>
            {isEditingServer ? 'Close' : 'Configure'}
          </Text>
        </TouchableOpacity>

        {isEditingServer && (
          <View style={styles.serverEditBox}>
            <Text style={[styles.serverHint, { color: theme.textMuted }]}>
              Default: https://wegrow-connectx-backend.onrender.com/api{'\n'}
              Local: http://10.0.2.2:5000/api
            </Text>
            <TextInput
              style={[styles.serverInput, { color: theme.text, backgroundColor: theme.inputBg }]}
              placeholder="https://wegrow-connectx-backend.onrender.com/api"
              placeholderTextColor={theme.textMuted}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
            />
            <TouchableOpacity
              onPress={handleSaveServer}
              style={styles.saveServerBtn}
            >
              <Text style={styles.saveServerBtnText}>Update Server URL</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Ecosystem Apps (TaskToggle) */}
      <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          WeGrow Ecosystem
        </Text>
        <TouchableOpacity
          onPress={handleOpenTaskToggle}
          style={[styles.prefRow, { borderBottomColor: 'transparent', paddingVertical: 6 }]}
          activeOpacity={0.75}
        >
          <View style={styles.prefLeft}>
            <CheckSquare size={20} color={COLORS.primary} />
            <View>
              <Text style={[styles.prefLabel, { color: theme.text, fontWeight: '700' }]}>
                Open TaskToggle
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                Launches with your ConnectX account ({user?.employeeId || user?.empId || user?.email})
              </Text>
            </View>
          </View>
          <ExternalLink size={16} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Sign Out Button */}
      <TouchableOpacity
        onPress={logout}
        style={styles.logoutBtn}
        activeOpacity={0.8}
      >
        <LogOut size={18} color="#C4314B" />
        <Text style={styles.logoutText}>Sign Out from WeGrow ConnectX</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  profileCard: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 2,
  },
  userTitle: {
    fontSize: 13,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  detailText: {
    fontSize: 12,
  },
  sectionCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  msgInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  msgInput: {
    flex: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    borderWidth: 1,
  },
  saveMsgBtn: {
    backgroundColor: COLORS.primary,
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusGrid: {
    gap: 8,
  },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusOptionDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  statusOptionLabel: {
    fontSize: 13,
    flex: 1,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  prefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  prefValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  serverEditBox: {
    paddingTop: 10,
  },
  serverHint: {
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 8,
  },
  serverInput: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 8,
  },
  saveServerBtn: {
    backgroundColor: '#323440',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  saveServerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(196, 49, 75, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(196, 49, 75, 0.3)',
  },
  logoutText: {
    color: '#C4314B',
    fontSize: 14,
    fontWeight: '700',
  },
});
