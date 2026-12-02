import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AppProvider, useApp } from './src/context/AppContext';
import { GateScreen } from './src/screens/GateScreen';
import { MainApp } from './src/screens/MainApp';
import { COLORS } from './src/theme/colors';

function RootContent() {
  const { user, loading } = useAuth();
  const { isDark } = useApp();

  if (loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: isDark ? '#121214' : '#F4F6F9' },
        ]}
      >
        <View style={styles.loadingLogoBadge}>
          <Text style={styles.loadingLogoText}>WX</Text>
        </View>
        <Text
          style={[
            styles.loadingTitle,
            { color: isDark ? '#FFFFFF' : '#1C1D21' },
          ]}
        >
          WeGrow <Text style={{ color: COLORS.orange }}>ConnectX</Text>
        </Text>
        <ActivityIndicator
          size="small"
          color={COLORS.primary}
          style={{ marginTop: 12 }}
        />
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <GateScreen />
        <StatusBar style="light" />
      </>
    );
  }

  return (
    <>
      <MainApp />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppProvider>
          <RootContent />
        </AppProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingLogoBadge: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  loadingLogoText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1,
  },
  loadingTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
});
