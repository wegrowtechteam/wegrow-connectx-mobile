import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, getToken, setToken, removeToken } from '../services/api';
import { socketService } from '../services/socket';

const VALID_STATUSES = new Set(['available', 'busy', 'dnd', 'brb', 'away', 'offline']);
const getManualStatusKey = (userId) => `@connectx_manual_status_${String(userId)}`;

const readManualStatus = async (userId) => {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(getManualStatusKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.status && VALID_STATUSES.has(parsed.status)) {
      return parsed;
    }
  } catch (e) {
    // ignore storage parse error
  }
  return null;
};

const writeManualStatus = async (userId, status, statusMessage) => {
  if (!userId || !VALID_STATUSES.has(status)) return;
  try {
    const payload = {
      status,
      ...(statusMessage !== undefined ? { statusMessage } : {}),
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(getManualStatusKey(userId), JSON.stringify(payload));
  } catch (e) {
    // ignore storage write error
  }
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [manualPresence, setManualPresence] = useState(null);
  const [loading, setLoading] = useState(true);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [demoLoading, setDemoLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const applySavedManualStatus = useCallback(async (serverUser) => {
    if (!serverUser?._id) return serverUser;
    const saved = await readManualStatus(serverUser._id);
    if (!saved) {
      // Seed local manual lock with whatever backend currently has so reconnects never auto-flip it
      const initial = {
        status: VALID_STATUSES.has(serverUser.status) ? serverUser.status : 'offline',
        statusMessage: serverUser.statusMessage || '',
      };
      setManualPresence(initial);
      await writeManualStatus(serverUser._id, initial.status, initial.statusMessage);
      return { ...serverUser, status: initial.status, statusMessage: initial.statusMessage };
    }
    const nextMessage =
      saved.statusMessage !== undefined ? saved.statusMessage : serverUser.statusMessage || '';
    const resolved = { status: saved.status, statusMessage: nextMessage };
    setManualPresence(resolved);
    // Keep server DB aligned if old backend reverted it
    if (serverUser.status !== saved.status) {
      api.updateStatus(saved.status, nextMessage).catch(() => {});
    }
    return { ...serverUser, status: saved.status, statusMessage: nextMessage };
  }, []);

  const refreshDemoAccounts = useCallback(async () => {
    setDemoLoading(true);
    try {
      const res = await api.getDemoAccounts();
      if (res.success) {
        setDemoAccounts(res.accounts || []);
      }
    } catch (err) {
      console.warn('[Auth] Demo accounts error:', err.message);
    } finally {
      setDemoLoading(false);
    }
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = await getToken();
        if (token) {
          try {
            const res = await api.getMe();
            if (res.success && res.user) {
              const effectiveUser = await applySavedManualStatus(res.user);
              setUser(effectiveUser);
              socketService.connect(
                effectiveUser._id,
                effectiveUser.status,
                effectiveUser.statusMessage
              );
            }
          } catch (err) {
            console.warn('[Auth] Token invalid or expired:', err.message);
            await removeToken();
            setUser(null);
          }
        }
      } catch (err) {
        console.warn('[Auth] Init error:', err.message);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
    refreshDemoAccounts();
  }, [refreshDemoAccounts, applySavedManualStatus]);

  const login = async (email, password) => {
    setAuthError(null);
    try {
      const res = await api.login(email?.trim(), password);
      if (res.success && res.token && res.user) {
        await setToken(res.token);
        const effectiveUser = await applySavedManualStatus(res.user);
        setUser(effectiveUser);
        socketService.connect(
          effectiveUser._id,
          effectiveUser.status,
          effectiveUser.statusMessage
        );
        return effectiveUser;
      }
      throw new Error(res.message || 'Login failed');
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const demoLogin = async (account) => {
    return login(
      account.email,
      account.demoPassword || account.password || 'password123'
    );
  };

  const register = async (userData) => {
    setAuthError(null);
    try {
      const res = await api.register(userData);
      if (res.success && res.token && res.user) {
        await setToken(res.token);
        const effectiveUser = await applySavedManualStatus(res.user);
        setUser(effectiveUser);
        socketService.connect(
          effectiveUser._id,
          effectiveUser.status,
          effectiveUser.statusMessage
        );
        return effectiveUser;
      }
      throw new Error(res.message || 'Registration failed');
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    socketService.disconnect();
    await removeToken();
    setManualPresence(null);
    setUser(null);
  };

  const updateStatus = async (status, statusMessage) => {
    if (!VALID_STATUSES.has(status)) return;
    const uid = user?._id;
    const nextMsg = statusMessage !== undefined ? statusMessage : user?.statusMessage || '';

    // 1. Immediately persist locally & update UI (never waits on server / never reverts)
    const nextPresence = { status, statusMessage: nextMsg };
    setManualPresence(nextPresence);
    setUser((prev) => (prev ? { ...prev, status, statusMessage: nextMsg } : prev));
    if (uid) {
      await writeManualStatus(uid, status, nextMsg);
      socketService.changeStatus(uid, status, nextMsg);
    }

    // 2. Sync to backend DB
    try {
      const res = await api.updateStatus(status, nextMsg);
      if (res.success && res.user) {
        setUser((prev) =>
          prev
            ? {
                ...res.user,
                status,
                statusMessage: nextMsg,
              }
            : res.user
        );
      }
    } catch (err) {
      console.warn('[Auth] Status update error:', err.message);
    }
  };

  const syncLocalUserStatus = useCallback((status, statusMessage) => {
    setUser((prev) => {
      if (!prev) return prev;
      const nextStatus = status || prev.status;
      const nextMessage =
        statusMessage !== undefined ? statusMessage : prev.statusMessage;
      if (prev.status === nextStatus && prev.statusMessage === nextMessage) {
        return prev;
      }
      return {
        ...prev,
        status: nextStatus,
        statusMessage: nextMessage,
      };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        manualPresence,
        loading,
        authError,
        demoAccounts,
        demoLoading,
        refreshDemoAccounts,
        login,
        demoLogin,
        register,
        logout,
        updateStatus,
        syncLocalUserStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
