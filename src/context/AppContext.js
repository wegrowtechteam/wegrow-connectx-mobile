import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { callAudioService } from '../services/callAudio';
import { notificationService } from '../services/notifications';
import { webrtcService, isWebRTCAvailable } from '../services/webrtc';
import { useAuth } from './AuthContext';
import { COLORS, getTheme } from '../theme/colors';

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

const AppContext = createContext(null);
const STORAGE_KEY_THEME = '@connectx_theme';

export const AppProvider = ({ children }) => {
  const { user } = useAuth();

  // Navigation
  const [currentTab, setCurrentTab] = useState('chat'); // 'activity' | 'chat' | 'teams' | 'calls' | 'profile'
  const [activeConversation, setActiveConversation] = useState(null); // chat object when conversation screen is open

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
  const channelsRef = useRef([]);
  const chatsRef = useRef([]);
  const outgoingCallRef = useRef(null);
  const activeCallRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  useEffect(() => {
    outgoingCallRef.current = outgoingCall;
  }, [outgoingCall]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    currentTabRef.current = currentTab;
  }, [currentTab]);

  useEffect(() => {
    currentChannelRef.current = currentChannel;
  }, [currentChannel]);

  useEffect(() => {
    channelsRef.current = channels;
  }, [channels]);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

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
    if (!user) return;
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
        if (!currentChannelRef.current && channelsRes.channels.length > 0) {
          const matching = channelsRes.channels.find(
            (ch) => !ch.brandId || ch.brandId === currentBrand
          );
          setCurrentChannel(matching || channelsRes.channels[0]);
        }
      }
      if (chatsRes.chats) {
        setChats(chatsRes.chats);
      }
      if (usersRes.users) {
        // filter out current user
        setUsers(usersRes.users.filter((u) => u._id !== user._id));
      }
      if (activitiesRes.activities) {
        setActivities(activitiesRes.activities);
        const unread = activitiesRes.activities.filter((a) => !a.isRead).length;
        setUnreadActivitiesCount(unread);
      }
    } catch (err) {
      console.warn('[App] Load data error:', err.message);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load messages when currentChannel changes
  useEffect(() => {
    if (!currentChannel) return;
    socketService.joinChannel(currentChannel._id);

    const fetchChannelMessages = async () => {
      try {
        const res = await api.getChannelMessages(currentChannel._id);
        if (res.messages) {
          setChannelMessages(res.messages);
        }
      } catch (err) {
        console.warn('[App] Channel messages error:', err.message);
      }
    };

    fetchChannelMessages();
  }, [currentChannel]);

  // Clear unread badge when viewing a channel in Teams tab
  useEffect(() => {
    if (currentTab === 'teams' && !activeConversation && currentChannel?._id) {
      setUnreadChannelCounts((prev) => {
        if (!prev[currentChannel._id]) return prev;
        return { ...prev, [currentChannel._id]: 0 };
      });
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

  const openChatById = useCallback(
    async (chatId) => {
      if (!chatId) return;
      const existing = chatsRef.current.find((c) => c._id === chatId);
      if (existing) {
        setActiveConversation(existing);
        setCurrentTab('chat');
        return;
      }
      try {
        const res = await api.getChat(chatId);
        if (res.chat) {
          setChats((prev) =>
            prev.some((c) => c._id === res.chat._id) ? prev : [res.chat, ...prev]
          );
          setActiveConversation(res.chat);
          setCurrentTab('chat');
        }
      } catch (err) {
        console.warn('[App] Open chat error:', err.message);
      }
    },
    []
  );

  const openChannelById = useCallback((channelId, brandId = null) => {
    if (!channelId) return;
    const found = channelsRef.current.find((c) => c._id === channelId);
    setActiveConversation(null);
    if (brandId || found?.brandId) {
      setCurrentBrand(brandId || found.brandId);
    }
    if (found) {
      setCurrentChannel(found);
    }
    setCurrentTab('teams');
  }, []);

  // Initialize local notifications & tap handler
  useEffect(() => {
    if (!user) return;
    notificationService.init();
    const sub = notificationService.addTapListener((data) => {
      if (data?.chatId) {
        openChatById(data.chatId);
      } else if (data?.channelId) {
        openChannelById(data.channelId, data.brandId);
      } else if (data?.type === 'teams') {
        setActiveConversation(null);
        setCurrentTab('teams');
      } else if (data?.type === 'activity') {
        setCurrentTab('activity');
      }
    });
    return () => sub.remove();
  }, [user, openChatById, openChannelById]);

  // Refresh data and reconnect socket when returning to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      if (prevState !== 'active' && nextState === 'active' && user) {
        socketService.connect(user._id);
        loadData();
      }
    });
    return () => sub.remove();
  }, [user, loadData]);

  // Keep all user chats & channels joined on the socket so unread counts & notifications arrive in real time
  useEffect(() => {
    if (!user || chats.length === 0) return;
    chats.forEach((c) => {
      if (c?._id) {
        socketService.joinChat(c._id);
      }
    });
  }, [user, chats]);

  useEffect(() => {
    if (!user || channels.length === 0) return;
    channels.forEach((ch) => {
      if (ch?._id) {
        socketService.joinChannel(ch._id);
      }
    });
  }, [user, channels]);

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
    if (!user) return;
    notificationService.setBadgeCount(
      unreadChatsCount + unreadTeamsCount + unreadActivitiesCount
    );
  }, [user, unreadChatsCount, unreadTeamsCount, unreadActivitiesCount]);

  // Load messages when activeConversation changes and clear its unread count
  useEffect(() => {
    if (!activeConversation) return;
    socketService.joinChat(activeConversation._id);

    if (user?._id) {
      setChats((prev) =>
        prev.map((c) =>
          c._id === activeConversation._id
            ? {
              ...c,
              unreadCounts: {
                ...(c.unreadCounts || {}),
                [user._id]: 0,
              },
            }
            : c
        )
      );
    }

    const fetchChatMessages = async () => {
      try {
        const res = await api.getChatMessages(activeConversation._id);
        if (res.messages) {
          setChatMessages(res.messages);
        }
      } catch (err) {
        console.warn('[App] Chat messages error:', err.message);
      }
    };

    fetchChatMessages();
  }, [activeConversation, user]);

  // Socket event subscriptions
  useEffect(() => {
    if (!user) return;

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
        const callLabel =
          callData.callType === 'video' ? 'video call' : 'audio call';
        notificationService.showChatNotification({
          title: `Incoming ${callLabel}`,
          body: `${callerName} is calling you`,
          data: { type: 'call', callId: callData.callId },
        });
      }
    };

    const resetCallMedia = () => {
      webrtcService.cleanup();
      setLocalStream(null);
      setRemoteStream(null);
      setCallConnectionState('connecting');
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

      // Start duration counter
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
      alert('The person is currently in another call.');
    };

    const handleCallSignal = (signalData) => {
      webrtcService.handleSignal(signalData || {});
    };

    // Chat / Channel message events
    const handleNewChatMessage = (payload) => {
      const rawMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChatId =
        payload?.chatId ||
        rawMsg?.chatId ||
        rawMsg?.chat?._id ||
        rawMsg?.chat;
      if (!targetChatId || !rawMsg) return;

      const msg = {
        ...rawMsg,
        chatId: targetChatId,
        text:
          rawMsg.text ??
          rawMsg.content ??
          rawMsg.body ??
          payload?.text ??
          '',
        createdAt:
          rawMsg.createdAt ||
          rawMsg.timestamp ||
          payload?.createdAt ||
          new Date().toISOString(),
      };

      const senderId = msg.sender?._id || msg.sender;
      const isOwnMessage = Boolean(
        senderId && user?._id && String(senderId) === String(user._id)
      );
      const currentOpenChat = activeConversationRef.current;
      const isViewingThisChat = Boolean(
        currentOpenChat?._id === targetChatId && appStateRef.current === 'active'
      );

      if (currentOpenChat?._id === targetChatId) {
        const incomingId = msg?._id || msg?.id;
        setChatMessages((prev) =>
          incomingId && prev.some((m) => String(m?._id || m?.id) === String(incomingId))
            ? prev
            : [...prev, msg]
        );
      }

      const existingChat = chatsRef.current.find((c) => c._id === targetChatId);
      if (existingChat) {
        setChats((prev) => {
          const updated = prev.map((c) => {
            if (c._id !== targetChatId) return c;
            const prevUnread = Number(c.unreadCounts?.[user._id] || 0);
            const nextUnread =
              isOwnMessage || isViewingThisChat ? 0 : prevUnread + 1;
            return {
              ...c,
              lastMessage: msg,
              updatedAt: msg.createdAt,
              unreadCounts: {
                ...(c.unreadCounts || {}),
                [user._id]: nextUnread,
              },
            };
          });
          const target = updated.find((c) => c._id === targetChatId);
          return target
            ? [target, ...updated.filter((c) => c._id !== targetChatId)]
            : updated;
        });
      } else {
        api
          .getChats()
          .then((res) => {
            if (res.chats) setChats(res.chats);
          })
          .catch(() => { });
      }

      if (!isOwnMessage && !isViewingThisChat) {
        const otherParticipant =
          existingChat?.type === 'direct'
            ? existingChat.participants?.find((p) => p._id !== user._id)
            : null;
        const senderName =
          msg.sender?.name ||
          otherParticipant?.name ||
          existingChat?.name ||
          'New Message';
        const bodyText =
          msg.text ||
          (msg.attachments?.length ? '📎 Sent an attachment' : 'Sent a message');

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

    const handleChatMessageUpdated = (payload) => {
      const updatedMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChatId =
        payload?.chatId ||
        updatedMsg?.chatId ||
        updatedMsg?.chat?._id ||
        updatedMsg?.chat;
      const updatedId = updatedMsg?._id || updatedMsg?.id;
      if (activeConversationRef.current?._id === targetChatId && updatedId) {
        setChatMessages((prev) =>
          prev.map((m) =>
            String(m?._id || m?.id) === String(updatedId) ? updatedMsg : m
          )
        );
      }
    };

    const handleNewChannelMessage = (payload) => {
      const rawMsg =
        payload?.message && typeof payload.message === 'object'
          ? payload.message
          : payload;
      const targetChannelId =
        payload?.channelId ||
        rawMsg?.channelId?._id ||
        rawMsg?.channelId ||
        rawMsg?.channel?._id ||
        rawMsg?.channel;
      if (!targetChannelId || !rawMsg) return;

      const msg = {
        ...rawMsg,
        channelId: targetChannelId,
        text: rawMsg.text ?? rawMsg.content ?? rawMsg.body ?? payload?.text ?? '',
        subject: rawMsg.subject ?? rawMsg.title ?? payload?.subject ?? '',
        createdAt:
          rawMsg.createdAt ||
          rawMsg.timestamp ||
          payload?.createdAt ||
          new Date().toISOString(),
      };

      const senderId = msg.sender?._id || msg.sender || msg.user?._id || msg.author?._id;
      const isOwnMessage = Boolean(
        senderId && user?._id && String(senderId) === String(user._id)
      );
      const isViewingThisChannel = Boolean(
        currentTabRef.current === 'teams' &&
        !activeConversationRef.current &&
        currentChannelRef.current?._id === targetChannelId &&
        appStateRef.current === 'active'
      );

      if (currentChannelRef.current?._id === targetChannelId) {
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
      }

      if (!isOwnMessage && !isViewingThisChannel) {
        setUnreadChannelCounts((prev) => ({
          ...prev,
          [targetChannelId]: (Number(prev[targetChannelId]) || 0) + 1,
        }));

        const targetChannel = channelsRef.current.find(
          (ch) => ch._id === targetChannelId
        );
        const channelLabel = targetChannel?.name
          ? `#${targetChannel.name}`
          : 'Teams Channel';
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

    const handleNewActivity = (activity) => {
      const incomingId = activity?._id || activity?.id;
      setActivities((prev) =>
        incomingId && prev.some((a) => String(a?._id || a?.id) === String(incomingId))
          ? prev
          : [activity, ...prev]
      );
      setUnreadActivitiesCount((prev) => prev + 1);

      const senderId = activity?.sender?._id || activity?.actor?._id;
      const isOwn = senderId && String(senderId) === String(user._id);
      if (!isOwn) {
        const senderName =
          activity?.sender?.name || activity?.actor?.name || 'Activity';
        const bodyText =
          activity?.text || activity?.title || 'New notification';

        if (appStateRef.current === 'active') {
          showInAppNotification({
            type: activity?.chatId ? 'chat' : 'activity',
            title: senderName,
            body: bodyText,
            chatId: activity?.chatId || null,
          });
        }

        notificationService.showChatNotification({
          title: senderName,
          body: bodyText,
          data: {
            type: activity?.chatId ? 'chat' : 'activity',
            chatId: activity?.chatId || null,
          },
        });
      }
    };

    socketService.on('call:incoming', handleIncomingCall);
    socketService.on('call:accepted', handleCallAccepted);
    socketService.on('call:rejected', handleCallRejected);
    socketService.on('call:ended', handleCallEnded);
    socketService.on('call:busy', handleCallBusy);
    socketService.on('call:signal', handleCallSignal);
    socketService.on('chat:message:new', handleNewChatMessage);
    socketService.on('chat:message:updated', handleChatMessageUpdated);
    socketService.on('message:new', handleNewChannelMessage);
    socketService.on('activity:new', handleNewActivity);

    return () => {
      socketService.off('call:incoming', handleIncomingCall);
      socketService.off('call:accepted', handleCallAccepted);
      socketService.off('call:rejected', handleCallRejected);
      socketService.off('call:ended', handleCallEnded);
      socketService.off('call:busy', handleCallBusy);
      socketService.off('call:signal', handleCallSignal);
      socketService.off('chat:message:new', handleNewChatMessage);
      socketService.off('chat:message:updated', handleChatMessageUpdated);
      socketService.off('message:new', handleNewChannelMessage);
      socketService.off('activity:new', handleNewActivity);
    };
  }, [user, activeCall, outgoingCall, currentChannel, showInAppNotification]);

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

  const toggleCallMute = (muted) => {
    webrtcService.setMuted(muted);
  };

  const toggleCallVideo = (enabled) => {
    webrtcService.setVideoEnabled(enabled);
  };

  const toggleCallSpeaker = (speakerOn) => {
    webrtcService.setCallAudioRouting({ speakerOn });
  };

  const switchCallCamera = () => {
    webrtcService.switchCamera();
  };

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

  // Message actions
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
            c._id === chatId
              ? {
                ...c,
                lastMessage: res.message,
                updatedAt: res.message.createdAt || new Date().toISOString(),
                unreadCounts: {
                  ...(c.unreadCounts || {}),
                  ...(user?._id ? { [user._id]: 0 } : {}),
                },
              }
              : c
          );
          const target = updated.find((c) => c._id === chatId);
          return target
            ? [target, ...updated.filter((c) => c._id !== chatId)]
            : updated;
        });
      }
    } catch (err) {
      console.warn('[App] Send chat message error:', err.message);
    }
  };

  const toggleChatReaction = async (messageId, emoji) => {
    if (!activeConversation) return;
    try {
      const res = await api.toggleChatReaction(activeConversation._id, messageId, emoji);
      if (res.message) {
        setChatMessages((prev) =>
          prev.map((m) => (m._id === messageId ? res.message : m))
        );
      }
    } catch (err) {
      console.warn('[App] Reaction error:', err.message);
    }
  };

  const sendChannelPost = async (content, title = '') => {
    const bodyText = content.trim();
    const subjectText = title.trim();
    if (!currentChannel || (!bodyText && !subjectText)) return false;

    const finalText = bodyText || subjectText;
    const finalSubject = bodyText ? subjectText : '';

    try {
      const res = await api.sendMessage({
        channelId: currentChannel._id,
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
      alert(err.message || 'Unable to post announcement');
      return false;
    }
  };

  const sendChannelReply = async (parentMessageId, text) => {
    const replyText = text.trim();
    if (!currentChannel || !parentMessageId || !replyText) return false;
    try {
      const res = await api.sendMessage({
        channelId: currentChannel._id,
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
      alert(err.message || 'Unable to post reply');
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
