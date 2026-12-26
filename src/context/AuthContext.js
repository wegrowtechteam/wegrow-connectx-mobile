import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken, removeToken } from '../services/api';
import { socketService } from '../services/socket';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [demoLoading, setDemoLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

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
              setUser(res.user);
              socketService.connect(res.user._id);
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
  }, [refreshDemoAccounts]);

  const login = async (email, password) => {
    setAuthError(null);
    try {
      const res = await api.login(email?.trim(), password);
      if (res.success && res.token && res.user) {
        await setToken(res.token);
        setUser(res.user);
        socketService.connect(res.user._id);
        return res.user;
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
        setUser(res.user);
        socketService.connect(res.user._id);
        return res.user;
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
    setUser(null);
  };

  const updateStatus = async (status, statusMessage) => {
    try {
      const res = await api.updateStatus(status, statusMessage);
      if (res.success && res.user) {
        setUser(res.user);
        socketService.changeStatus(res.user._id, status, statusMessage);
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
