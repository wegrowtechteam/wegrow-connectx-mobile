import React, { useEffect, useRef, useState } from 'react';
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
import { PhoneOff, Mic, MicOff, Volume2, VolumeX } from 'lucide-react-native';

export const OutgoingCallModal = () => {
  const { outgoingCall, endActiveCall, toggleCallMute, toggleCallSpeaker } = useApp();
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  useEffect(() => {
    if (!outgoingCall) return;
    setIsMuted(false);
    setIsSpeakerOn(true);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [outgoingCall, pulseAnim]);

  if (!outgoingCall) return null;

  const recipient = outgoingCall.recipient || {};

  return (
    <Modal visible={true} transparent={false} animationType="fade">
      <SafeAreaView style={styles.container}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <Text style={styles.brandTitle}>
            WeGrow <Text style={{ color: COLORS.orange }}>ConnectX</Text>
          </Text>
          <Text style={styles.callingType}>
            Teams Direct {outgoingCall.callType === 'video' ? 'Video' : 'Audio'} Call
          </Text>
        </View>

        {/* Center Recipient Info & Animated Avatar */}
        <View style={styles.centerContent}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <Avatar
              name={recipient.name || 'User'}
              status="available"
              size={96}
              fontSize={32}
              showStatus={false}
              bgColor={COLORS.primary}
            />
          </Animated.View>

          <Text style={styles.recipientName}>{recipient.name || 'Calling...'}</Text>
          <Text style={styles.recipientSubtitle}>
            {recipient.title || recipient.department || 'Connecting via Teams...'}
          </Text>

          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Calling with Teams Ringtone...</Text>
          </View>
        </View>

        {/* Bottom Call Controls */}
        <View style={styles.bottomControls}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.auxBtn, isMuted && { backgroundColor: COLORS.primary }]}
              activeOpacity={0.7}
              onPress={() => {
                const next = !isMuted;
                setIsMuted(next);
                toggleCallMute?.(next);
              }}
            >
              {isMuted ? (
                <MicOff size={22} color="#FFFFFF" />
              ) : (
                <Mic size={22} color="#FFFFFF" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={endActiveCall}
              style={styles.endCallBtn}
              activeOpacity={0.8}
            >
              <PhoneOff size={28} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.auxBtn, isSpeakerOn && { backgroundColor: COLORS.primary }]}
              activeOpacity={0.7}
              onPress={() => {
                const next = !isSpeakerOn;
                setIsSpeakerOn(next);
                toggleCallSpeaker?.(next);
              }}
            >
              {isSpeakerOn ? (
                <Volume2 size={22} color="#FFFFFF" />
              ) : (
                <VolumeX size={22} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
          <Text style={styles.endCallLabel}>End Call</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121214',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  topBar: {
    alignItems: 'center',
    paddingTop: 10,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  callingType: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(91, 95, 199, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  recipientName: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 6,
  },
  recipientSubtitle: {
    color: '#A0A0A5',
    fontSize: 14,
    marginBottom: 16,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6BB700',
  },
  statusText: {
    color: '#E0E0E0',
    fontSize: 12,
    fontWeight: '500',
  },
  bottomControls: {
    alignItems: 'center',
    paddingBottom: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  auxBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endCallBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.call.reject,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.call.reject,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  endCallLabel: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 10,
  },
});
