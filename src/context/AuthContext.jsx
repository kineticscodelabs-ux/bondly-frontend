import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE, apiRequest, getToken, setToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {
        setToken(null);
        setUser(null);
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
