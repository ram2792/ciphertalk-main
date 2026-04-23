import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCopy, FiLock } from 'react-icons/fi';

import api from '../../utils/api';
import {
  decryptMessage,
  getStoredPrivateKey
} from '../../utils/cryptoUtils';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import EmptyState from './EmptyState';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import Avatar from '../shared/Avatar';

function getKeyToUse(message, currentUserId) {
  const senderId = message?.sender?._id ? String(message.sender._id) : String(message.sender);
  if (senderId === String(currentUserId)) return message.senderEncryptedKey;
  return message.encryptedKey;
}

function decryptForMessage(message, privateKeyBase64, currentUserId) {
  const keyToUse = getKeyToUse(message, currentUserId);
  return decryptMessage(message.encryptedContent, keyToUse, message.iv, privateKeyBase64);
}

export default function ChatWindow({ selectedContact, roomId }) {
  const { user, noPrivateKey } = useContext(AuthContext);
  const { socket, typingUsers, onlineUsers } = useContext(SocketContext);
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copyMsg, setCopyMsg] = useState('');

  const bottomRef = useRef(null);
  const currentUserId = user?._id ? String(user._id) : '';

  const receiverPublicKey = selectedContact?.publicKey || '';
  const hasPrivateKey = !!getStoredPrivateKey();

  const copyToClipboard = async (text) => {
    if (!text) throw new Error('Nothing to copy');
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  };

  const handleCopyPrivateKey = async () => {
    try {
      await copyToClipboard(getStoredPrivateKey() || '');
      setCopyMsg('Private key copied to clipboard');
      window.setTimeout(() => setCopyMsg(''), 1500);
    } catch (_err) {
      setCopyMsg('Copy failed');
      window.setTimeout(() => setCopyMsg(''), 1500);
    }
  };

  const typing = useMemo(() => {
    if (!selectedContact?._id) return false;
    return typingUsers.get(String(selectedContact._id));
  }, [typingUsers, selectedContact]);

  const scrollToBottom = (behavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
  };

  useEffect(() => {
    if (!roomId || !currentUserId) return;

    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError('');
      setMessages([]);
      const privateKeyBase64 = noPrivateKey ? null : getStoredPrivateKey();

      try {
        const res = await api.get(`/api/messages/${roomId}`);
        const serverMessages = Array.isArray(res.data) ? res.data : [];

        const decrypted = await Promise.all(
          serverMessages.map(async (m) => {
            let decryptedText = null;
            if (privateKeyBase64) decryptedText = await decryptForMessage(m, privateKeyBase64, currentUserId);
            return {
              ...m,
              decryptedText,
              deliveryState: 'delivered'
            };
          })
        );

        if (cancelled) return;
        setMessages(decrypted);
        setLoading(false);

        if (socket) socket.emit('join_room', roomId);
        scrollToBottom('auto');
      } catch (err) {
        if (cancelled) return;
        setError(err?.response?.data?.error || err?.message || 'Failed to load messages');
        setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [roomId, currentUserId, noPrivateKey, socket]);

  useEffect(() => {
    scrollToBottom('smooth');
  }, [messages.length]);

  useEffect(() => {
    if (!socket || !roomId || !currentUserId) return;

    const onReceive = async (message) => {
      try {
        const msgRoomId = message?.roomId ? String(message.roomId) : '';
        if (msgRoomId !== String(roomId)) return;

        const privateKeyBase64 = noPrivateKey ? null : getStoredPrivateKey();
        const decryptedText = privateKeyBase64
          ? await decryptForMessage(message, privateKeyBase64, currentUserId)
          : null;

        const isSelf = String(message?.sender?._id) === currentUserId;

        setMessages((prev) => {
          // Replace optimistic pending message if it matches payload content/iv
          if (isSelf) {
            const idx = prev.findIndex(
              (p) =>
                p.deliveryState === 'sent' &&
                p.encryptedContent === message.encryptedContent &&
                p.iv === message.iv &&
                String(p.receiver) === String(message.receiver)
            );

            if (idx !== -1) {
              const next = [...prev];
              next[idx] = {
                ...message,
                decryptedText,
                deliveryState: 'delivered'
              };
              return next;
            }
          }

          return [
            ...prev,
            {
              ...message,
              decryptedText,
              deliveryState: 'delivered'
            }
          ];
        });
      } catch (_err) {
        // ignore decryption/receive errors
      }
    };

    const onDeleted = ({ messageId }) => {
      const id = String(messageId);
      setMessages((prev) =>
        prev.map((m) => (String(m._id) === id ? { ...m, isDeleted: true, deletedAt: m.deletedAt || new Date() } : m))
      );
    };

    const onReadAck = ({ messageId, readAt }) => {
      const id = String(messageId);
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === id ? { ...m, isRead: true, readAt: readAt ? new Date(readAt) : new Date(), deliveryState: 'delivered' } : m
        )
      );
    };

    const onMessagesRead = ({ roomId: readRoomId, readAt }) => {
      if (String(readRoomId) !== String(roomId)) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (String(m.receiver) !== currentUserId) return m;
          if (m.isRead) return m;
          return { ...m, isRead: true, readAt: readAt ? new Date(readAt) : new Date() };
        })
      );
    };

    socket.on('receive_message', onReceive);
    socket.on('message_deleted', onDeleted);
    socket.on('message_read_ack', onReadAck);
    socket.on('messages_read', onMessagesRead);

    return () => {
      socket.off('receive_message', onReceive);
      socket.off('message_deleted', onDeleted);
      socket.off('message_read_ack', onReadAck);
      socket.off('messages_read', onMessagesRead);
    };
  }, [socket, roomId, currentUserId, noPrivateKey]);

  if (!selectedContact) return <EmptyState />;

  const isOnline = onlineUsers.has(String(selectedContact._id));

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-navy-600 bg-navy-900 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar user={selectedContact} size="md" showOnline={isOnline} />
          <div className="min-w-0">
            <div className="font-semibold truncate">{selectedContact.username}</div>
            <div className="text-xs text-muted-500">
              {isOnline ? 'Online' : 'Offline'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-cipher-400 border border-cipher-400/30 rounded-2xl px-3 py-1">
            <FiLock size={16} />
            <span className="text-xs">End-to-end encrypted</span>
          </div>

          {hasPrivateKey && (
            <button
              type="button"
              className="ml-1 text-xs bg-navy-800 border border-navy-600 hover:border-cipher-500 text-cipher-300 rounded-2xl px-3 py-1"
              onClick={handleCopyPrivateKey}
            >
              <span className="inline-flex items-center gap-2">
                <FiCopy size={14} />
                Copy key
              </span>
            </button>
          )}
        </div>
      </div>

      {copyMsg && (
        <div className="mx-4 mt-3 p-2 rounded-2xl border border-navy-600 bg-navy-800 text-xs text-cipher-300">
          {copyMsg}
        </div>
      )}

      {noPrivateKey && (
        <div className="mx-4 mt-4 p-3 rounded-2xl border border-yellow-500/30 bg-navy-800 text-yellow-300 text-sm space-y-2">
          <div>⚠️ Cannot decrypt messages — no keys on this device</div>
          <button
            type="button"
            className="w-full bg-navy-900 border border-navy-600 text-cipher-300 rounded-2xl px-4 py-2 hover:border-cipher-500"
            onClick={() => navigate('/import-keys')}
          >
            Import my private key
          </button>
        </div>
      )}

      {typing && (
        <div className="px-6 pt-3">
          <div className="text-cipher-300 text-sm flex items-center gap-2">
            <span>{selectedContact.username} is typing</span>
            <span className="flex gap-1">
              <span className="w-1.5 h-1.5 bg-cipher-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 bg-cipher-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 bg-cipher-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="text-muted-500 text-sm">Loading messages...</div>
        ) : error ? (
          <div className="text-red-400 text-sm">{error}</div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-500 text-sm">
            No messages yet.
          </div>
        ) : (
          <div>
            {messages.map((m) => {
              const isSelf = String(m.sender?._id) === currentUserId;
              return (
                <MessageBubble
                  key={m._id}
                  message={m}
                  isSelf={isSelf}
                  onDelete={(messageId) => {
                    // Deletion is only allowed for the sender
                    (async () => {
                      if (String(messageId).startsWith('temp_')) {
                        setMessages((prev) => prev.filter((m) => String(m._id) !== String(messageId)));
                        return;
                      }
                      try {
                        await api.delete(`/api/messages/${messageId}`);
                        socket?.emit('delete_message', {
                          messageId,
                          roomId,
                          receiverId: selectedContact._id
                        });
                      } catch (err) {
                        // ignore UI error to keep UX responsive
                      }
                    })();
                  }}
                />
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <MessageInput
        receiverPublicKey={receiverPublicKey}
        disabled={!socket || !selectedContact || !roomId}
        receiverId={selectedContact?._id}
        roomId={roomId}
        onSend={({ plaintext, payload }) => {
          // Optimistic message bubble (until server echo arrives)
          const tempId = `temp_${Date.now()}_${Math.random().toString(16).slice(2)}`;
          setMessages((prev) => [
            ...prev,
            {
              _id: tempId,
              sender: user,
              receiver: selectedContact._id,
              roomId,
              encryptedContent: payload.encryptedContent,
              encryptedKey: payload.encryptedKey,
              senderEncryptedKey: payload.senderEncryptedKey,
              iv: payload.iv,
              messageType: payload.messageType,
              isRead: false,
              readAt: null,
              isDeleted: false,
              deletedAt: null,
              timestamp: new Date(),
              decryptedText: plaintext,
              deliveryState: 'sent'
            }
          ]);
        }}
      />
    </div>
  );
}

