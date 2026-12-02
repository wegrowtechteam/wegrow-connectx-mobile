import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../common/Avatar';
import { COLORS } from '../../theme/colors';
import { Mic, MicOff, Video, VideoOff, Volume2, PhoneOff } from 'lucide-react-native';

const formatDuration = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export const ActiveCallModal = () => {
  const { activeCall, callDuration, endActiveCall } = useApp();
  const { user } = useAuth();

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(activeCall?.callType === 'video');
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  if (!activeCall) return null;

  // Identify remote participant
  const remoteUser =
    activeCall.caller?._id === user?._id
      ? activeCall.recipient || { name: 'Participant' }
      : activeCall.caller || { name: 'Caller' };

  return (
    <Modal visible={true} transparent={false} animationType="slide">
      <SafeAreaView style={styles.container}>
        {/* Top Header with Duration */}
        <View style={styles.topBar}>
          <View style={styles.durationBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.durationText}>{formatDuration(callDuration)}</Text>
          </View>
          <Text style={styles.callTitle}>
            Teams {activeCall.callType === 'video' ? 'Video' : 'Audio'} Call
          </Text>
        </View>

        {/* Video / Tile Grid */}
        <View style={styles.videoGrid}>
          {/* Main Remote User Tile */}
          <View style={styles.remoteTile}>
            <Avatar
              name={remoteUser.name || 'Participant'}
              size={90}
              fontSize={32}
              showStatus={false}
              bgColor={COLORS.primary}
            />
            <Text style={styles.remoteName}>{remoteUser.name || 'Participant'}</Text>
            <View style={styles.speakingIndicator}>
              <Text style={styles.speakingText}>Connected (MS Teams Calling)</Text>
            </View>
          </View>

          {/* Local User Mini-Tile Preview */}
          <View style={styles.localPreview}>
            <Avatar
              name={user?.name || 'You'}
              size={36}
              fontSize={13}
              showStatus={false}
              bgColor={COLORS.primaryDark}
            />
            <Text style={styles.localName}>You</Text>
          </View>
        </View>

        {/* Bottom Call Controls Toolbar */}
        <View style={styles.controlsBar}>
          {/* Mute Mic */}
          <TouchableOpacity
            onPress={() => setIsMuted(!isMuted)}
            style={[styles.toolBtn, isMuted && styles.toolBtnActive]}
            activeOpacity={0.7}
          >
            {isMuted ? (
              <MicOff size={22} color="#FFFFFF" />
            ) : (
              <Mic size={22} color="#FFFFFF" />
            )}
          </TouchableOpacity>

          {/* Toggle Video */}
          <TouchableOpacity
            onPress={() => setIsVideoOn(!isVideoOn)}
            style={[styles.toolBtn, !isVideoOn && styles.toolBtnActive]}
            activeOpacity={0.7}
          >
            {isVideoOn ? (
              <Video size={22} color="#FFFFFF" />
            ) : (
              <VideoOff size={22} color="#FFFFFF" />
            )}
          </TouchableOpacity>

          {/* Speaker */}
          <TouchableOpacity
            onPress={() => setIsSpeakerOn(!isSpeakerOn)}
            style={[styles.toolBtn, !isSpeakerOn && styles.toolBtnActive]}
            activeOpacity={0.7}
          >
            <Volume2 size={22} color="#FFFFFF" />
          </TouchableOpacity>

          {/* End Call */}
          <TouchableOpacity
            onPress={endActiveCall}
            style={styles.endBtn}
            activeOpacity={0.8}
          >
            <PhoneOff size={26} color="#FFFFFF" />
          </TouchableOpacity>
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
  },
  topBar: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    marginBottom: 4,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6BB700',
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  callTitle: {
    color: '#8E8E93',
    fontSize: 12,
  },
  videoGrid: {
    flex: 1,
    marginHorizontal: 16,
    marginVertical: 10,
    backgroundColor: '#1A1C20',
    borderRadius: 16,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2A2C32',
  },
  remoteTile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  remoteName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 14,
  },
  speakingIndicator: {
    backgroundColor: 'rgba(91, 95, 199, 0.25)',
    borderColor: COLORS.primary,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  speakingText: {
    color: '#9EA2FF',
    fontSize: 11,
    fontWeight: '600',
  },
  localPreview: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    width: 80,
    height: 100,
    backgroundColor: '#262830',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3A3C45',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  localName: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 20,
    backgroundColor: '#141518',
    borderTopWidth: 1,
    borderTopColor: '#24252A',
  },
  toolBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  endBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.call.reject,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.call.reject,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
});
