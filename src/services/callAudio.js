import { Platform, Vibration } from 'react-native';

// Safe optional loading of audio without crashing Expo Go
// In modern Expo Go (SDK 52+), ExponentAV is deprecated/removed and will throw a fatal error if imported directly
let Audio = null;

try {
  const { requireOptionalNativeModule } = require('expo-modules-core');
  const hasExponentAV =
    typeof requireOptionalNativeModule === 'function' &&
    !!requireOptionalNativeModule('ExponentAV');

  if (hasExponentAV) {
    const ExpoAV = require('expo-av');
    Audio = ExpoAV?.Audio || null;
  }
} catch (e) {
  // Graceful fallback for Expo Go runtime where ExponentAV native binary is not bundled
  Audio = null;
}

class MobileCallAudioService {
  constructor() {
    this.ringtoneSound = null;
    this.dialtoneSound = null;
    this.webAudio = null;
    this.isPlaying = false;
  }

  async playOutgoingDialtone() {
    try {
      this.stopAll();

      // Web platform support
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
        try {
          const webSound = new window.Audio('https://assets.mixkit.co/active_storage/sfx/2874/2874-preview.mp3');
          webSound.loop = true;
          webSound.volume = 0.8;
          webSound.play().catch(() => {});
          this.webAudio = webSound;
          this.isPlaying = true;
          return;
        } catch (err) {
          // ignore web audio autoplay policy error
        }
      }

      // Haptic vibration feedback for mobile devices
      if (Platform.OS !== 'web') {
        try {
          Vibration.vibrate([0, 150, 800, 150, 800], true);
        } catch (vErr) {
          // ignore vibration error
        }
      }

      // Native audio playback if supported
      if (Audio) {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        const { sound } = await Audio.Sound.createAsync(
          { uri: 'https://assets.mixkit.co/active_storage/sfx/2874/2874-preview.mp3' },
          { shouldPlay: true, isLooping: true, volume: 0.8 }
        );
        this.dialtoneSound = sound;
      }

      this.isPlaying = true;
    } catch (e) {
      console.warn('[CallAudio] Outgoing audio playback error:', e?.message || e);
    }
  }

  async playIncomingRingtone() {
    try {
      this.stopAll();

      // Web platform support
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
        try {
          const webSound = new window.Audio('https://assets.mixkit.co/active_storage/sfx/1359/1359-preview.mp3');
          webSound.loop = true;
          webSound.volume = 1.0;
          webSound.play().catch(() => {});
          this.webAudio = webSound;
          this.isPlaying = true;
          return;
        } catch (err) {
          // ignore web audio autoplay policy error
        }
      }

      // Haptic vibration feedback for incoming calls (Teams style ring vibration)
      if (Platform.OS !== 'web') {
        try {
          Vibration.vibrate([0, 800, 600, 800, 600, 1000], true);
        } catch (vErr) {
          // ignore vibration error
        }
      }

      // Native audio playback if supported
      if (Audio) {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        const { sound } = await Audio.Sound.createAsync(
          { uri: 'https://assets.mixkit.co/active_storage/sfx/1359/1359-preview.mp3' },
          { shouldPlay: true, isLooping: true, volume: 1.0 }
        );
        this.ringtoneSound = sound;
      }

      this.isPlaying = true;
    } catch (e) {
      console.warn('[CallAudio] Incoming audio playback error:', e?.message || e);
    }
  }

  async stopAll() {
    try {
      // Stop haptic vibration
      if (Platform.OS !== 'web') {
        try {
          Vibration.cancel();
        } catch (e) {
          // ignore
        }
      }

      // Stop web audio
      if (this.webAudio) {
        try {
          this.webAudio.pause();
          this.webAudio.currentTime = 0;
        } catch (e) {
          // ignore
        }
        this.webAudio = null;
      }

      // Stop native audio
      if (this.dialtoneSound) {
        await this.dialtoneSound.stopAsync();
        await this.dialtoneSound.unloadAsync();
        this.dialtoneSound = null;
      }
      if (this.ringtoneSound) {
        await this.ringtoneSound.stopAsync();
        await this.ringtoneSound.unloadAsync();
        this.ringtoneSound = null;
      }
      this.isPlaying = false;
    } catch (e) {
      // ignore
    }
  }
}

export const callAudioService = new MobileCallAudioService();
