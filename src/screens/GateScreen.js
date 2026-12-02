import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getApiBase, setApiBase } from '../services/api';
import { COLORS } from '../theme/colors';
import { LogIn, RefreshCw, Server, Sparkles } from 'lucide-react-native';

export const GateScreen = () => {
  const insets = useSafeAreaInsets();
  const {
    login,
    demoAccounts,
    demoLoading,
    refreshDemoAccounts,
    demoLogin,
    authError,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedDemoEmail, setSelectedDemoEmail] = useState(null);
  const [errorSource, setErrorSource] = useState(null);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState('');

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;
    setErrorSource('form');
    setSubmitting(true);
    try {
      await login(cleanEmail, password);
    } catch (e) {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSelect = async (account) => {
    const selectedEmail = (account.email || '').trim();
    const selectedPassword = account.demoPassword || account.password || '';

    setEmail(selectedEmail);
    setPassword(selectedPassword);
    setSelectedDemoEmail(selectedEmail);

    if (!selectedEmail || !selectedPassword) {
      setErrorSource('form');
      return;
    }

    setErrorSource('demo');
    setSubmitting(true);
    try {
      await demoLogin({
        ...account,
        email: selectedEmail,
        demoPassword: selectedPassword,
      });
    } catch (e) {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleServerConfig = async () => {
    const next = !showServerConfig;
    setShowServerConfig(next);
    if (next && !serverUrl) {
      const currentBase = await getApiBase();
      setServerUrl(currentBase);
    }
  };

  const handleSaveServer = async () => {
    if (serverUrl.trim()) {
      await setApiBase(serverUrl.trim());
      await refreshDemoAccounts();
      alert('API Base URL updated!');
      setShowServerConfig(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 16, 32),
              paddingBottom: Math.max(insets.bottom + 20, 32),
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.header}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoBadgeText}>WX</Text>
            </View>
            <Text style={styles.appName}>
              WeGrow <Text style={styles.accentText}>ConnectX</Text>
            </Text>
            <Text style={styles.tagline}>
              Collaboration & Communication Hub
            </Text>
          </View>

          {/* Quick Demo Accounts Banner */}
          <View style={styles.demoCard}>
            <View style={styles.demoCardHeader}>
              <Sparkles size={16} color={COLORS.orange} />
              <Text style={styles.demoCardTitle}>One-Tap Demo Login</Text>
            </View>
            <Text style={styles.demoCardSubtitle}>
              Select any user to load credentials and sign in:
            </Text>

            {authError && errorSource === 'demo' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{authError}</Text>
              </View>
            )}

            <View style={styles.demoButtonsContainer}>
              {demoAccounts.length > 0 ? (
                demoAccounts.map((account, index) => {
                  const accountEmail = (account.email || '').trim();
                  const isSelected =
                    selectedDemoEmail && selectedDemoEmail === accountEmail;
                  const isSigningIn = submitting && isSelected;

                  return (
                    <TouchableOpacity
                      key={account._id || accountEmail || index}
                      onPress={() => handleDemoSelect(account)}
                      disabled={submitting}
                      style={[
                        styles.demoAccountBtn,
                        isSelected && styles.demoAccountBtnSelected,
                      ]}
                      activeOpacity={0.7}
                    >
                      <View style={styles.demoAvatarDot} />
                      <View style={styles.demoAccountInfo}>
                        <Text style={styles.demoAccountName}>
                          {account.name}
                        </Text>
                        <Text style={styles.demoAccountDept}>
                          {account.department || account.role || account.email}
                        </Text>
                      </View>
                      {isSigningIn ? (
                        <ActivityIndicator size="small" color="#9EA2FF" />
                      ) : (
                        <LogIn size={16} color="#9EA2FF" />
                      )}
                    </TouchableOpacity>
                  );
                })
              ) : demoLoading ? (
                <View style={styles.demoStateBox}>
                  <ActivityIndicator size="small" color="#9EA2FF" />
                  <Text style={styles.demoStateText}>
                    Loading demo accounts...
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={refreshDemoAccounts}
                  disabled={submitting}
                  style={styles.demoStateBox}
                  activeOpacity={0.7}
                >
                  <RefreshCw size={16} color="#9EA2FF" />
                  <Text style={styles.demoStateText}>
                    Unable to load demo accounts. Tap to retry.
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Manual Login Form */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Or Sign In with Credentials</Text>

            {authError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{authError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Work Email</Text>
              <TextInput
                style={styles.textInput}
                value={email}
                onChangeText={setEmail}
                placeholder="name@wegrow.com"
                placeholderTextColor="#7A7A80"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                style={styles.textInput}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor="#7A7A80"
                secureTextEntry
              />
            </View>

            <TouchableOpacity
              onPress={handleLogin}
              disabled={submitting}
              style={styles.loginBtn}
              activeOpacity={0.8}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.loginBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Server Config Accordion for Local Dev */}
          <TouchableOpacity
            onPress={handleToggleServerConfig}
            style={styles.serverToggle}
            activeOpacity={0.7}
          >
            <Server size={14} color="#8E8E93" />
            <Text style={styles.serverToggleText}>
              {showServerConfig ? 'Hide Server URL Settings' : 'Configure Backend API URL'}
            </Text>
          </TouchableOpacity>

          {showServerConfig && (
            <View style={styles.serverBox}>
              <Text style={styles.serverBoxNote}>
                Live Server: https://wegrow-connectx-backend.onrender.com/api{'\n'}
                Local: http://10.0.2.2:5000/api
              </Text>
              <TextInput
                style={styles.serverInput}
                placeholder="https://wegrow-connectx-backend.onrender.com/api"
                placeholderTextColor="#7A7A80"
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={handleSaveServer}
                style={styles.saveServerBtn}
              >
                <Text style={styles.saveServerBtnText}>Save API URL</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121214',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 30,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  logoBadgeText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
  },
  appName: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  accentText: {
    color: COLORS.orange,
  },
  tagline: {
    color: '#8E8E93',
    fontSize: 13,
    marginTop: 4,
  },
  demoCard: {
    width: '100%',
    backgroundColor: '#1A1C22',
    borderColor: 'rgba(91, 95, 199, 0.3)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  demoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  demoCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  demoCardSubtitle: {
    color: '#8E8E93',
    fontSize: 12,
    marginBottom: 12,
  },
  demoButtonsContainer: {
    gap: 8,
  },
  demoStateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#242730',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#323540',
  },
  demoStateText: {
    color: '#A0A0A5',
    fontSize: 13,
    fontWeight: '500',
  },
  demoAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#242730',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#323540',
  },
  demoAccountBtnSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#292D3D',
  },
  demoAvatarDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#6BB700',
    marginRight: 10,
  },
  demoAccountInfo: {
    flex: 1,
  },
  demoAccountName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  demoAccountDept: {
    color: '#8E8E93',
    fontSize: 11,
  },
  formCard: {
    width: '100%',
    backgroundColor: '#18181A',
    borderColor: '#28282C',
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
  },
  formTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },
  errorBox: {
    backgroundColor: 'rgba(196, 49, 75, 0.15)',
    borderColor: '#C4314B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: '#FF6B81',
    fontSize: 12,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    color: '#A0A0A5',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#242426',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#323236',
  },
  loginBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  serverToggleText: {
    color: '#8E8E93',
    fontSize: 12,
  },
  serverBox: {
    width: '100%',
    backgroundColor: '#1E1E22',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  serverBoxNote: {
    color: '#8E8E93',
    fontSize: 11,
    marginBottom: 8,
    lineHeight: 16,
  },
  serverInput: {
    backgroundColor: '#2A2A30',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13,
    marginBottom: 8,
  },
  saveServerBtn: {
    backgroundColor: '#3A3A44',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  saveServerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
