import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';

import api from '../../utils/api';
import { AuthContext } from '../../context/AuthContext';
import { getRoomId } from '../../utils/roomUtils';
import Avatar from '../shared/Avatar';

function useOutsideClick(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => {
      const el = ref.current;
      if (!el) return;
      if (e.target && !el.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
}

export default function SearchUsers({ onChatAdded, setSelectedContact, setSelectedRoomId }) {
  const { user } = useContext(AuthContext);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  const containerRef = useRef(null);

  useOutsideClick(containerRef, () => setOpen(false));

  const debounceTimerRef = useRef(null);

  const canSearch = useMemo(() => !!user?._id && query.trim().length > 0, [user, query]);

  useEffect(() => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    if (!canSearch) {
      setResults([]);
      setOpen(false);
      return;
    }

    setIsSearching(true);
    debounceTimerRef.current = window.setTimeout(async () => {
      try {
        setError('');
        const res = await api.get(`/api/users/search?q=${encodeURIComponent(query.trim())}`);
        setResults(Array.isArray(res.data) ? res.data : []);
        setOpen(true);
      } catch (err) {
        setError(err?.response?.data?.error || err?.message || 'Search failed');
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => {
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    };
  }, [query, canSearch]);

  const handleAddChat = async (contact) => {
    try {
      setError('');
      await api.post(`/api/users/contacts/${contact._id}`);
      const roomId = getRoomId(user._id, contact._id);
      setSelectedContact(contact);
      setSelectedRoomId(roomId);
      setOpen(false);
      setQuery('');
      if (onChatAdded) onChatAdded();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to start chat');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-2 bg-navy-900 border border-navy-600 rounded-2xl px-3 py-2">
        <FiSearch className="text-cipher-300" size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          className="flex-1 bg-transparent text-sm outline-none text-cipher-300 placeholder:text-muted-500"
          placeholder="Search users..."
        />
      </div>

      {error && <div className="mt-2 text-red-400 text-sm">{error}</div>}

      {open && (
        <div className="absolute left-0 right-0 mt-2 bg-navy-900 border border-navy-600 rounded-3xl overflow-hidden z-20">
          {isSearching ? (
            <div className="p-3 text-muted-500 text-sm">Searching...</div>
          ) : results.length === 0 ? (
            <div className="p-3 text-muted-500 text-sm">No users found</div>
          ) : (
            <div>
              {results.map((u) => (
                <button
                  type="button"
                  key={u._id}
                  className="w-full text-left px-4 py-3 hover:bg-navy-800 flex items-center gap-3 border-b border-navy-700 last:border-b-0"
                  onClick={() => handleAddChat(u)}
                >
                  <Avatar user={u} size="sm" showOnline={u.isOnline} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-cipher-300 truncate">{u.username}</div>
                    <div className="text-xs text-muted-500 truncate">{u.email}</div>
                  </div>
                  <div className="text-xs bg-cipher-500 text-navy-900 font-semibold rounded-2xl px-3 py-1 border border-cipher-400/60">
                    Add &amp; Chat
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

