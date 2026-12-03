import { Platform, Vibration } from 'react-native';

let createAudioPlayer = null;
let setAudioModeAsync = null;

try {
  const ExpoAudio = require('expo-audio');
  createAudioPlayer = ExpoAudio?.createAudioPlayer || null;
  setAudioModeAsync = ExpoAudio?.setAudioModeAsync || null;
} catch (e) {
  createAudioPlayer = null;
  setAudioModeAsync = null;
}

const RINGTONE_SOURCE = require('../../assets/sounds/ringtone.wav');
const DIALTONE_SOURCE = require('../../assets/sounds/dialtone.wav');
const WEB_RINGTONE_URL = 'https://assets.mixkit.co/active_storage/sfx/1359/1359-preview.mp3';
const WEB_DIALTONE_URL = 'https://assets.mixkit.co/active_storage/sfx/2874/2874-preview.mp3';

class MobileCallAudioService {
  constructor() {
    this.player = null;
    this.webAudio = null;
    this.isPlaying = false;
    this.sessionId = 0;
  }

  async _playNative({ source, webUrl, volume, vibrationPattern }) {
    const session = ++this.sessionId;
    await this._stopCurrent({ bumpSession: false });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
      try {
        const webSound = new window.Audio(webUrl);
        webSound.loop = true;
        webSound.volume = volume;
        webSound.play().catch(() => { });
        this.webAudio = webSound;
        this.isPlaying = true;
      } catch (err) {
        // ignore web audio autoplay policy error
      }
      return;
    }

    if (Platform.OS !== 'web') {
      try {
        Vibration.vibrate(vibrationPattern, true);
      } catch (vErr) {
        // ignore vibration error
      }
    }

    if (!createAudioPlayer) return;

    try {
      if (setAudioModeAsync) {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          shouldRouteThroughEarpiece: false,
        });
      }

      if (session !== this.sessionId) return;

      const player = createAudioPlayer(source);
      player.loop = true;
      player.volume = volume;
      player.play();

      if (session !== this.sessionId) {
        try {
          player.pause();
          player.remove();
        } catch (e) {
          // ignore
        }
        return;
      }

      this.player = player;
      this.isPlaying = true;
    } catch (e) {
      console.warn('[CallAudio] Playback error:', e?.message || e);
    }
  }

  async playOutgoingDialtone() {
    await this._playNative({
      source: DIALTONE_SOURCE,
      webUrl: WEB_DIALTONE_URL,
      volume: 0.75,
      vibrationPattern: [0, 150, 800, 150, 800],
    });
  }

  async playIncomingRingtone() {
    await this._playNative({
      source: RINGTONE_SOURCE,
      webUrl: WEB_RINGTONE_URL,
      volume: 1.0,
      vibrationPattern: [0, 800, 600, 800, 600, 1000],
    });
  }

  async _stopCurrent({ bumpSession = true } = {}) {
    if (bumpSession) {
      this.sessionId += 1;
    }

    if (Platform.OS !== 'web') {
      try {
        Vibration.cancel();
      } catch (e) {
        // ignore
      }
    }

    if (this.webAudio) {
      try {
        this.webAudio.pause();
        this.webAudio.currentTime = 0;
      } catch (e) {
        // ignore
      }
      this.webAudio = null;
    }

    if (this.player) {
      try {
        this.player.pause();
        this.player.remove();
      } catch (e) {
        // ignore
      }
      this.player = null;
    }

    this.isPlaying = false;
  }

  async stopAll() {
    await this._stopCurrent({ bumpSession: true });
  }
}

export const callAudioService = new MobileCallAudioService();
