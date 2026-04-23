import React, { useContext, useEffect, useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';

import api from '../../utils/api';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import { getRoomId } from '../../utils/roomUtils';

function initials(name) {
  const n = String(name || '');
  return (n[0] || '?').toUpperCase();
}

export default function ContactList({ refreshNonce, selectedContactId, onSelectContact }) {
  const { user } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);

  const [contacts, setContacts] = useState([]);
  const [metaById, setMetaById] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const mountedRef = useRef(false);

  const currentUserId = user?._id ? String(user._id) : '';

  const fetchContactsAndMeta = async () => {
    if (!currentUserId) return;
    setIsLoading(true);
    try {
      const res = await api.get('/api/users/contacts');
      const list = Array.isArray(res.data?.contacts) ? res.data.contacts : res.data || [];
      setContacts(list);

      const meta = {};
      // Compute unread badge and last activity from the last 50 messages per room
      await Promise.all(
        list.map(async (c) => {
          const roomId = getRoomId(currentUserId, c._id);
          try {
            const mRes = await api.get(`/api/messages/${roomId}`);
            const msgs = Array.isArray(mRes.data) ? mRes.data : [];
            let unreadCount = 0;
            let lastActivityAt = null;

            for (const msg of msgs) {
              if (msg && msg.timestamp) lastActivityAt = msg.timestamp;
              if (msg && String(msg.receiver) === currentUserId && !msg.isRead && !msg.isDeleted) {
                unreadCount += 1;
              }
            }

            meta[String(c._id)] = { unreadCount, lastActivityAt };
          } catch (_err) {
            meta[String(c._id)] = { unreadCount: 0, lastActivityAt: null };
          }
        })
      );

      setMetaById(meta);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!mountedRef.current) mountedRef.current = true;
    fetchContactsAndMeta();
  }, [refreshNonce, currentUserId]);

  useEffect(() => {
    if (!socket) return;

    const onOnline = ({ userId, lastSeen }) => {
      const uid = String(userId);
      setContacts((prev) => prev.map((c) => (String(c._id) === uid ? { ...c, isOnline: true, lastSeen } : c)));
    };
    const onOffline = ({ userId, lastSeen }) => {
      const uid = String(userId);
      setContacts((prev) => prev.map((c) => (String(c._id) === uid ? { ...c, isOnline: false, lastSeen } : c)));
    };

    const onRoomUpdated = ({ otherUserId, unreadCount, lastActivity }) => {
      const otherId = String(otherUserId);
      setMetaById((prev) => ({
        ...prev,
        [otherId]: {
          ...(prev[otherId] || { unreadCount: 0, lastActivityAt: null }),
          unreadCount: typeof unreadCount === 'number' ? unreadCount : prev[otherId]?.unreadCount || 0,
          lastActivityAt: lastActivity || prev[otherId]?.lastActivityAt || null
        }
      }));
    };

    socket.on('user_online', onOnline);
    socket.on('user_offline', onOffline);
    socket.on('room_updated', onRoomUpdated);

    return () => {
      socket.off('user_online', onOnline);
      socket.off('user_offline', onOffline);
      socket.off('room_updated', onRoomUpdated);
    };
  }, [socket]);

  const selectedId = selectedContactId ? String(selectedContactId) : '';

  if (isLoading && contacts.length === 0) {
    return <div className="p-4 text-muted-500 text-sm">Loading contacts...</div>;
  }

  return (
    <div className="p-2">
      {contacts.length === 0 ? (
        <div className="p-4 text-muted-500 text-sm">No contacts yet.</div>
      ) : (
        contacts.map((c) => {
          const cid = String(c._id);
          const isSelected = cid === selectedId;
          const meta = metaById[cid] || {};
          const unreadCount = meta.unreadCount || 0;
          const lastActivityAt = meta.lastActivityAt ? new Date(meta.lastActivityAt) : null;
          const isOnline = !!c.isOnline;

          return (
            <button
              key={cid}
              type="button"
              className={`w-full text-left px-3 py-3 rounded-2xl border border-transparent hover:border-navy-600 ${
                isSelected ? 'bg-navy-700 border-navy-600' : 'bg-transparent'
              }`}
              onClick={() => {
                const roomId = getRoomId(currentUserId, c._id);
                if (onSelectContact) onSelectContact(c, roomId);
              }}
            >
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-full flex items-center justify-center bg-cipher-500 text-navy-900 font-semibold">
                  {initials(c.username)}
                  <div
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-navy-800 ${
                      isOnline ? 'bg-green-500' : 'bg-muted-500'
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-cipher-300 truncate">{c.username}</div>
                    {unreadCount > 0 && (
                      <div className="text-xs font-semibold bg-cipher-500 text-navy-900 rounded-2xl px-2 py-0.5 border border-cipher-400/60">
                        {unreadCount}
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-muted-500 flex items-center justify-between gap-2">
                    <span className="truncate">🔒 Encrypted</span>
                    <span className="shrink-0">
                      {lastActivityAt ? formatDistanceToNow(lastActivityAt, { addSuffix: true }) : ''}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );
}

