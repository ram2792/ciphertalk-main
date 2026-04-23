import React, { useContext, useMemo, useState } from 'react';
import { FiLogOut } from 'react-icons/fi';

import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';
import Avatar from '../shared/Avatar';
import SearchUsers from './SearchUsers';
import ContactList from './ContactList';

export default function Sidebar({ setSelectedContact, setSelectedRoomId, selectedContactId }) {
  const { user, logout } = useContext(AuthContext);
  const { onlineUsers } = useContext(SocketContext);
  const [tab, setTab] = useState('contacts');
  const [refreshNonce, setRefreshNonce] = useState(0);

  const isUserOnline = useMemo(() => (user?._id ? onlineUsers.has(String(user._id)) : false), [onlineUsers, user]);

  if (!user) return null;

  return (
    <div className="h-full bg-navy-800 border-r border-navy-600 flex flex-col">
      <div className="p-4 flex items-center justify-between gap-3 border-b border-navy-600">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar user={user} size="md" showOnline={isUserOnline} />
          <div className="min-w-0">
            <div className="font-semibold truncate flex items-center gap-2">
              <span>{user.username}</span>
            </div>
            <div className="text-xs text-muted-500">{isUserOnline ? 'Online' : 'Offline'}</div>
          </div>
        </div>

        <button
          type="button"
          className="p-2 rounded-2xl bg-navy-700 border border-navy-600 hover:border-cipher-500 text-cipher-300"
          onClick={() => logout()}
          aria-label="Logout"
        >
          <FiLogOut size={18} />
        </button>
      </div>

      <div className="p-4">
        <SearchUsers
          onChatAdded={() => setRefreshNonce((v) => v + 1)}
          setSelectedContact={setSelectedContact}
          setSelectedRoomId={setSelectedRoomId}
        />
      </div>

      <div className="px-4 pb-3 flex gap-2">
        <button
          type="button"
          className={`flex-1 py-2 rounded-2xl border text-sm ${
            tab === 'contacts'
              ? 'bg-navy-900 border-cipher-400/30 text-cipher-300'
              : 'bg-navy-700 border-navy-600 text-muted-500 hover:border-cipher-500'
          }`}
          onClick={() => setTab('contacts')}
        >
          Contacts
        </button>
        <button
          type="button"
          disabled
          className="flex-1 py-2 rounded-2xl border border-navy-600 bg-navy-700 text-muted-500 opacity-70 cursor-not-allowed"
        >
          Requests
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'contacts' && (
          <ContactList
            refreshNonce={refreshNonce}
            selectedContactId={selectedContactId}
            onSelectContact={(contact, roomId) => {
              setSelectedContact(contact);
              setSelectedRoomId(roomId);
            }}
          />
        )}
      </div>
    </div>
  );
}

