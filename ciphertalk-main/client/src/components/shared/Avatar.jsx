import React, { useMemo } from 'react';

function colorFromUsername(username) {
  const name = String(username || '');
  const first = name[0]?.toUpperCase() || '?';
  const code = first.charCodeAt(0);
  const hue = code % 360;
  return `hsl(${hue} 80% 45%)`;
}

export default function Avatar({ user, size = 'md', showOnline = false }) {
  const dim = size === 'sm' ? 32 : size === 'lg' ? 48 : 40;
  const initials = useMemo(() => {
    const u = String(user?.username || '');
    return (u[0] || '?').toUpperCase();
  }, [user]);

  const bg = useMemo(() => colorFromUsername(user?.username), [user]);
  const online = !!showOnline;

  return (
    <div className="relative" style={{ width: dim, height: dim }}>
      {user?.avatar ? (
        <img
          src={user.avatar}
          alt={user.username}
          className="w-full h-full rounded-full object-cover"
          draggable={false}
        />
      ) : (
        <div
          className="w-full h-full rounded-full flex items-center justify-center border border-navy-600"
          style={{ backgroundColor: bg }}
        >
          <span className="text-navy-900 font-semibold">{initials}</span>
        </div>
      )}

      {(
        <div
          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-navy-800 ${online ? 'bg-green-500' : 'bg-muted-500'}`}
        />
      )}
    </div>
  );
}

