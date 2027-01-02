import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { callAudioService } from '../services/callAudio';
import { notificationService } from '../services/notifications';
import { webrtcService, isWebRTCAvailable } from '../services/webrtc';
import { useAuth } from './AuthContext';
import { getTheme } from '../theme/colors';

const toggleReactionOptimistic = (msg, emoji, userId, userName = 'You') => {
  const uid = String(userId || '');
  const existingReactions = Array.isArray(msg.reactions) ? msg.reactions : [];
  const alreadyHadSameEmoji = existingReactions.some(
    (r) =>
      r.emoji === emoji &&
      Array.isArray(r.users) &&
      r.users.some((u) => String(u?._id || u) === uid)
  );

  // Enforce 1 emoji per user per message: strip user from all previous reactions first
  let nextReactions = existingReactions
    .map((r) => ({
      ...r,
      users: (Array.isArray(r.users) ? r.users : []).filter(
        (u) => String(u?._id || u) !== uid
      ),
    }))
    .filter((r) => r.users.length > 0);

  // Add only the latest clicked emoji unless toggling off the exact same one
  if (!alreadyHadSameEmoji) {
    const existingIdx = nextReactions.findIndex((r) => r.emoji === emoji);
    if (existingIdx > -1) {
      nextReactions[existingIdx] = {
        ...nextReactions[existingIdx],
        users: [...nextReactions[existingIdx].users, { _id: uid, name: userName }],
      };
    } else {
      nextReactions.push({ emoji, users: [{ _id: uid, name: userName }] });
    }
  }

  return { ...msg, reactions: nextReactions };
};

const getChannelKey = (ch) => ch?.id || ch?._id || null;

const appendChannelReply = (messages, parentId, replyMsg) => {
  const replyId = replyMsg?._id || replyMsg?.id;
  return messages.map((post) => {
    const postId = post?._id || post?.id;
    if (!postId || String(postId) !== String(parentId)) return post;

    const existingReplies = Array.isArray(post.replies) ? post.replies : [];
    const alreadyExists =
      replyId &&
      existingReplies.some((r) => String(r?._id || r?.id) === String(replyId));
    if (alreadyExists) return post;

    const nextReplies = [...existingReplies, replyMsg];
    return {
      ...post,
      replies: nextReplies,
      replyCount: Math.max(Number(post.replyCount) || 0, nextReplies.length),
      lastReplyAt: replyMsg.createdAt || new Date().toISOString(),
    };
  });
};

const updateChannelMessageById = (messages, updatedMsg) => {
  const targetId = String(updatedMsg?._id || updatedMsg?.id || '');
  if (!targetId) return messages;
  return messages.map((m) => {
    if (String(m?._id || m?.id) === targetId) {
      return { ...updatedMsg, replies: Array.isArray(m.replies) ? m.replies : (updatedMsg.replies || []) };
    }
    if (Array.isArray(m.replies) && m.replies.some((r) => String(r?._id || r?.id) === targetId)) {
      return {
        ...m,
        replies: m.replies.map((r) =>
          String(r?._id || r?.id) === targetId ? updatedMsg : r
        ),
      };
    }
    return m;
  });
};

const removeChannelMessageById = (messages, messageId, parentMessageId = null) => {
  const targetId = String(messageId || '');
  if (!targetId) return messages;
  if (parentMessageId) {
    return messages.map((m) => {
      if (String(m?._id || m?.id) !== String(parentMessageId)) return m;
      const nextReplies = (m.replies || []).filter(
        (r) => String(r?._id || r?.id) !== targetId
      );
      return {
        ...m,
        replies: nextReplies,
        replyCount: Math.max(0, nextReplies.length),
      };
    });
  }
  return messages
    .filter((m) => String(m?._id || m?.id) !== targetId)
    .map((m) => {
      if (!Array.isArray(m.replies)) return m;
      const nextReplies = m.replies.filter(
        (r) => String(r?._id || r?.id) !== targetId
      );
      if (nextReplies.length === m.replies.length) return m;
      return { ...m, replies: nextReplies, replyCount: nextReplies.length };
    });
};

const AppContext = createContext(null);
const STORAGE_KEY_THEME = '@connectx_theme';
const getHiddenMsgsKey = (userId) => `@connectx_hidden_msgs_${String(userId)}`;

const filterHiddenChannelMessages = (messages, hiddenSet) => {
  if (!hiddenSet || hiddenSet.size === 0 || !Array.isArray(messages)) return messages;
  return messages
    .filter((m) => !hiddenSet.has(String(m?._id || m?.id || '')))
    .map((m) =>
      Array.isArray(m.replies)
        ? {
            ...m,
            replies: m.replies.filter(
              (r) => !hiddenSet.has(String(r?._id || r?.id || ''))
            ),
          }
        : m
    );
};

