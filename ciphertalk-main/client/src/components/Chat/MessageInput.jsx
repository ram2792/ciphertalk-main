import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FiArrowRight, FiPaperclip } from 'react-icons/fi';

import { SocketContext } from '../../context/SocketContext';
import { encryptMessage, getStoredPublicKey } from '../../utils/cryptoUtils';

export default function MessageInput({ onSend, receiverPublicKey, disabled, receiverId, roomId }) {
  const { socket } = useContext(SocketContext);

  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState('');

  const stopTypingTimeoutRef = useRef(null);
  const textareaRef = useRef(null);

  const receiverOk = useMemo(() => !!receiverPublicKey && !!receiverId && !!roomId, [receiverPublicKey, receiverId, roomId]);

  useEffect(() => {
    if (!textareaRef.current) return;
    const el = textareaRef.current;
    // Reset height then grow
    el.style.height = '0px';
    const maxHeight = parseInt(getComputedStyle(el).lineHeight || '20', 10) * 5 + 10;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [text]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const emitTyping = () => {
    if (!socket || disabled) return;
    if (!receiverId || !roomId) return;
    socket.emit('typing', { roomId, receiverId });
  };

  const emitStopTyping = () => {
    if (!socket || disabled) return;
    if (!receiverId || !roomId) return;
    socket.emit('stop_typing', { roomId, receiverId });
  };

  const handleInputChange = (val) => {
    setText(val);
    if (!receiverOk) return;
    if (!val.trim()) {
      if (stopTypingTimeoutRef.current) window.clearTimeout(stopTypingTimeoutRef.current);
      emitStopTyping();
      return;
    }

    emitTyping();
    if (stopTypingTimeoutRef.current) window.clearTimeout(stopTypingTimeoutRef.current);
    stopTypingTimeoutRef.current = window.setTimeout(() => {
      emitStopTyping();
    }, 1500);
  };

  useEffect(() => {
    return () => {
      if (stopTypingTimeoutRef.current) window.clearTimeout(stopTypingTimeoutRef.current);
    };
  }, []);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSending || !receiverPublicKey || !socket) return;

    const senderPublicKey = getStoredPublicKey();
    if (!senderPublicKey) {
      setToast('No encryption keys found on this device');
      return;
    }

    setIsSending(true);
    setToast('');
    try {
      const encryptedPayload = await encryptMessage(trimmed, receiverPublicKey, senderPublicKey);
      const payload = {
        receiverId,
        roomId,
        ...encryptedPayload,
        messageType: 'text'
      };

      // Inform parent to update optimistic UI (optional)
      if (onSend) {
        onSend({
          plaintext: trimmed,
          payload
        });
      }

      socket.emit('send_message', payload);
      setText('');
    } catch (_err) {
      setToast('Encryption failed — message not sent');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="p-4 border-t border-navy-600 bg-navy-900">
      {toast && (
        <div className="mb-3 p-3 rounded-2xl border border-red-500/30 bg-navy-800 text-red-400 text-sm">
          {toast}
        </div>
      )}

      <div className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          disabled={disabled}
          placeholder="Type a message..."
          className="flex-1 resize-none max-h-[240px] bg-navy-700 border border-navy-600 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cipher-500"
        />

        <div className="flex flex-col gap-2 pb-1">
          <button
            type="button"
            className="w-10 h-10 rounded-2xl bg-navy-800 border border-navy-600 flex items-center justify-center text-cipher-300 hover:border-cipher-500 disabled:opacity-70"
            disabled={disabled}
            onClick={() => setToast('File sharing coming soon')}
            aria-label="Attach file"
          >
            <FiPaperclip size={18} />
          </button>

          <button
            type="button"
            disabled={disabled || isSending || !receiverPublicKey}
            onClick={handleSend}
            className="w-10 h-10 rounded-2xl bg-cipher-500 border border-cipher-400/60 flex items-center justify-center disabled:opacity-70"
            aria-label="Send message"
          >
            {isSending ? (
              <span className="inline-block w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
            ) : (
              <FiArrowRight size={18} className="text-navy-900" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

