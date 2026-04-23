import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';

import api from '../utils/api';
import {
  clearStoredKeys,
  generateKeyPair,
  getStoredPrivateKey,
  getStoredPublicKey,
  storePrivateKey
} from '../utils/cryptoUtils';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noPrivateKey, setNoPrivateKey] = useState(false);

  const restoreSession = useCallback(async () => {
    try {
      const storedToken = localStorage.getItem('ct_token');
      if (!storedToken) {
        setUser(null);
        setNoPrivateKey(false);
        setLoading(false);
        return;
      }

      const res = await api.get('/api/auth/me');
      const restoredUser = res.data.user || res.data;
      setUser(restoredUser);
      setNoPrivateKey(!getStoredPrivateKey());
      if (!getStoredPublicKey() && restoredUser?.publicKey) {
        localStorage.setItem('ct_public_key', restoredUser.publicKey);
      }
      setLoading(false);
    } catch (_err) {
      localStorage.removeItem('ct_token');
      setUser(null);
      setNoPrivateKey(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const register = useCallback(async (username, email, password) => {
    try {
      const { publicKeyBase64, privateKeyBase64 } = await generateKeyPair();
      storePrivateKey(privateKeyBase64);
      localStorage.setItem('ct_public_key', publicKeyBase64);

      const res = await api.post('/api/auth/register', {
        username,
        email,
        password,
        publicKey: publicKeyBase64
      });

      const { token, user: userObj } = res.data;
      localStorage.setItem('ct_token', token);
      setUser(userObj);
      setNoPrivateKey(false);

      return { success: true };
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || 'Registration failed';
      return { success: false, error: message };
    }
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const res = await api.post('/api/auth/login', { email, password });
      const { token, user: userObj } = res.data;
      localStorage.setItem('ct_token', token);
      setUser(userObj);
      const noKey = !getStoredPrivateKey();
      setNoPrivateKey(noKey);
      if (!getStoredPublicKey() && userObj?.publicKey) {
        localStorage.setItem('ct_public_key', userObj.publicKey);
      }
      return { success: true, noPrivateKey: noKey };
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || 'Login failed';
      return { success: false, error: message };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (_err) {
      // ignore network/logout errors; local state will still be cleared
    }

    localStorage.removeItem('ct_token');
    clearStoredKeys();
    setUser(null);
    setNoPrivateKey(false);
  }, []);

  const importPrivateKey = useCallback(
    async (privateKeyBase64) => {
      try {
        const pk = String(privateKeyBase64 || '').trim();
        if (!pk) {
          return { success: false, error: 'Private key is required' };
        }

        storePrivateKey(pk);
        setNoPrivateKey(false);

        // Ensure public key is available for encryption.
        if (!getStoredPublicKey() && user?.publicKey) {
          localStorage.setItem('ct_public_key', user.publicKey);
        }

        return { success: true };
      } catch (err) {
        const message = err?.message || 'Failed to import keys';
        return { success: false, error: message };
      }
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      token: user ? localStorage.getItem('ct_token') : null,
      isAuthenticated: !!user && !!localStorage.getItem('ct_token'),
      loading,
      noPrivateKey,
      register,
      login,
      logout,
      importPrivateKey
    }),
    [user, loading, noPrivateKey, register, login, logout, importPrivateKey]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

