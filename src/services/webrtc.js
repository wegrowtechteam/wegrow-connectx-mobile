import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

let webrtc = null;

if (Platform.OS !== 'web' && NativeModules.WebRTCModule) {
  try {
    webrtc = require('react-native-webrtc');
  } catch (e) {
    webrtc = null;
  }
}

let setAudioModeAsync = null;
try {
  const ExpoAudio = require('expo-audio');
  setAudioModeAsync = ExpoAudio?.setAudioModeAsync || null;
} catch (e) {
  setAudioModeAsync = null;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export const isWebRTCAvailable = () => Boolean(webrtc?.RTCPeerConnection);
export const getRTCView = () => webrtc?.RTCView || null;

class WebRTCService {
  constructor() {
    this.pc = null;
    this.localStream = null;
    this.remoteStream = null;
    this.callId = null;
    this.peerUserId = null;
    this.pendingCandidates = [];
    this.pendingSignals = [];
    this.isStarting = false;
    this.onSignalCallback = null;
    this.onLocalStreamCallback = null;
    this.onRemoteStreamCallback = null;
    this.onConnectionStateCallback = null;
  }

  async requestMediaPermissions(isVideo) {
    if (Platform.OS !== 'android') {
      return { audioGranted: true, cameraGranted: true };
    }
    const perms = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    if (isVideo) {
      perms.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    }
    const results = await PermissionsAndroid.requestMultiple(perms);
    const audioGranted =
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
      PermissionsAndroid.RESULTS.GRANTED;
    const cameraGranted = !isVideo
      ? true
      : results[PermissionsAndroid.PERMISSIONS.CAMERA] ===
        PermissionsAndroid.RESULTS.GRANTED;
    return { audioGranted, cameraGranted };
  }

  async setCallAudioRouting({ speakerOn = true } = {}) {
    if (!setAudioModeAsync || Platform.OS === 'web') return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        allowsRecording: true,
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

  async startCall({
    callId,
    peerUserId,
    isVideo = false,
    isCaller = false,
    onSignal,
    onLocalStream,
    onRemoteStream,
    onConnectionState,
  }) {
    if (!isWebRTCAvailable()) {
      console.warn('[WebRTC] Native WebRTCModule unavailable (Expo Go).');
      return false;
    }

    this.cleanup({ keepPendingSignals: true });

    this.isStarting = true;
    this.callId = callId;
    this.peerUserId = peerUserId;
    this.onSignalCallback = onSignal;
    this.onLocalStreamCallback = onLocalStream;
    this.onRemoteStreamCallback = onRemoteStream;
    this.onConnectionStateCallback = onConnectionState;

    try {
      const { audioGranted, cameraGranted } = await this.requestMediaPermissions(isVideo);
      if (!audioGranted) {
        throw new Error('Microphone permission is required for calls.');
      }

      await this.setCallAudioRouting({ speakerOn: isVideo });

      const useVideo = Boolean(isVideo && cameraGranted);
      const stream = await webrtc.mediaDevices.getUserMedia({
        audio: true,
        video: useVideo
          ? {
              facingMode: 'user',
              width: { ideal: 640 },
              height: { ideal: 480 },
              frameRate: { ideal: 24 },
            }
          : false,
      });

      if (this.callId !== callId) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      this.localStream = stream;
      this.onLocalStreamCallback?.({
        stream,
        url: stream.toURL(),
        hasVideo: stream.getVideoTracks().length > 0,
      });

      const pc = new webrtc.RTCPeerConnection({ iceServers: ICE_SERVERS });
      this.pc = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.onicecandidate = (event) => {
        if (event?.candidate && this.callId === callId && this.peerUserId) {
          this.onSignalCallback?.({
            callId: this.callId,
            to: this.peerUserId,
            targetUserId: this.peerUserId,
            signal: {
              type: 'candidate',
              candidate: event.candidate.toJSON
                ? event.candidate.toJSON()
                : event.candidate,
            },
          });
        }
      };

      pc.ontrack = (event) => {
        if (this.callId !== callId) return;
        let nextRemote = event?.streams?.[0] || null;
        if (!nextRemote && event?.track) {
          if (!this.remoteStream) {
            this.remoteStream = new webrtc.MediaStream();
          }
          this.remoteStream.addTrack(event.track);
          nextRemote = this.remoteStream;
        }
        if (nextRemote) {
          this.remoteStream = nextRemote;
          this.onRemoteStreamCallback?.({
            stream: nextRemote,
            url: nextRemote.toURL(),
            hasVideo: nextRemote.getVideoTracks().length > 0,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (this.callId !== callId) return;
        this.onConnectionStateCallback?.(pc.connectionState);
      };

      this.isStarting = false;

      if (isCaller) {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: isVideo,
        });
        await pc.setLocalDescription(offer);
        this.onSignalCallback?.({
          callId: this.callId,
          to: this.peerUserId,
          targetUserId: this.peerUserId,
          signal: {
            type: offer.type || 'offer',
            sdp: offer.sdp,
          },
        });
      }

      await this._flushPendingSignals();
      return true;
    } catch (err) {
      this.isStarting = false;
      console.warn('[WebRTC] Start error:', err?.message || err);
      return false;
    }
  }

  async handleSignal({ callId, signal }) {
    if (!signal || !isWebRTCAvailable()) return;

    if (!this.pc || this.isStarting || (callId && this.callId && callId !== this.callId)) {
      if (!this.callId || !callId || callId === this.callId) {
        this.pendingSignals.push({ callId, signal });
      }
      return;
    }

    await this._processSignal(signal);
  }

  async _flushPendingSignals() {
    if (!this.pc || this.pendingSignals.length === 0) return;
    const queued = [...this.pendingSignals];
    this.pendingSignals = [];
    for (const item of queued) {
      if (!item.callId || item.callId === this.callId) {
        await this._processSignal(item.signal);
      }
    }
  }

  async _processSignal(signal) {
    if (!this.pc || !signal) return;
    try {
      const desc = signal.sdp
        ? { type: signal.type || signal.sdp.type, sdp: signal.sdp.sdp || signal.sdp }
        : null;

      if (desc?.type === 'offer') {
        await this.pc.setRemoteDescription(new webrtc.RTCSessionDescription(desc));
        await this._flushPendingCandidates();
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        this.onSignalCallback?.({
          callId: this.callId,
          to: this.peerUserId,
          targetUserId: this.peerUserId,
          signal: {
            type: answer.type || 'answer',
            sdp: answer.sdp,
          },
        });
      } else if (desc?.type === 'answer') {
        await this.pc.setRemoteDescription(new webrtc.RTCSessionDescription(desc));
        await this._flushPendingCandidates();
      } else if (signal.type === 'candidate' || signal.candidate) {
        const candidateInit = signal.candidate || signal;
        if (!this.pc.remoteDescription) {
          this.pendingCandidates.push(candidateInit);
        } else {
          await this.pc.addIceCandidate(new webrtc.RTCIceCandidate(candidateInit));
        }
      }
    } catch (err) {
      console.warn('[WebRTC] Signal error:', err?.message || err);
    }
  }

  async _flushPendingCandidates() {
    if (!this.pc || this.pendingCandidates.length === 0) return;
    const candidates = [...this.pendingCandidates];
    this.pendingCandidates = [];
    for (const candidate of candidates) {
      try {
        await this.pc.addIceCandidate(new webrtc.RTCIceCandidate(candidate));
      } catch (e) {
        // ignore stale ICE candidate
      }
    }
  }

  setMuted(muted) {
    if (!this.localStream) return;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  setVideoEnabled(enabled) {
    if (!this.localStream) return;
    this.localStream.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  switchCamera() {
    if (!this.localStream) return;
    const videoTrack = this.localStream.getVideoTracks()[0];
    if (videoTrack && typeof videoTrack._switchCamera === 'function') {
      videoTrack._switchCamera();
    }
  }

  cleanup({ keepPendingSignals = false } = {}) {
    this.isStarting = false;
    this.pendingCandidates = [];
    if (!keepPendingSignals) {
      this.pendingSignals = [];
    }

    if (this.pc) {
      try {
        this.pc.onicecandidate = null;
        this.pc.ontrack = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
      } catch (e) {
        // ignore
      }
      this.pc = null;
    }

    if (this.localStream) {
      try {
        this.localStream.getTracks().forEach((track) => track.stop());
      } catch (e) {
        // ignore
      }
      this.localStream = null;
    }

    this.remoteStream = null;
    this.callId = null;
    this.peerUserId = null;
    this.resetAudioRouting();
  }
}

export const webrtcService = new WebRTCService();
