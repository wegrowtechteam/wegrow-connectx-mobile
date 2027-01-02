import { io } from 'socket.io-client';
import { getApiBase } from './api';

class SocketService {
  constructor() {
    this.socket = null;
    this.userId = null;
    this.manualStatus = null;
    this.manualStatusMessage = undefined;
    this._reassertTimer = null;
    this.listeners = new Map();
    this.joinedChats = new Set();
    this.joinedChannels = new Set();
  }

  setManualPresence(status, statusMessage) {
    if (status) {
      this.manualStatus = status;
      this.manualStatusMessage = statusMessage;
    }
  }

  async connect(userId, manualStatus = null, manualStatusMessage = undefined) {
    if (manualStatus) {
      this.manualStatus = manualStatus;
      this.manualStatusMessage = manualStatusMessage;
    }
    if (this.socket && this.userId === userId) {
      if (this.socket.disconnected) {
        this.socket.connect();
      }
      return;
    }

    this.userId = userId;
    const apiBase = await getApiBase();
    // Strip trailing /api for socket connection
    const socketHost = apiBase.replace(/\/api\/?$/, '');

    this.socket = io(socketHost, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      forceNew: true,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected to', socketHost, 'ID:', this.socket.id);
      if (this.userId) {
        this.socket.emit('auth:register', { userId: this.userId });
        if (this.manualStatus) {
          this.socket.emit('status:change', {
            userId: this.userId,
            status: this.manualStatus,
            statusMessage: this.manualStatusMessage,
          });
          if (this._reassertTimer) clearTimeout(this._reassertTimer);
          this._reassertTimer = setTimeout(() => {
            if (this.socket && this.socket.connected && this.userId && this.manualStatus) {
              this.socket.emit('status:change', {
                userId: this.userId,
                status: this.manualStatus,
                statusMessage: this.manualStatusMessage,
              });
            }
          }, 400);
        }
      }
      for (const chatId of this.joinedChats) {
        this.socket.emit('chat:join', { chatId });
      }
      for (const channelId of this.joinedChannels) {
        this.socket.emit('channel:join', { channelId });
      }
    });

    this.socket.on('disconnect', () => {
      console.log('[Socket] Disconnected');
    });

    // Reattach listeners
    for (const [event, callbacks] of this.listeners.entries()) {
      callbacks.forEach((cb) => this.socket.on(event, cb));
    }
  }

  disconnect() {
    this.joinedChats.clear();
    this.joinedChannels.clear();
    if (this._reassertTimer) {
      clearTimeout(this._reassertTimer);
      this._reassertTimer = null;
    }
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.userId = null;
    }
    this.manualStatus = null;
    this.manualStatusMessage = undefined;
  }

  joinChannel(channelId) {
    if (!channelId) return;
    const wasJoined = this.joinedChannels.has(channelId);
    this.joinedChannels.add(channelId);
    if (this.socket && !wasJoined) {
      this.socket.emit('channel:join', { channelId });
    }
  }

  leaveChannel(channelId) {
    if (!channelId) return;
    this.joinedChannels.delete(channelId);
    if (this.socket) this.socket.emit('channel:leave', { channelId });
  }

  joinChat(chatId) {
    if (!chatId) return;
    const wasJoined = this.joinedChats.has(chatId);
    this.joinedChats.add(chatId);
    if (this.socket && this.socket.connected && !wasJoined) {
      this.socket.emit('chat:join', { chatId });
    } else if (this.socket && !wasJoined) {
      this.socket.emit('chat:join', { chatId });
    }
  }

  leaveChat(chatId) {
    if (!chatId) return;
    this.joinedChats.delete(chatId);
    if (this.socket) this.socket.emit('chat:leave', { chatId });
  }

  startTyping(contextType, contextId, user) {
    if (this.socket) this.socket.emit('typing:start', { contextType, contextId, user });
  }

  stopTyping(contextType, contextId, user) {
    if (this.socket) this.socket.emit('typing:stop', { contextType, contextId, user });
  }

  changeStatus(userId, status, statusMessage) {
    if (status) {
      this.manualStatus = status;
      this.manualStatusMessage = statusMessage;
    }
    if (this.socket) this.socket.emit('status:change', { userId, status, statusMessage });
  }

  // Calling signaling
  initiateCall(callData) {
    if (this.socket) this.socket.emit('call:initiate', callData);
  }

  acceptCall(callData) {
    if (this.socket) this.socket.emit('call:accept', callData);
  }

  rejectCall(callData) {
    if (this.socket) this.socket.emit('call:reject', callData);
  }

  endCall(callData) {
    if (this.socket) this.socket.emit('call:end', callData);
  }

  sendCallSignal(signalData) {
    if (this.socket) this.socket.emit('call:signal', signalData);
  }

  sendCallBusy(busyData) {
    if (this.socket) this.socket.emit('call:busy', busyData);
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }
}

export const socketService = new SocketService();