export const AppProvider = ({ children }) => {
  const { user, manualPresence, syncLocalUserStatus } = useAuth();

  // Navigation + History stack for Android back button
  const [currentTab, setCurrentTabState] = useState('chat'); // 'activity' | 'chat' | 'teams' | 'calls' | 'profile'
  const tabHistoryRef = useRef([]);
  const [activeConversation, setActiveConversation] = useState(null);

  const setCurrentTab = useCallback((nextTab) => {
    setCurrentTabState((prevTab) => {
      if (prevTab && prevTab !== nextTab) {
        const nextHistory = [...tabHistoryRef.current, prevTab].slice(-10);
        tabHistoryRef.current = nextHistory;
      }
      return nextTab;
    });
  }, []);

  const goBackTab = useCallback(() => {
    if (tabHistoryRef.current.length > 0) {
      const history = [...tabHistoryRef.current];
      const prevTab = history.pop();
      tabHistoryRef.current = history;
      setCurrentTabState(prevTab || 'chat');
      return true;
    }
    return false;
  }, []);

  // Theme
  const [isDark, setIsDark] = useState(true);
  const theme = getTheme(isDark);

  // Brand & Channels
  const [currentBrand, setCurrentBrand] = useState('wegrow');
  const [brands, setBrands] = useState([]);
  const [channels, setChannels] = useState([]);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [channelMessages, setChannelMessages] = useState([]);
  const [unreadChannelCounts, setUnreadChannelCounts] = useState({});

  // Chats & In-App Notifications
  const [chats, setChats] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [inAppNotification, setInAppNotification] = useState(null);

  // Users & Activities
  const [users, setUsers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [unreadActivitiesCount, setUnreadActivitiesCount] = useState(0);

  // Microsoft Teams Direct Calling
  const [outgoingCall, setOutgoingCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [callDuration, setCallDuration] = useState(0);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callConnectionState, setCallConnectionState] = useState('connecting');

  const callTimerRef = useRef(null);
  const notificationTimerRef = useRef(null);
  const activeConversationRef = useRef(null);
  const currentTabRef = useRef(currentTab);
  const currentChannelRef = useRef(currentChannel);
  const currentBrandRef = useRef(currentBrand);
  const channelsRef = useRef([]);
  const chatsRef = useRef([]);
  const outgoingCallRef = useRef(null);
  const activeCallRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const userRef = useRef(user);
  const manualPresenceRef = useRef(manualPresence);
  const syncLocalUserStatusRef = useRef(syncLocalUserStatus);
  const initialNotifHandledRef = useRef(false);
  const hiddenMessageIdsRef = useRef(new Set());

  useEffect(() => {
    if (!user?._id) {
      hiddenMessageIdsRef.current = new Set();
      return;
    }
    let cancelled = false;
    AsyncStorage.getItem(getHiddenMsgsKey(user._id))
      .then((raw) => {
        if (cancelled) return;
        const parsed = raw ? JSON.parse(raw) : [];
        hiddenMessageIdsRef.current = new Set(Array.isArray(parsed) ? parsed.map(String) : []);
      })
      .catch(() => {
        if (!cancelled) hiddenMessageIdsRef.current = new Set();
      });
    return () => { cancelled = true; };
  }, [user?._id]);

  useEffect(() => { activeConversationRef.current = activeConversation; }, [activeConversation]);
  useEffect(() => { outgoingCallRef.current = outgoingCall; }, [outgoingCall]);
  useEffect(() => { activeCallRef.current = activeCall; }, [activeCall]);
  useEffect(() => { currentTabRef.current = currentTab; }, [currentTab]);
  useEffect(() => { currentChannelRef.current = currentChannel; }, [currentChannel]);
  useEffect(() => { currentBrandRef.current = currentBrand; }, [currentBrand]);
  useEffect(() => { channelsRef.current = channels; }, [channels]);
  useEffect(() => { chatsRef.current = chats; }, [chats]);
  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { manualPresenceRef.current = manualPresence; }, [manualPresence]);
  useEffect(() => { syncLocalUserStatusRef.current = syncLocalUserStatus; }, [syncLocalUserStatus]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    };
  }, []);

  // Load theme preference
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY_THEME);
        if (saved !== null) {
          setIsDark(saved === 'dark');
        }
      } catch (e) {
        // ignore
      }
    };
    loadTheme();
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem(STORAGE_KEY_THEME, next ? 'dark' : 'light');
  };

  // Load global data
  const loadData = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    try {
      const [brandsRes, channelsRes, chatsRes, usersRes, activitiesRes] = await Promise.all([
        api.getBrands().catch(() => ({})),
        api.getChannels().catch(() => ({})),
        api.getChats().catch(() => ({})),
        api.getUsers().catch(() => ({})),
        api.getActivities().catch(() => ({})),
      ]);

      if (brandsRes.brands) setBrands(brandsRes.brands);
      if (channelsRes.channels) {
        setChannels(channelsRes.channels);
        const nextUnreadMap = {};
        channelsRes.channels.forEach((ch) => {
          const key = getChannelKey(ch);
          const count = Number(ch.unreadCounts?.[activeUser._id] || 0);
          if (key) nextUnreadMap[key] = Number.isFinite(count) ? count : 0;
        });
        setUnreadChannelCounts(nextUnreadMap);

        if (!currentChannelRef.current && channelsRes.channels.length > 0) {
          const matching = channelsRes.channels.find(
            (ch) => !ch.brandId || ch.brandId === currentBrandRef.current
          );
          setCurrentChannel(matching || channelsRes.channels[0]);
        }
      }
      if (chatsRes.chats) {
        setChats(chatsRes.chats);
      }
      if (usersRes.users) {
        setUsers(usersRes.users.filter((u) => String(u._id) !== String(activeUser._id)));
      }
      if (activitiesRes.activities) {
        setActivities(activitiesRes.activities);
        const unread = Number.isFinite(activitiesRes.unreadCount)
          ? activitiesRes.unreadCount
          : activitiesRes.activities.filter((a) => !a.isRead).length;
        setUnreadActivitiesCount(unread);
      }
    } catch (err) {
      console.warn('[App] Load data error:', err.message);
    }
  }, [user?._id]);

  useEffect(() => {
    if (user?._id) {
      loadData();
    }
  }, [user?._id, loadData]);

  // Load messages when currentChannel changes & clear unread count on server
  useEffect(() => {
    if (!currentChannel) return;
    const chKey = getChannelKey(currentChannel);
    if (!chKey) return;
    socketService.joinChannel(chKey);

    const fetchChannelMessages = async () => {
      try {
        const res = await api.getChannelMessages(chKey);
        if (res.messages) {
          setChannelMessages(filterHiddenChannelMessages(res.messages, hiddenMessageIdsRef.current));
        }
      } catch (err) {
        console.warn('[App] Channel messages error:', err.message);
      }
    };

    fetchChannelMessages();
  }, [currentChannel]);

  // Clear unread badge when viewing a channel in Teams tab
  useEffect(() => {
    const chKey = getChannelKey(currentChannel);
    if (currentTab === 'teams' && !activeConversation && chKey) {
      setUnreadChannelCounts((prev) => {
        if (!prev[chKey]) return prev;
        return { ...prev, [chKey]: 0 };
      });
      api.markChannelRead(chKey).catch(() => {});
    }
  }, [currentTab, activeConversation, currentChannel]);

  const dismissNotification = useCallback(() => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
      notificationTimerRef.current = null;
    }
    setInAppNotification(null);
  }, []);

  const showInAppNotification = useCallback((payload) => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setInAppNotification({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...payload,
    });
    notificationTimerRef.current = setTimeout(() => {
      setInAppNotification(null);
      notificationTimerRef.current = null;
    }, 4500);
  }, []);

  const openChatById = useCallback(async (chatId) => {
    if (!chatId) return;
    const targetId = String(chatId);
    const existing = chatsRef.current.find((c) => String(c._id) === targetId);
    if (existing) {
      setActiveConversation(existing);
      setCurrentTab('chat');
      return;
    }
    try {
      const res = await api.getChat(targetId);
      if (res.chat) {
        setChats((prev) =>
          prev.some((c) => String(c._id) === String(res.chat._id)) ? prev : [res.chat, ...prev]
        );
        setActiveConversation(res.chat);
        setCurrentTab('chat');
        return;
      }
    } catch (err) {
      // Fallback: reload all chats and locate target
      try {
        const listRes = await api.getChats();
        if (listRes.chats) {
          setChats(listRes.chats);
          const found = listRes.chats.find((c) => String(c._id) === targetId);
          if (found) {
            setActiveConversation(found);
            setCurrentTab('chat');
          }
        }
      } catch (e) {
        console.warn('[App] Open chat error:', err.message);
      }
    }
  }, [setCurrentTab]);

  const openChannelById = useCallback((channelId, brandId = null) => {
    if (!channelId) return;
    const target = String(channelId);
    const found = channelsRef.current.find(
      (c) => String(c.id) === target || String(c._id) === target
    );
    setActiveConversation(null);
    if (brandId || found?.brandId) {
      setCurrentBrand(brandId || found.brandId);
    }
    if (found) {
      setCurrentChannel(found);
    }
    setCurrentTab('teams');
  }, [setCurrentTab]);

  // Handle notification data routing
  const routeNotificationData = useCallback((data) => {
    if (!data) return;
    const linkApp = data.link?.app || data.type;
    const targetId = data.link?.targetId;

    if (data.chatId || (linkApp === 'chat' && targetId)) {
      openChatById(data.chatId || targetId);
    } else if (data.channelId || (linkApp === 'teams' && targetId)) {
      const chId = data.channelId || targetId;
      const brandGuess =
        data.brandId || (typeof chId === 'string' && chId.includes('-') ? chId.split('-')[0] : null);
      openChannelById(chId, brandGuess);
    } else if (linkApp === 'teams') {
      setActiveConversation(null);
      setCurrentTab('teams');
    } else if (linkApp === 'activity') {
      setActiveConversation(null);
      setCurrentTab('activity');
    }
  }, [openChatById, openChannelById, setCurrentTab]);

  // Initialize local notifications, foreground tap listener, AND cold-start tap response
  useEffect(() => {
    if (!user?._id) return;
    notificationService.init();

    if (!initialNotifHandledRef.current) {
      initialNotifHandledRef.current = true;
      notificationService.getInitialNotificationData().then((data) => {
        if (data) {
          setTimeout(() => routeNotificationData(data), 350);
        }
      });
    }

    const sub = notificationService.addTapListener((data) => {
      routeNotificationData(data);
    });
    return () => sub.remove();
  }, [user?._id, routeNotificationData]);

  // Refresh data and reconnect socket when returning to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      if (prevState !== 'active' && nextState === 'active' && userRef.current) {
        socketService.connect(userRef.current._id);
        loadData();
      }
    });
    return () => sub.remove();
  }, [loadData]);

  // Keep all user chats & channels joined on the socket
  useEffect(() => {
    if (!user?._id || chats.length === 0) return;
    chats.forEach((c) => {
      if (c?._id) {
        socketService.joinChat(c._id);
      }
    });
  }, [user?._id, chats]);

  useEffect(() => {
    if (!user?._id || channels.length === 0) return;
    channels.forEach((ch) => {
      const chKey = getChannelKey(ch);
      if (chKey) {
        socketService.joinChannel(chKey);
      }
    });
  }, [user?._id, channels]);

  // Compute total unread counts & sync app badge
  const unreadChatsCount = chats.reduce((sum, chat) => {
    const count = Number(chat.unreadCounts?.[user?._id] || 0);
    return sum + (Number.isFinite(count) ? count : 0);
  }, 0);

  const unreadTeamsCount = Object.values(unreadChannelCounts).reduce(
    (sum, count) => sum + (Number(count) || 0),
    0
  );

  useEffect(() => {
    if (!user?._id) return;
    notificationService.setBadgeCount(
      unreadChatsCount + unreadTeamsCount + unreadActivitiesCount
    );
  }, [user?._id, unreadChatsCount, unreadTeamsCount, unreadActivitiesCount]);

  // Load messages when activeConversation changes and clear its unread count on server
  useEffect(() => {
    if (!activeConversation) return;
    const chatId = activeConversation._id;
    socketService.joinChat(chatId);

    if (userRef.current?._id) {
      const uid = userRef.current._id;
      setChats((prev) =>
        prev.map((c) =>
          String(c._id) === String(chatId)
            ? {
                ...c,
                unreadCounts: {
                  ...(c.unreadCounts || {}),
                  [uid]: 0,
                },
              }
            : c
        )
      );
      api.markChatRead(chatId).catch(() => {});
    }

    const fetchChatMessages = async () => {
      try {
        const res = await api.getChatMessages(chatId);
        if (res.messages) {
          const hidden = hiddenMessageIdsRef.current;
          setChatMessages(
            hidden.size > 0
              ? res.messages.filter((m) => !hidden.has(String(m?._id || m?.id || '')))
              : res.messages
          );
        }
      } catch (err) {
        console.warn('[App] Chat messages error:', err.message);
      }
    };

    fetchChatMessages();
  }, [activeConversation?._id]);

  // Socket event subscriptions (stable dependencies using refs!)
  useEffect(() => {
    if (!user?._id) return;
    const myUserId = String(user._id);

    const resetCallMedia = () => {
      webrtcService.cleanup();
      setLocalStream(null);
      setRemoteStream(null);
      setCallConnectionState('connecting');
    };

    // Real-time Presence listener (fixes #3 & #4)
    const handleUserPresence = ({ userId, status, statusMessage }) => {
      if (!userId) return;
      const uid = String(userId);
      if (uid === myUserId) {
        const locked = manualPresenceRef.current;
        if (locked?.status && status && status !== locked.status) {
          // Never let server auto-online overwrite user's manual presence choice
          socketService.changeStatus(myUserId, locked.status, locked.statusMessage);
          syncLocalUserStatusRef.current?.(locked.status, locked.statusMessage);
          return;
        }
        syncLocalUserStatusRef.current?.(status, statusMessage);
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          String(u._id) === uid
            ? {
                ...u,
                status: status || u.status,
                statusMessage: statusMessage !== undefined ? statusMessage : u.statusMessage,
              }
            : u
        )
      );
      setChats((prev) =>
        prev.map((c) => ({
          ...c,
          participants: Array.isArray(c.participants)
            ? c.participants.map((p) =>
                String(p._id) === uid
                  ? {
                      ...p,
                      status: status || p.status,
                      statusMessage: statusMessage !== undefined ? statusMessage : p.statusMessage,
                    }
                  : p
              )
            : c.participants,
        }))
      );
      setActiveConversation((prev) => {
        if (!prev || !Array.isArray(prev.participants)) return prev;
        if (!prev.participants.some((p) => String(p._id) === uid)) return prev;
        return {
          ...prev,
          participants: prev.participants.map((p) =>
            String(p._id) === uid
              ? {
                  ...p,
                  status: status || p.status,
                  statusMessage: statusMessage !== undefined ? statusMessage : p.statusMessage,
                }
              : p
          ),
        };
      });
    };

    // Direct Calling handlers
    const handleIncomingCall = (callData) => {
      if (activeCallRef.current || outgoingCallRef.current) {
        socketService.sendCallBusy({
          callId: callData.callId,
          to: callData.caller?._id,
          targetUserId: callData.caller?._id,
        });
        return;
      }
      setIncomingCall(callData);
      callAudioService.playIncomingRingtone();

      if (appStateRef.current !== 'active') {
        const callerName = callData.caller?.name || 'Someone';
        const callLabel = callData.callType === 'video' ? 'video call' : 'audio call';
        notificationService.showChatNotification({
          title: `Incoming ${callLabel}`,
          body: `${callerName} is calling you`,
          data: { type: 'call', callId: callData.callId },
        });
      }
    };

    const handleCallAccepted = (callData) => {
      callAudioService.stopAll();
      const pendingOutgoing = outgoingCallRef.current;
      const resolvedType =
        callData?.acceptType ||
        callData?.callType ||
        pendingOutgoing?.callType ||
        'audio';
      const resolvedCallId = callData?.callId || pendingOutgoing?.callId;
      const peerId =
        pendingOutgoing?.recipientId ||
        pendingOutgoing?.targetUserId ||
        pendingOutgoing?.recipient?._id;

      setOutgoingCall(null);
      setActiveCall({
        ...(pendingOutgoing || {}),
        ...callData,
        callId: resolvedCallId,
        callType: resolvedType,
        startTime: Date.now(),
      });
      setCallConnectionState(isWebRTCAvailable() ? 'connecting' : 'no-webrtc');

      if (resolvedCallId && peerId) {
        webrtcService.startCall({
          callId: resolvedCallId,
          peerUserId: peerId,
          isVideo: resolvedType === 'video',
          isCaller: true,
          onSignal: (sigPayload) => socketService.sendCallSignal(sigPayload),
          onLocalStream: (info) => setLocalStream(info),
          onRemoteStream: (info) => setRemoteStream(info),
          onConnectionState: (state) => setCallConnectionState(state),
        });
      }

      setCallDuration(0);
      if (callTimerRef.current) clearInterval(callTimerRef.current);
      callTimerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    };

    const handleCallRejected = () => {
      callAudioService.stopAll();
      resetCallMedia();
      setOutgoingCall(null);
      setIncomingCall(null);
    };

    const handleCallEnded = () => {
      callAudioService.stopAll();
      resetCallMedia();
      setOutgoingCall(null);
      setIncomingCall(null);
      setActiveCall(null);
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
    };

    const handleCallBusy = () => {
      callAudioService.stopAll();
      resetCallMedia();
      setOutgoingCall(null);
      Alert.alert('User Busy', 'The person is currently in another call.');
    };

    const handleCallSignal = (signalData) => {
      webrtcService.handleSignal(signalData || {});
    };

    // Chat message events
    const handleNewChatMessage = (payload) => {
      const rawMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChatId = String(
        payload?.chatId || rawMsg?.chatId || rawMsg?.chat?._id || rawMsg?.chat || ''
      );
      if (!targetChatId || !rawMsg) return;

      const msg = {
        ...rawMsg,
        chatId: targetChatId,
        text: rawMsg.text ?? rawMsg.content ?? rawMsg.body ?? payload?.text ?? '',
        createdAt: rawMsg.createdAt || rawMsg.timestamp || payload?.createdAt || new Date().toISOString(),
      };

      const senderId = String(msg.sender?._id || msg.sender || '');
      const isOwnMessage = Boolean(senderId && senderId === myUserId);
      const currentOpenChat = activeConversationRef.current;
      const isViewingThisChat = Boolean(
        currentOpenChat && String(currentOpenChat._id) === targetChatId && appStateRef.current === 'active'
      );

      if (currentOpenChat && String(currentOpenChat._id) === targetChatId) {
        const incomingId = msg?._id || msg?.id;
        setChatMessages((prev) =>
          incomingId && prev.some((m) => String(m?._id || m?.id) === String(incomingId))
            ? prev
            : [...prev, msg]
        );
        if (!isOwnMessage && appStateRef.current === 'active') {
          api.markChatRead(targetChatId).catch(() => {});
        }
      }

      const existingChat = chatsRef.current.find((c) => String(c._id) === targetChatId);
      if (existingChat) {
        setChats((prev) => {
          const updated = prev.map((c) => {
            if (String(c._id) !== targetChatId) return c;
            const prevUnread = Number(c.unreadCounts?.[myUserId] || 0);
            const nextUnread = isOwnMessage || isViewingThisChat ? 0 : prevUnread + 1;
            return {
              ...c,
              lastMessage: {
                text: msg.text,
                sender: msg.sender,
                timestamp: msg.createdAt,
              },
              updatedAt: msg.createdAt,
              unreadCounts: {
                ...(c.unreadCounts || {}),
                [myUserId]: nextUnread,
              },
            };
          });
          const target = updated.find((c) => String(c._id) === targetChatId);
          return target ? [target, ...updated.filter((c) => String(c._id) !== targetChatId)] : updated;
        });
      } else {
        api.getChats().then((res) => {
          if (res.chats) setChats(res.chats);
        }).catch(() => {});
      }

      if (!isOwnMessage && !isViewingThisChat) {
        const otherParticipant =
          existingChat?.type === 'direct'
            ? existingChat.participants?.find((p) => String(p._id) !== myUserId)
            : null;
        const senderName =
          msg.sender?.name || otherParticipant?.name || existingChat?.name || 'New Message';
        const bodyText =
          msg.text || (msg.attachments?.length ? '📎 Sent an attachment' : 'Sent a message');

        if (appStateRef.current === 'active') {
          showInAppNotification({
            type: 'chat',
            title: senderName,
            body: bodyText,
            chatId: targetChatId,
          });
        }

        notificationService.showChatNotification({
          title: senderName,
          body: bodyText,
          data: { type: 'chat', chatId: targetChatId },
        });
      }
    };

    const handleChatUpdated = ({ chatId, lastMessage, unreadCounts, message }) => {
      if (!chatId) return;
      const targetChatId = String(chatId);
      const currentOpenChat = activeConversationRef.current;
      const isViewingThisChat = Boolean(
        currentOpenChat && String(currentOpenChat._id) === targetChatId && appStateRef.current === 'active'
      );
      const senderId = String(
        message?.sender?._id || lastMessage?.sender?._id || lastMessage?.sender || ''
      );
      const isOwn = Boolean(senderId && senderId === myUserId);

      setChats((prev) => {
        const exists = prev.some((c) => String(c._id) === targetChatId);
        if (!exists) {
          api.getChats().then((res) => {
            if (res.chats) setChats(res.chats);
          }).catch(() => {});
          return prev;
        }
        const updated = prev.map((c) => {
          if (String(c._id) !== targetChatId) return c;
          const nextUnreadCounts = isViewingThisChat
            ? { ...(c.unreadCounts || {}), [myUserId]: 0 }
            : unreadCounts
            ? { ...unreadCounts }
            : c.unreadCounts;
          return {
            ...c,
            lastMessage: lastMessage || c.lastMessage,
            unreadCounts: nextUnreadCounts,
          };
        });
        const target = updated.find((c) => String(c._id) === targetChatId);
        return target ? [target, ...updated.filter((c) => String(c._id) !== targetChatId)] : updated;
      });

      if (isViewingThisChat && !isOwn) {
        api.markChatRead(targetChatId).catch(() => {});
      }
    };

    const handleChatRead = ({ chatId, unreadCounts }) => {
      if (!chatId) return;
      setChats((prev) =>
        prev.map((c) =>
          String(c._id) === String(chatId)
            ? {
                ...c,
                unreadCounts: unreadCounts
                  ? { ...unreadCounts }
                  : { ...(c.unreadCounts || {}), [myUserId]: 0 },
              }
            : c
        )
      );
    };

    const handleChatMessageUpdated = (payload) => {
      const updatedMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChatId = String(
        payload?.chatId || updatedMsg?.chatId || updatedMsg?.chat?._id || updatedMsg?.chat || ''
      );
      const updatedId = String(updatedMsg?._id || updatedMsg?.id || '');
      if (
        activeConversationRef.current &&
        String(activeConversationRef.current._id) === targetChatId &&
        updatedId
      ) {
        setChatMessages((prev) =>
          prev.map((m) => (String(m?._id || m?.id) === updatedId ? updatedMsg : m))
        );
      }
    };

    const handleChatMessageDeleted = ({ chatId, messageId, lastMessage }) => {
      if (!messageId) return;
      const targetId = String(messageId);
      if (
        activeConversationRef.current &&
        (!chatId || String(activeConversationRef.current._id) === String(chatId))
      ) {
        setChatMessages((prev) =>
          prev.filter((m) => String(m?._id || m?.id) !== targetId)
        );
      }
      if (chatId && lastMessage !== undefined) {
        const targetChatId = String(chatId);
        setChats((prev) =>
          prev.map((c) =>
            String(c._id) === targetChatId ? { ...c, lastMessage } : c
          )
        );
      }
    };

    // Channel message events
    const handleNewChannelMessage = (payload) => {
      const rawMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChannelId = String(
        payload?.channelId ||
          rawMsg?.channelId?.id ||
          rawMsg?.channelId?._id ||
          rawMsg?.channelId ||
          rawMsg?.channel?.id ||
          rawMsg?.channel?._id ||
          ''
      );
      if (!targetChannelId || !rawMsg) return;

      const msg = {
        ...rawMsg,
        channelId: targetChannelId,
        text: rawMsg.text ?? rawMsg.content ?? rawMsg.body ?? payload?.text ?? '',
        subject: rawMsg.subject ?? rawMsg.title ?? payload?.subject ?? '',
        createdAt: rawMsg.createdAt || rawMsg.timestamp || payload?.createdAt || new Date().toISOString(),
      };

      const senderId = String(msg.sender?._id || msg.sender || msg.user?._id || msg.author?._id || '');
      const isOwnMessage = Boolean(senderId && senderId === myUserId);
      const activeChKey = String(getChannelKey(currentChannelRef.current) || '');
      const isViewingThisChannel = Boolean(
        currentTabRef.current === 'teams' &&
          !activeConversationRef.current &&
          activeChKey === targetChannelId &&
          appStateRef.current === 'active'
      );

      if (activeChKey === targetChannelId) {
        const parentId = msg.parentMessageId?._id || msg.parentMessageId;
        if (parentId) {
          setChannelMessages((prev) => appendChannelReply(prev, parentId, msg));
        } else {
          const incomingId = msg?._id || msg?.id;
          setChannelMessages((prev) =>
            incomingId && prev.some((m) => String(m?._id || m?.id) === String(incomingId))
              ? prev
              : [...prev, { ...msg, replies: msg.replies || [] }]
          );
        }
        if (!isOwnMessage && isViewingThisChannel) {
          api.markChannelRead(targetChannelId).catch(() => {});
        }
      }

      if (!isOwnMessage && !isViewingThisChannel) {
        const targetChannel = channelsRef.current.find(
          (ch) => String(ch.id) === targetChannelId || String(ch._id) === targetChannelId
        );
        const channelLabel = targetChannel?.name ? `#${targetChannel.name}` : 'Teams Channel';
        const senderName =
          msg.sender?.name || msg.user?.name || msg.author?.name || 'Team Member';
        const titleText = `${channelLabel} • ${senderName}`;
        const bodyText = msg.subject
          ? `${msg.subject}: ${msg.text || ''}`.trim()
          : msg.text || 'Posted a new announcement';

        if (appStateRef.current === 'active') {
          showInAppNotification({
            type: 'teams',
            title: titleText,
            body: bodyText,
            channelId: targetChannelId,
            brandId: targetChannel?.brandId || null,
          });
        }

        notificationService.showChatNotification({
          title: titleText,
          body: bodyText,
          data: {
            type: 'teams',
            channelId: targetChannelId,
            brandId: targetChannel?.brandId || null,
          },
        });
      }
    };

    const handleChannelUpdated = ({ channelId, unreadCounts }) => {
      if (!channelId) return;
      const chKey = String(channelId);
      const activeChKey = String(getChannelKey(currentChannelRef.current) || '');
      const isViewingThisChannel = Boolean(
        currentTabRef.current === 'teams' &&
          !activeConversationRef.current &&
          activeChKey === chKey &&
          appStateRef.current === 'active'
      );

      setUnreadChannelCounts((prev) => ({
        ...prev,
        [chKey]: isViewingThisChannel ? 0 : Number(unreadCounts?.[myUserId] ?? prev[chKey] ?? 0),
      }));
    };

    const handleChannelRead = ({ channelId, unreadCounts }) => {
      if (!channelId) return;
      const chKey = String(channelId);
      setUnreadChannelCounts((prev) => ({
        ...prev,
        [chKey]: Number(unreadCounts?.[myUserId] ?? 0),
      }));
    };

    const handleChannelMessageUpdated = (updatedMsg) => {
      if (!updatedMsg) return;
      setChannelMessages((prev) => updateChannelMessageById(prev, updatedMsg));
    };

    const handleChannelMessageDeleted = ({ messageId, parentMessageId }) => {
      if (!messageId) return;
      setChannelMessages((prev) => removeChannelMessageById(prev, messageId, parentMessageId));
    };

    // Activity notifications (backend uses actor, title, body, link)
    const handleNewActivity = (activity) => {
      if (!activity) return;
      const incomingId = activity?._id || activity?.id;
      setActivities((prev) =>
        incomingId && prev.some((a) => String(a?._id || a?.id) === String(incomingId))
          ? prev
          : [activity, ...prev]
      );
      setUnreadActivitiesCount((prev) => prev + 1);

      const senderId = String(activity?.actor?._id || activity?.sender?._id || '');
      const isOwn = Boolean(senderId && senderId === myUserId);
      if (!isOwn) {
        const titleText =
          activity?.title || activity?.actor?.name || activity?.sender?.name || 'Activity';
        const bodyText =
          activity?.body || activity?.text || 'New notification';
        const linkApp = activity?.link?.app;
        const targetId = activity?.link?.targetId;

        const notifPayload = {
          type: linkApp || (activity?.chatId ? 'chat' : 'activity'),
          title: titleText,
          body: bodyText,
          chatId: activity?.chatId || (linkApp === 'chat' ? targetId : null),
          channelId: activity?.channelId || (linkApp === 'teams' ? targetId : null),
          link: activity?.link || null,
        };

        if (appStateRef.current === 'active') {
          showInAppNotification(notifPayload);
        }

        notificationService.showChatNotification({
          title: titleText,
          body: bodyText,
          data: notifPayload,
        });
      }
    };

    socketService.on('user:presence', handleUserPresence);
    socketService.on('call:incoming', handleIncomingCall);
    socketService.on('call:accepted', handleCallAccepted);
    socketService.on('call:rejected', handleCallRejected);
    socketService.on('call:ended', handleCallEnded);
    socketService.on('call:busy', handleCallBusy);
    socketService.on('call:signal', handleCallSignal);
    socketService.on('chat:message:new', handleNewChatMessage);
    socketService.on('chat:updated', handleChatUpdated);
    socketService.on('chat:read', handleChatRead);
    socketService.on('chat:message:updated', handleChatMessageUpdated);
    socketService.on('chat:message:deleted', handleChatMessageDeleted);
    socketService.on('message:new', handleNewChannelMessage);
    socketService.on('message:updated', handleChannelMessageUpdated);
    socketService.on('message:deleted', handleChannelMessageDeleted);
    socketService.on('channel:updated', handleChannelUpdated);
    socketService.on('channel:read', handleChannelRead);
    socketService.on('activity:new', handleNewActivity);

    return () => {
      socketService.off('user:presence', handleUserPresence);
      socketService.off('call:incoming', handleIncomingCall);
      socketService.off('call:accepted', handleCallAccepted);
      socketService.off('call:rejected', handleCallRejected);
      socketService.off('call:ended', handleCallEnded);
      socketService.off('call:busy', handleCallBusy);
      socketService.off('call:signal', handleCallSignal);
      socketService.off('chat:message:new', handleNewChatMessage);
      socketService.off('chat:updated', handleChatUpdated);
      socketService.off('chat:read', handleChatRead);
      socketService.off('chat:message:updated', handleChatMessageUpdated);
      socketService.off('chat:message:deleted', handleChatMessageDeleted);
      socketService.off('message:new', handleNewChannelMessage);
      socketService.off('message:updated', handleChannelMessageUpdated);
      socketService.off('message:deleted', handleChannelMessageDeleted);
      socketService.off('channel:updated', handleChannelUpdated);
      socketService.off('channel:read', handleChannelRead);
      socketService.off('activity:new', handleNewActivity);
    };
  }, [user?._id, showInAppNotification]);

  // Calling Actions
  const startDirectCall = async (targetUser, callType = 'audio') => {
    if (!targetUser || !user) return;
    socketService.connect(user._id);
    const callId = `call_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const callData = {
      callId,
      caller: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        title: user.title,
        department: user.department,
      },
      recipientId: targetUser._id,
      targetUserId: targetUser._id,
      recipient: targetUser,
      callType,
    };

    setOutgoingCall(callData);
    callAudioService.playOutgoingDialtone();
    socketService.initiateCall(callData);
  };

  const acceptIncomingCall = () => {
    if (!incomingCall) return;
    callAudioService.stopAll();
    const resolvedType = incomingCall.callType || 'audio';
    const callData = {
      ...incomingCall,
      callType: resolvedType,
      startTime: Date.now(),
    };
    setCallConnectionState(isWebRTCAvailable() ? 'connecting' : 'no-webrtc');
    if (incomingCall.callId && incomingCall.caller?._id) {
      webrtcService.startCall({
        callId: incomingCall.callId,
        peerUserId: incomingCall.caller._id,
        isVideo: resolvedType === 'video',
        isCaller: false,
        onSignal: (sigPayload) => socketService.sendCallSignal(sigPayload),
        onLocalStream: (info) => setLocalStream(info),
        onRemoteStream: (info) => setRemoteStream(info),
        onConnectionState: (state) => setCallConnectionState(state),
      });
    }
    socketService.acceptCall({
      callId: incomingCall.callId,
      to: incomingCall.caller?._id,
      targetUserId: incomingCall.caller?._id,
      acceptType: resolvedType,
    });
    setIncomingCall(null);
    setActiveCall(callData);
    setCallDuration(0);
    if (callTimerRef.current) clearInterval(callTimerRef.current);
    callTimerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
  };

  const rejectIncomingCall = () => {
    if (!incomingCall) return;
    callAudioService.stopAll();
    webrtcService.cleanup();
    setLocalStream(null);
    setRemoteStream(null);
    setCallConnectionState('connecting');
    socketService.rejectCall({
      callId: incomingCall.callId,
      to: incomingCall.caller?._id,
      targetUserId: incomingCall.caller?._id,
    });
    setIncomingCall(null);
  };

  const endActiveCall = () => {
    callAudioService.stopAll();
    webrtcService.cleanup();
    setLocalStream(null);
    setRemoteStream(null);
    setCallConnectionState('connecting');
    const targetId =
      activeCall?.caller?._id === user?._id
        ? activeCall?.recipient?._id || activeCall?.recipientId || activeCall?.targetUserId
        : activeCall?.caller?._id;

    if (activeCall && targetId) {
      socketService.endCall({
        callId: activeCall.callId,
        to: targetId,
        targetUserId: targetId,
      });
    } else if (outgoingCall) {
      const outgoingTargetId =
        outgoingCall.recipientId || outgoingCall.targetUserId || outgoingCall.recipient?._id;
      socketService.endCall({
        callId: outgoingCall.callId,
        to: outgoingTargetId,
        targetUserId: outgoingTargetId,
      });
    }

    setOutgoingCall(null);
    setIncomingCall(null);
    setActiveCall(null);
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
  };

  const toggleCallMute = (muted) => webrtcService.setMuted(muted);
  const toggleCallVideo = (enabled) => webrtcService.setVideoEnabled(enabled);
  const toggleCallSpeaker = (speakerOn) => webrtcService.setCallAudioRouting({ speakerOn });
  const switchCallCamera = () => webrtcService.switchCamera();

  // Activity actions
  const markActivityRead = async (activityId) => {
    try {
      await api.markActivityRead(activityId);
      setActivities((prev) =>
        prev.map((a) => (a._id === activityId ? { ...a, isRead: true } : a))
      );
      setUnreadActivitiesCount((prev) => Math.max(0, prev - 1));
    } catch (e) {
      console.warn('[App] Mark read error:', e.message);
    }
  };

  const markAllActivitiesRead = async () => {
    try {
      await api.markAllActivitiesRead();
      setActivities((prev) => prev.map((a) => ({ ...a, isRead: true })));
      setUnreadActivitiesCount(0);
    } catch (e) {
      console.warn('[App] Mark all read error:', e.message);
    }
  };

  // Message actions (send, react, edit, delete)
  const sendChatMessage = async (text, attachments = []) => {
    if (!activeConversation || !text.trim()) return;
    const chatId = activeConversation._id;
    try {
      const res = await api.sendChatMessage(chatId, text, attachments);
      if (res.message) {
        const sentId = res.message?._id || res.message?.id;
        setChatMessages((prev) =>
          sentId && prev.some((m) => String(m?._id || m?.id) === String(sentId))
            ? prev
            : [...prev, res.message]
        );
        setChats((prev) => {
          const updated = prev.map((c) =>
            String(c._id) === String(chatId)
              ? {
                  ...c,
                  lastMessage: {
                    text: res.message.text,
                    sender: res.message.sender,
                    timestamp: res.message.createdAt || new Date().toISOString(),
                  },
                  updatedAt: res.message.createdAt || new Date().toISOString(),
                  unreadCounts: {
                    ...(c.unreadCounts || {}),
                    ...(user?._id ? { [user._id]: 0 } : {}),
                  },
                }
              : c
          );
          const target = updated.find((c) => String(c._id) === String(chatId));
          return target ? [target, ...updated.filter((c) => String(c._id) !== String(chatId))] : updated;
        });
      }
    } catch (err) {
      console.warn('[App] Send chat message error:', err.message);
      Alert.alert('Message Error', err.message || 'Could not send message.');
    }
  };

const stripOtherReactionsForUser = (msg, keepEmoji, userId) => {
  if (!msg || !userId || !Array.isArray(msg.reactions)) return msg;
  const uid = String(userId);
  const nextReactions = msg.reactions
    .map((r) => {
      if (r.emoji === keepEmoji) return r;
      return {
        ...r,
        users: (Array.isArray(r.users) ? r.users : []).filter(
          (u) => String(u?._id || u) !== uid
        ),
      };
    })
    .filter((r) => Array.isArray(r.users) && r.users.length > 0);
  return { ...msg, reactions: nextReactions };
};

const getOtherEmojisForUser = (msg, keepEmoji, userId) => {
  if (!msg || !userId || !Array.isArray(msg.reactions)) return [];
  const uid = String(userId);
  return msg.reactions
    .filter(
      (r) =>
        r.emoji !== keepEmoji &&
        Array.isArray(r.users) &&
        r.users.some((u) => String(u?._id || u) === uid)
    )
    .map((r) => r.emoji);
};

  const toggleChatReaction = async (messageId, emoji) => {
    if (!messageId || !emoji) return;
    const activeUser = userRef.current;
    const uid = activeUser?._id;
    const uname = activeUser?.name || 'You';
    const targetId = String(messageId);

    // 1. Optimistic instant UI update (0ms lag, strictly 1 latest emoji per user)
    const prevChatMessages = chatMessages;
    const prevChannelMessages = channelMessages;

    if (uid) {
      setChatMessages((prev) =>
        prev.map((m) =>
          String(m?._id || m?.id) === targetId
            ? toggleReactionOptimistic(m, emoji, uid, uname)
            : m
        )
      );
      setChannelMessages((prev) =>
        prev.map((m) => {
          if (String(m?._id || m?.id) === targetId) {
            return toggleReactionOptimistic(m, emoji, uid, uname);
          }
          if (Array.isArray(m.replies) && m.replies.some((r) => String(r?._id || r?.id) === targetId)) {
            return {
              ...m,
              replies: m.replies.map((r) =>
                String(r?._id || r?.id) === targetId
                  ? toggleReactionOptimistic(r, emoji, uid, uname)
                  : r
              ),
            };
          }
          return m;
        })
      );
    }

    // 2. Sync with backend; if old server still kept previous emoji(s) for this user, toggle them off so DB + receiver also show ONLY the final emoji
    try {
      let res = await api.toggleReaction(messageId, emoji);
      let serverMsg = res.message;

      if (serverMsg && uid) {
        const staleEmojis = getOtherEmojisForUser(serverMsg, emoji, uid);
        if (staleEmojis.length > 0) {
          // Immediately hide stale emojis locally so there is zero flash
          const cleanPreview = stripOtherReactionsForUser(serverMsg, emoji, uid);
          setChatMessages((prev) =>
            prev.map((m) => (String(m?._id || m?.id) === targetId ? cleanPreview : m))
          );
          setChannelMessages((prev) => updateChannelMessageById(prev, cleanPreview));

          for (const oldEmoji of staleEmojis) {
            try {
              const cleanupRes = await api.toggleReaction(messageId, oldEmoji);
              if (cleanupRes?.message) {
                serverMsg = cleanupRes.message;
              }
            } catch (cleanupErr) {
              console.warn('[App] Old reaction cleanup error:', cleanupErr.message);
            }
          }
        }
        serverMsg = stripOtherReactionsForUser(serverMsg, emoji, uid);
      }

      if (serverMsg) {
        setChatMessages((prev) =>
          prev.map((m) => (String(m?._id || m?.id) === targetId ? serverMsg : m))
        );
        setChannelMessages((prev) => updateChannelMessageById(prev, serverMsg));
      }
    } catch (err) {
      setChatMessages(prevChatMessages);
      setChannelMessages(prevChannelMessages);
      console.warn('[App] Reaction error:', err.message);
      Alert.alert('Reaction Error', err.message || 'Could not update reaction.');
    }
  };

  const editMessage = async (messageId, text, subject) => {
    if (!messageId || !text.trim()) return false;
    try {
      const res = await api.editMessage(messageId, text.trim(), subject);
      if (res.message) {
        setChatMessages((prev) =>
          prev.map((m) => (String(m._id) === String(messageId) ? res.message : m))
        );
        setChannelMessages((prev) => updateChannelMessageById(prev, res.message));
        return true;
      }
      return false;
    } catch (err) {
      console.warn('[App] Edit message error:', err.message);
      Alert.alert('Edit Failed', err.message || 'Could not edit message.');
      return false;
    }
  };

  const deleteMessageForMe = async (messageId, parentMessageId = null) => {
    if (!messageId) return false;
    const idStr = String(messageId);
    hiddenMessageIdsRef.current.add(idStr);
    const uid = userRef.current?._id;
    if (uid) {
      try {
        await AsyncStorage.setItem(
          getHiddenMsgsKey(uid),
          JSON.stringify(Array.from(hiddenMessageIdsRef.current).slice(-500))
        );
      } catch (e) {
        console.warn('[App] Hide message storage error:', e.message);
      }
    }
    setChatMessages((prev) =>
      prev.filter((m) => String(m?._id || m?.id) !== idStr)
    );
    setChannelMessages((prev) => removeChannelMessageById(prev, messageId, parentMessageId));
    return true;
  };

  const deleteMessage = async (messageId, parentMessageId = null) => {
    if (!messageId) return false;
    const prevChatMessages = chatMessages;
    const prevChannelMessages = channelMessages;

    // 1. Optimistic instant removal
    setChatMessages((prev) =>
      prev.filter((m) => String(m?._id || m?.id) !== String(messageId))
    );
    setChannelMessages((prev) => removeChannelMessageById(prev, messageId, parentMessageId));

    // 2. Confirm on backend (deletes for everyone); rollback on error
    try {
      await api.deleteMessage(messageId);
      return true;
    } catch (err) {
      setChatMessages(prevChatMessages);
      setChannelMessages(prevChannelMessages);
      console.warn('[App] Delete message error:', err.message);
      Alert.alert('Delete Failed', err.message || 'Could not delete message.');
      return false;
    }
  };

  const sendChannelPost = async (content, title = '') => {
    const bodyText = content.trim();
    const subjectText = title.trim();
    const chKey = getChannelKey(currentChannel);
    if (!chKey || (!bodyText && !subjectText)) return false;

    const finalText = bodyText || subjectText;
    const finalSubject = bodyText ? subjectText : '';

    try {
      const res = await api.sendMessage({
        channelId: chKey,
        text: finalText,
        subject: finalSubject,
        content: finalText,
        title: finalSubject,
      });
      if (res.message) {
        const sentId = res.message?._id || res.message?.id;
        setChannelMessages((prev) =>
          sentId && prev.some((m) => String(m?._id || m?.id) === String(sentId))
            ? prev
            : [...prev, { ...res.message, replies: res.message.replies || [] }]
        );
        return true;
      }
      return false;
    } catch (err) {
      console.warn('[App] Send channel post error:', err.message);
      Alert.alert('Post Error', err.message || 'Unable to post announcement');
      return false;
    }
  };

  const sendChannelReply = async (parentMessageId, text) => {
    const replyText = text.trim();
    const chKey = getChannelKey(currentChannel);
    if (!chKey || !parentMessageId || !replyText) return false;
    try {
      const res = await api.sendMessage({
        channelId: chKey,
        parentMessageId,
        text: replyText,
        content: replyText,
      });
      if (res.message) {
        setChannelMessages((prev) =>
          appendChannelReply(prev, parentMessageId, res.message)
        );
        return true;
      }
      return false;
    } catch (err) {
      console.warn('[App] Send channel reply error:', err.message);
      Alert.alert('Reply Error', err.message || 'Unable to post reply');
      return false;
    }
  };

  return (
    <AppContext.Provider
      value={{
        isDark,
        theme,
        toggleTheme,
        currentTab,
        setCurrentTab,
        goBackTab,
        activeConversation,
        setActiveConversation,
        currentBrand,
        setCurrentBrand,
        brands,
        channels,
        currentChannel,
        setCurrentChannel,
        channelMessages,
        unreadChannelCounts,
        unreadTeamsCount,
        sendChannelPost,
        sendChannelReply,
        openChannelById,
        chats,
        unreadChatsCount,
        currentChat: activeConversation,
        chatMessages,
        sendChatMessage,
        toggleChatReaction,
        editMessage,
        deleteMessage,
        deleteMessageForMe,
        openChatById,
        inAppNotification,
        dismissNotification,
        users,
        activities,
        unreadActivitiesCount,
        markActivityRead,
        markAllActivitiesRead,
        loadData,

        // Direct Calling
        outgoingCall,
        incomingCall,
        activeCall,
        callDuration,
        localStream,
        remoteStream,
        callConnectionState,
        startDirectCall,
        acceptIncomingCall,
        rejectIncomingCall,
        endActiveCall,
        toggleCallMute,
        toggleCallVideo,
        toggleCallSpeaker,
        switchCallCamera,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
