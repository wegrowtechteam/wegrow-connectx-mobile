import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getRTCView } from '../../services/webrtc';
import { Avatar } from '../common/Avatar';
import { COLORS } from '../../theme/colors';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  SwitchCamera,
  PhoneOff,
} from 'lucide-react-native';

const formatDuration = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export const ActiveCallModal = () => {
  const {
    activeCall,
    callDuration,
    localStream,
    remoteStream,
    callConnectionState,
    endActiveCall,
    toggleCallMute,
    toggleCallVideo,
    toggleCallSpeaker,
    switchCallCamera,
  } = useApp();
  const { user } = useAuth();

  const isVideoCall = activeCall?.callType === 'video';
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(isVideoCall);
  const [isSpeakerOn, setIsSpeakerOn] = useState(isVideoCall);
  const [isFrontCamera, setIsFrontCamera] = useState(true);

  useEffect(() => {
    const videoCall = activeCall?.callType === 'video';
    setIsMuted(false);
    setIsVideoOn(videoCall);
    setIsSpeakerOn(videoCall);
    setIsFrontCamera(true);
  }, [activeCall?.callId, activeCall?.callType]);

  if (!activeCall) return null;

  const RTCView = getRTCView();
  const remoteUser =
    activeCall.caller?._id === user?._id
      ? activeCall.recipient || { name: 'Participant' }
      : activeCall.caller || { name: 'Caller' };

  const remoteUrl = remoteStream?.url || remoteStream?.toURL?.() || null;
  const remoteHasVideo = Boolean(
    isVideoCall &&
      remoteUrl &&
      (remoteStream?.hasVideo ?? remoteStream?.getVideoTracks?.()?.length > 0)
  );

  const localUrl = localStream?.url || localStream?.toURL?.() || null;
  const localHasVideo = Boolean(
    isVideoCall &&
      isVideoOn &&
      localUrl &&
      (localStream?.hasVideo ?? localStream?.getVideoTracks?.()?.length > 0)
  );

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    toggleCallMute(next);
  };

  const handleToggleVideo = () => {
    if (!isVideoCall) return;
    const next = !isVideoOn;
    setIsVideoOn(next);
    toggleCallVideo(next);
  };

  const handleToggleSpeaker = () => {
    const next = !isSpeakerOn;
    setIsSpeakerOn(next);
    toggleCallSpeaker(next);
  };

  const handleSwitchCamera = () => {
    if (!localHasVideo) return;
    setIsFrontCamera((prev) => !prev);
    switchCallCamera();
  };

  const getStatusLabel = () => {
    if (callConnectionState === 'no-webrtc') {
      return 'Live audio/video requires a dev build (Expo Go mode)';
    }
    if (callConnectionState === 'connected') {
      return isVideoCall ? 'Live Video & Audio Connected' : 'Live Voice Connected';
    }
    if (callConnectionState === 'failed' || callConnectionState === 'disconnected') {
      return 'Reconnecting media...';
    }
    return 'Connecting audio & video...';
  };

  return (
    <Modal visible={true} transparent={false} animationType="slide">
      <SafeAreaView style={styles.container}>
        {/* Top Header with Duration */}
        <View style={styles.topBar}>
          <View style={styles.durationBadge}>
            <View
              style={[
                styles.liveDot,
                callConnectionState === 'connected' && styles.liveDotConnected,
              ]}
            />
            <Text style={styles.durationText}>{formatDuration(callDuration)}</Text>
          </View>
          <Text style={styles.callTitle}>
            Teams {isVideoCall ? 'Video' : 'Audio'} Call
          </Text>
        </View>

        {/* Video / Tile Grid */}
        <View style={styles.videoGrid}>
          {RTCView && remoteHasVideo ? (
            <RTCView
              streamURL={remoteUrl}
              style={styles.remoteVideo}
              objectFit="cover"
              zOrder={0}
            />
          ) : (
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
                <Text style={styles.speakingText}>{getStatusLabel()}</Text>
              </View>
            </View>
          )}

          {/* Local User Mini-Tile Preview */}
          <View style={styles.localPreview}>
            {RTCView && localHasVideo ? (
              <RTCView
                streamURL={localUrl}
                style={styles.localVideo}
                objectFit="cover"
                mirror={isFrontCamera}
                zOrder={1}
              />
            ) : (
              <View style={styles.localAvatarWrap}>
                <Avatar
                  name={user?.name || 'You'}
                  size={36}
                  fontSize={13}
                  showStatus={false}
                  bgColor={COLORS.primaryDark}
                />
                <Text style={styles.localName}>
                  {isMuted ? 'Muted' : 'You'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Bottom Call Controls Toolbar */}
        <View style={styles.controlsBar}>
          <TouchableOpacity
            onPress={handleToggleMute}
            style={[styles.toolBtn, isMuted && styles.toolBtnActive]}
            activeOpacity={0.7}
          >
            {isMuted ? (
              <MicOff size={22} color="#FFFFFF" />
            ) : (
              <Mic size={22} color="#FFFFFF" />
            )}
          </TouchableOpacity>

          {isVideoCall && (
            <TouchableOpacity
              onPress={handleToggleVideo}
              style={[styles.toolBtn, !isVideoOn && styles.toolBtnActive]}
              activeOpacity={0.7}
            >
              {isVideoOn ? (
                <Video size={22} color="#FFFFFF" />
              ) : (
                <VideoOff size={22} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          )}

          {isVideoCall && isVideoOn && (
            <TouchableOpacity
              onPress={handleSwitchCamera}
              style={styles.toolBtn}
              activeOpacity={0.7}
            >
              <SwitchCamera size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={handleToggleSpeaker}
            style={[styles.toolBtn, isSpeakerOn && styles.toolBtnActive]}
            activeOpacity={0.7}
          >
            {isSpeakerOn ? (
              <Volume2 size={22} color="#FFFFFF" />
            ) : (
              <VolumeX size={22} color="#FFFFFF" />
            )}
          </TouchableOpacity>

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
    backgroundColor: '#FAA81A',
  },
  liveDotConnected: {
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
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2A2C32',
  },
  remoteVideo: {
    width: '100%',
    height: '100%',
  },
  remoteTile: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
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
    textAlign: 'center',
  },
  localPreview: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    width: 96,
    height: 128,
    backgroundColor: '#262830',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3A3C45',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  localVideo: {
    width: '100%',
    height: '100%',
  },
  localAvatarWrap: {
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
    gap: 14,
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
    backgroundColor: 'rgba(91, 95, 199, 0.65)',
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
