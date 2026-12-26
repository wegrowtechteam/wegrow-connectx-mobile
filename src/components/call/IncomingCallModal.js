import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { COLORS } from '../../theme/colors';
import { Phone, PhoneOff, Video } from 'lucide-react-native';

export const IncomingCallModal = () => {
  const { incomingCall, acceptIncomingCall, rejectIncomingCall } = useApp();
  const bounceAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!incomingCall) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 1.15,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [incomingCall, bounceAnim]);

  if (!incomingCall) return null;

  const caller = incomingCall.caller || {};
  const isVideo = incomingCall.callType === 'video';

  return (
    <Modal visible={true} transparent={false} animationType="slide">
      <SafeAreaView style={styles.container}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <Text style={styles.brandTitle}>
            WeGrow <Text style={{ color: COLORS.orange }}>ConnectX</Text>
          </Text>
          <Text style={styles.incomingBadge}>
            Incoming Teams {isVideo ? 'Video' : 'Audio'} Call
          </Text>
        </View>

        {/* Center Caller Info */}
        <View style={styles.centerContent}>
          <Animated.View
            style={[
              styles.avatarContainer,
              {
                transform: [{ scale: bounceAnim }],
              },
            ]}
          >
            <Avatar
              name={caller.name || 'Caller'}
              status="available"
              size={100}
              fontSize={34}
              showStatus={false}
              bgColor={COLORS.primary}
            />
          </Animated.View>

          <Text style={styles.callerName}>{caller.name || 'Incoming Call'}</Text>
          <Text style={styles.callerDept}>
            {caller.title || caller.department || 'WeGrow ConnectX Member'}
          </Text>

          <View style={styles.ringingPill}>
            <Text style={styles.ringingText}>Ringing...</Text>
          </View>
        </View>

        {/* Bottom Actions: Decline & Accept */}
        <View style={styles.bottomActions}>
          <View style={styles.buttonGroup}>
            {/* Decline */}
            <View style={styles.actionItem}>
              <TouchableOpacity
                onPress={rejectIncomingCall}
                style={[styles.actionBtn, styles.declineBtn]}
                activeOpacity={0.8}
              >
                <PhoneOff size={28} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.actionLabel}>Decline</Text>
            </View>

            {/* Accept */}
            <View style={styles.actionItem}>
              <TouchableOpacity
                onPress={acceptIncomingCall}
                style={[styles.actionBtn, styles.acceptBtn]}
                activeOpacity={0.8}
              >
                {isVideo ? (
                  <Video size={28} color="#FFFFFF" />
                ) : (
                  <Phone size={28} color="#FFFFFF" />
                )}
              </TouchableOpacity>
              <Text style={styles.actionLabel}>Accept</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1012',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  topBar: {
    alignItems: 'center',
    paddingTop: 12,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  incomingBadge: {
    color: COLORS.orange,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarContainer: {
    marginBottom: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  callerName: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  callerDept: {
    color: '#A0A0A5',
    fontSize: 14,
    marginBottom: 16,
  },
  ringingPill: {
    backgroundColor: 'rgba(255, 106, 19, 0.15)',
    borderColor: 'rgba(255, 106, 19, 0.4)',
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  ringingText: {
    color: COLORS.orange,
    fontSize: 12,
    fontWeight: '700',
  },
  bottomActions: {
    alignItems: 'center',
    paddingBottom: 24,
  },
  buttonGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 48,
  },
  actionItem: {
    alignItems: 'center',
  },
  actionBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  declineBtn: {
    backgroundColor: COLORS.call.reject,
    shadowColor: COLORS.call.reject,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  acceptBtn: {
    backgroundColor: COLORS.call.accept,
    shadowColor: COLORS.call.accept,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  actionLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
});
