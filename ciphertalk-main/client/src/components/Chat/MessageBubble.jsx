import React from 'react';
import { FiLock, FiTrash2, FiCheck } from 'react-icons/fi';
import { format } from 'date-fns';

export default function MessageBubble({ message, isSelf, onDelete }) {
  const showDeleted = !!message.isDeleted;
  const decryptedText = message.decryptedText;

  const deliveryState = message.deliveryState || 'delivered';
  const read = !!message.isRead;

  const bubbleClass = isSelf
    ? 'justify-end bg-cyan-800/60'
    : 'justify-start bg-navy-700';

  return (
    <div className={`flex mb-3 ${isSelf ? 'pr-2' : 'pl-2'}`}>
      <div
        className={`max-w-[82%] p-3 border border-navy-600/30 relative group ${
          isSelf
            ? 'rounded-tl-2xl rounded-bl-2xl rounded-br-sm rounded-tr-2xl'
            : 'rounded-tr-2xl rounded-br-2xl rounded-bl-sm rounded-tl-2xl'
        } ${bubbleClass}`}
      >
        {showDeleted ? (
          <div className="italic text-muted-500 text-sm">This message was deleted</div>
        ) : decryptedText === null ? (
          <div className="italic text-cipher-400 text-sm flex items-center gap-2">
            <FiLock size={14} />
            <span>Encrypted message</span>
          </div>
        ) : (
          <div className="whitespace-pre-wrap break-words text-sm">{decryptedText}</div>
        )}

        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="text-xs text-muted-500 flex items-center gap-2">
            <span>{message.timestamp ? format(new Date(message.timestamp), 'HH:mm') : ''}</span>
            <FiLock className="text-cipher-400" size={10} />
          </div>

          {isSelf && (
            <div className="flex items-center gap-0.5">
              {read ? (
                <>
                  <FiCheck className="text-cipher-400" size={14} />
                  <FiCheck className="text-cipher-400" size={14} />
                </>
              ) : deliveryState === 'sent' ? (
                <FiCheck className="text-muted-500" size={14} />
              ) : (
                <>
                  <FiCheck className="text-muted-500" size={14} />
                  <FiCheck className="text-muted-500" size={14} />
                </>
              )}
            </div>
          )}
        </div>

        {isSelf && !showDeleted && (
          <button
            type="button"
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-muted-500 hover:text-red-400"
            onClick={() => onDelete(message._id)}
            aria-label="Delete message"
          >
            <FiTrash2 size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

