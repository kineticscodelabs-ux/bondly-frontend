import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE, apiRequest, getToken, setToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => {
    try {
      const token = getToken();
      const raw = localStorage.getItem('bondly_cached_user');
      return token && raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      return Boolean(getToken() && !localStorage.getItem('bondly_cached_user'));
    } catch {
      return true;
    }
  });
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  const setUser = (next) => {
    setUserState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        if (resolved) localStorage.setItem('bondly_cached_user', JSON.stringify(resolved));
        else localStorage.removeItem('bondly_cached_user');
      } catch {}
      return resolved;
    });
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch((err) => {
        const msg = String(err?.message || '').toLowerCase();
        // Only log out on explicit 401/403 token rejection, never on transient network/502 errors
        if (msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('invalid token') || msg.includes('expired')) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const s = io(API_BASE || '/', {
      auth: { token }
    });

    s.on('presence:update', (ids) => {
      setOnlineUserIds(ids || []);
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [user?.id]);

  const completeSession = (data) => {
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const login = async (identifier, password) => {
    let trustedDeviceTokens = [];
    try {
      const saved = JSON.parse(localStorage.getItem('bondly_trusted_devices') || '[]');
      if (Array.isArray(saved)) trustedDeviceTokens = saved;
    } catch {}
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, trustedDeviceTokens })
    });
    if (data.requires2FA) {
      return data;
    }
    return completeSession(data);
  };

  const signup = async (name, username, email, password) => {
    const data = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, username, email, password })
    });
    return completeSession(data);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem('bondly_cached_user');
    } catch {}
    if (socket) {
      socket.disconnect();
      setSocket(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, signup, completeSession, logout, socket, onlineUserIds }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
