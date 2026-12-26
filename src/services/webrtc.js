import { Platform } from 'react-native';

let setAudioModeAsync = null;
try {
  const ExpoAudio = require('expo-audio');
  setAudioModeAsync = ExpoAudio?.setAudioModeAsync || null;
} catch (e) {
  setAudioModeAsync = null;
}

// react-native-webrtc is not bundled in Expo Go.
// Call signaling, ringtones, timers, and UI continue to work in Expo Go mode.
export const isWebRTCAvailable = () => false;
export const getRTCView = () => null;

class WebRTCService {
  constructor() {
    this.callId = null;
    this.peerUserId = null;
  }

  async requestMediaPermissions() {
    return { audioGranted: true, cameraGranted: true };
  }

  async setCallAudioRouting({ speakerOn = true } = {}) {
    if (!setAudioModeAsync || Platform.OS === 'web') return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        allowsRecording: false,
        interruptionMode: 'doNotMix',
        shouldRouteThroughEarpiece: !speakerOn,
      });
    } catch (e) {
      console.warn('[WebRTC] Audio mode error:', e?.message || e);
    }
  }

  async resetAudioRouting() {
    if (!setAudioModeAsync || Platform.OS === 'web') return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        allowsRecording: false,
        interruptionMode: 'mixWithOthers',
        shouldRouteThroughEarpiece: false,
      });
    } catch (e) {
      // ignore
    }
  }

  async startCall({ callId, peerUserId } = {}) {
    this.callId = callId || null;
    this.peerUserId = peerUserId || null;
    console.warn('[WebRTC] Live audio/video media is disabled in Expo Go.');
    return false;
  }

  async handleSignal() {
    // No-op in Expo Go mode
  }

  setMuted() {
    // No-op in Expo Go mode
  }

  setVideoEnabled() {
    // No-op in Expo Go mode
  }

  switchCamera() {
    // No-op in Expo Go mode
  }

  cleanup() {
    this.callId = null;
    this.peerUserId = null;
    this.resetAudioRouting();
  }
}

export const webrtcService = new WebRTCService();
