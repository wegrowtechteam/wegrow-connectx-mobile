import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const STORAGE_KEY_TOKEN = '@connectx_token';
const STORAGE_KEY_API_URL = '@connectx_api_url';

export const LIVE_BACKEND_URL = 'https://wegrow-connectx-backend.onrender.com';
export const LIVE_API_URL = `${LIVE_BACKEND_URL}/api`;

// Default host
const getDefaultBaseUrl = () => {
  return LIVE_API_URL;
};

let customApiBase = null;

export const getApiBase = async () => {
  if (customApiBase) return customApiBase;
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY_API_URL);
    // Ignore old local emulator/localhost cached values so live backend is used
    if (saved && !saved.includes('10.0.2.2') && !saved.includes('localhost')) {
      customApiBase = saved;
      return saved;
    }
  } catch (e) {
    // ignore
  }
  return getDefaultBaseUrl();
};

export const setApiBase = async (newUrl) => {
  customApiBase = newUrl;
  await AsyncStorage.setItem(STORAGE_KEY_API_URL, newUrl);
};

export const getToken = async () => {
  try {
    return await AsyncStorage.getItem(STORAGE_KEY_TOKEN);
  } catch (e) {
    return null;
  }
};

export const setToken = async (token) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY_TOKEN, token);
  } catch (e) {
    // ignore
  }
};

export const removeToken = async () => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY_TOKEN);
  } catch (e) {
    // ignore
  }
};

const request = async (endpoint, options = {}) => {
  const token = await getToken();
  const base = await getApiBase();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs || 30000;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    const fullUrl = `${base}${endpoint}`;
    const res = await fetch(fullUrl, {
      ...options,
      headers,
      ...(controller ? { signal: controller.signal } : {}),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || `Request failed with ${res.status}`);
    }
    return data;
  } catch (error) {
    const msg =
      error?.name === 'AbortError'
        ? 'Request timed out. Please try again.'
        : error.message;
    console.warn(`[API] Error on ${endpoint}:`, msg);
    throw new Error(msg);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

export const api = {
  // Auth
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (userData) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),
  getMe: () => request('/auth/me'),
  getDemoAccounts: () => request('/auth/demo-accounts'),

  // Users & Presence
  getUsers: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/users${q ? `?${q}` : ''}`);
  },
  getUser: (id) => request(`/users/${id}`),
  updateProfile: (profileData) =>
    request('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    }),
  updateStatus: (status, statusMessage) =>
    request('/users/status', {
      method: 'PUT',
      body: JSON.stringify({ status, statusMessage }),
    }),

  // Brands & Channels
  getBrands: () => request('/brands'),
  getChannels: (brandId) =>
    request(`/channels${brandId ? `?brandId=${brandId}` : ''}`),
  createChannel: (channelData) =>
    request('/channels', {
      method: 'POST',
      body: JSON.stringify(channelData),
    }),
  getChannelMessages: (channelId) =>
    request(`/channels/${channelId}/messages`),
  markChannelRead: (channelId) =>
    request(`/channels/${channelId}/read`, {
      method: 'PUT',
    }),

  // Messages
  sendMessage: (msgData) =>
    request('/messages', {
      method: 'POST',
      body: JSON.stringify(msgData),
    }),
  editMessage: (messageId, text, subject) =>
    request(`/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({
        text,
        ...(subject !== undefined ? { subject } : {}),
      }),
    }),
  toggleReaction: (messageId, emoji) =>
    request(`/messages/${messageId}/reaction`, {
      method: 'PUT',
      body: JSON.stringify({ emoji }),
    }),
  deleteMessage: (messageId) =>
    request(`/messages/${messageId}`, {
      method: 'DELETE',
    }),

  // Chats
  getChats: () => request('/chats'),
  getChat: (chatId) => request(`/chats/${chatId}`),
  createChat: (type, participants, name) =>
    request('/chats', {
      method: 'POST',
      body: JSON.stringify({ type, participants, participantIds: participants, name }),
    }),
  getChatMessages: (chatId) => request(`/chats/${chatId}/messages`),
  markChatRead: (chatId) =>
    request(`/chats/${chatId}/read`, {
      method: 'PUT',
    }),
  sendChatMessage: (chatId, text, attachments = []) =>
    request(`/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, attachments }),
    }),
  toggleChatReaction: (chatId, messageId, emoji) =>
    request(`/messages/${messageId}/reaction`, {
      method: 'PUT',
      body: JSON.stringify({ emoji }),
    }),

  // Activities
  getActivities: () => request('/activities'),
  markActivityRead: (activityId) =>
    request(`/activities/${activityId}/read`, { method: 'PUT' }),
  markAllActivitiesRead: () =>
    request('/activities/read-all', { method: 'PUT' }),
};
