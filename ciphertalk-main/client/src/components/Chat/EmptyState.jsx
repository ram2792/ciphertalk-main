import React from 'react';
import { FiLock } from 'react-icons/fi';

export default function EmptyState() {
  return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="text-center max-w-md">
        <div className="text-cipher-400 flex items-center justify-center mb-4">
          <FiLock size={48} />
        </div>
        <h2 className="text-lg font-mono font-semibold text-muted-300 mb-2">
          Select a contact to start a secure conversation
        </h2>
        <p className="text-muted-500 mb-6">
          All messages are end-to-end encrypted using RSA-2048 + AES-256-GCM
        </p>
        <p className="text-cipher-300 text-sm">Your private key never leaves this device</p>
      </div>
    </div>
  );
}

