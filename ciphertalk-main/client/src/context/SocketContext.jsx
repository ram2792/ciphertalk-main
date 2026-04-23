import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

import { AuthContext } from './AuthContext';

export const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { isAuthenticated, user, token } = useContext(AuthContext);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [typingUsers, setTypingUsers] = useState(() => new Map());

  const typingTimeoutsRef = useRef(new Map());

  useEffect(() => {
    // Keep current user in online set while we bootstrap
    if (user?._id) {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        if (user.isOnline) next.add(user._id);
        return next;
      });
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated || !token) return;

    // Use same-origin by default so production doesn't require REACT_APP_SERVER_URL.
    const serverUrl = process.env.REACT_APP_SERVER_URL || window.location.origin;
    const s = io(serverUrl, {
      auth: { token },
      transports: ['websocket']
    });
    setSocket(s);

    s.on('connect', () => setIsConnected(true));
    s.on('disconnect', () => setIsConnected(false));

    s.on('user_online', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.add(String(userId));
        return next;
      });
    });

    s.on('user_offline', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(String(userId));
        return next;
      });
    });

    s.on('user_typing', ({ userId }) => {
      const u = String(userId);
      setTypingUsers((prev) => {
        const next = new Map(prev);
        next.set(u, true);
        return next;
      });

      const existing = typingTimeoutsRef.current.get(u);
      if (existing) window.clearTimeout(existing);

      const t = window.setTimeout(() => {
        setTypingUsers((prev) => {
          const next = new Map(prev);
          next.delete(u);
          return next;
        });
        typingTimeoutsRef.current.delete(u);
      }, 2000);
      typingTimeoutsRef.current.set(u, t);
    });

    s.on('user_stop_typing', ({ userId }) => {
      const u = String(userId);
      setTypingUsers((prev) => {
        const next = new Map(prev);
        next.delete(u);
        return next;
      });
      const existing = typingTimeoutsRef.current.get(u);
      if (existing) window.clearTimeout(existing);
      typingTimeoutsRef.current.delete(u);
    });

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setIsConnected(false);
      setTypingUsers(new Map());
      setOnlineUsers(new Set());
      for (const timeout of typingTimeoutsRef.current.values()) window.clearTimeout(timeout);
      typingTimeoutsRef.current.clear();
    };
  }, [isAuthenticated, token]);

  const value = useMemo(
    () => ({
      socket,
      onlineUsers,
      typingUsers,
      isConnected
    }),
    [socket, onlineUsers, typingUsers, isConnected]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

