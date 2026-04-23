import React, { useEffect, useMemo, useState } from 'react';

import Sidebar from '../Sidebar/Sidebar';
import ChatWindow from '../Chat/ChatWindow';

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => setIsMobile(mq.matches);
    apply();
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else mq.addListener(apply);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', apply);
      else mq.removeListener(apply);
    };
  }, []);
  return isMobile;
}

export default function ChatLayout() {
  const isMobile = useIsMobile();

  const [selectedContact, setSelectedContact] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');

  const selectedContactId = selectedContact?._id ? String(selectedContact._id) : '';

  const showSidebar = !selectedContact || !selectedRoomId;
  const sidebarVisible = isMobile ? showSidebar : true;
  const chatVisible = isMobile ? !showSidebar : true;

  return (
    <div className="h-screen flex bg-navy-900">
      {sidebarVisible && (
        <div className="w-80 bg-navy-800 border-r border-navy-600 hidden md:block">
          <Sidebar
            selectedContactId={selectedContactId}
            setSelectedContact={setSelectedContact}
            setSelectedRoomId={setSelectedRoomId}
          />
        </div>
      )}

      {isMobile && sidebarVisible && (
        <div className="w-80 bg-navy-800 border-r border-navy-600">
          <Sidebar
            selectedContactId={selectedContactId}
            setSelectedContact={setSelectedContact}
            setSelectedRoomId={setSelectedRoomId}
          />
        </div>
      )}

      <div className={`${chatVisible ? 'flex-1' : 'hidden'} bg-navy-900`}>
        <ChatWindow selectedContact={selectedContact} roomId={selectedRoomId} />
      </div>
    </div>
  );
}

