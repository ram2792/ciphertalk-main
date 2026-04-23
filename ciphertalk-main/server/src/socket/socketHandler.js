const jwt = require('jsonwebtoken');

const User = require('../models/User');
const Message = require('../models/Message');
const Room = require('../models/Room');

function safeNow() {
  return new Date();
}

module.exports = {
  socketHandler: (io) => {
    io.use((socket, next) => {
      try {
        const token = socket.handshake?.auth?.token;
        if (!token) return next(new Error('Authentication error'));

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded || !decoded.userId) return next(new Error('Authentication error'));

        socket.userId = decoded.userId.toString();
        return next();
      } catch (_err) {
        return next(new Error('Authentication error'));
      }
    });

    io.on('connection', async (socket) => {
      try {
        const userId = socket.userId;
        socket.join(`user_${userId}`);

        await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: safeNow() });
        io.emit('user_online', { userId });
        // eslint-disable-next-line no-console
        console.log(`User connected: ${userId}`);
      } catch (_err) {
        // ignore connection bootstrap errors
      }

      socket.on('join_room', async (roomId) => {
        try {
          if (!roomId || typeof roomId !== 'string') return;
          socket.join(roomId);

          const now = safeNow();
          // Fetch unread messages before marking them read (so we can emit accurate read receipts)
          const unreadMessages = await Message.find({ roomId, receiver: socket.userId, isRead: false })
            .sort({ timestamp: -1 })
            .limit(50)
            .select('_id sender')
            .lean();

          await Message.updateMany(
            { roomId, receiver: socket.userId, isRead: false },
            { $set: { isRead: true, readAt: now } }
          );

          const room = await Room.findOne({ roomId });
          if (room) {
            room.unreadCount.set(socket.userId.toString(), 0);
            room.lastActivity = now;
            await room.save();

            const otherUserId = room.participants
              .map((p) => p.toString())
              .find((id) => id !== socket.userId.toString());
            if (otherUserId) {
              io.to(`user_${socket.userId}`).emit('room_updated', {
                roomId,
                otherUserId,
                unreadCount: 0,
                lastActivity: room.lastActivity,
                lastMessageId: room.lastMessage ? room.lastMessage.toString() : null
              });
            }
          }

          io.to(roomId).emit('messages_read', { roomId, readAt: now });

          // Send read receipts (for messages likely visible in the last page)
          const ids = unreadMessages.map((m) => ({
            messageId: m._id.toString(),
            senderId: m.sender.toString()
          }));

          for (const item of ids) {
            io.to(`user_${item.senderId}`).emit('message_read_ack', { messageId: item.messageId, readAt: now });
          }
        } catch (_err) {
          // ignore room join errors
        }
      });

      socket.on('send_message', async (data) => {
        try {
          if (!data || typeof data !== 'object') return;
          const {
            receiverId,
            roomId,
            encryptedContent,
            encryptedKey,
            senderEncryptedKey,
            iv,
            messageType
          } = data;

          const senderId = socket.userId;
          if (!receiverId || !roomId || !encryptedContent || !encryptedKey || !senderEncryptedKey || !iv) return;

          const message = await Message.create({
            sender: senderId,
            receiver: receiverId,
            roomId,
            encryptedContent,
            encryptedKey,
            senderEncryptedKey,
            iv,
            messageType: messageType || 'text'
          });

          let room = await Room.findOne({ roomId });
          const now = safeNow();

          if (!room) {
            room = await Room.create({
              roomId,
              participants: [senderId, receiverId],
              lastMessage: message._id,
              lastActivity: now,
              unreadCount: new Map([
                [receiverId.toString(), 1],
                [senderId.toString(), 0]
              ])
            });
          } else {
            room.lastMessage = message._id;
            room.lastActivity = now;
            const current = room.unreadCount.get(receiverId.toString()) || 0;
            room.unreadCount.set(receiverId.toString(), current + 1);
            await room.save();
          }

          const populatedMessage = await Message.findById(message._id).populate({
            path: 'sender',
            select: 'username avatar _id'
          });
          const payload = populatedMessage.toObject();

          io.to(`user_${receiverId}`).emit('receive_message', payload);
          io.to(`user_${senderId}`).emit('receive_message', payload);

          const receiverUnread = room.unreadCount.get(receiverId.toString()) || 0;
          const senderUnread = room.unreadCount.get(senderId.toString()) || 0;

          io.to(`user_${senderId}`).emit('room_updated', {
            roomId,
            otherUserId: receiverId.toString(),
            unreadCount: senderUnread,
            lastActivity: room.lastActivity,
            lastMessageId: message._id.toString()
          });
          io.to(`user_${receiverId}`).emit('room_updated', {
            roomId,
            otherUserId: senderId.toString(),
            unreadCount: receiverUnread,
            lastActivity: room.lastActivity,
            lastMessageId: message._id.toString()
          });
        } catch (_err) {
          // ignore send errors
        }
      });

      socket.on('typing', async ({ roomId, receiverId }) => {
        try {
          if (!receiverId || !roomId) return;
          io.to(`user_${receiverId}`).emit('user_typing', { userId: socket.userId, roomId });
        } catch (_err) {
          // ignore typing errors
        }
      });

      socket.on('stop_typing', async ({ roomId, receiverId }) => {
        try {
          if (!receiverId || !roomId) return;
          io.to(`user_${receiverId}`).emit('user_stop_typing', { userId: socket.userId, roomId });
        } catch (_err) {
          // ignore stop typing errors
        }
      });

      socket.on('message_read', async ({ messageId, senderId }) => {
        try {
          if (!messageId || !senderId) return;
          const now = safeNow();

          const message = await Message.findById(messageId).select('receiver roomId sender');
          if (!message) return;
          if (message.receiver.toString() !== socket.userId) return;

          message.isRead = true;
          message.readAt = now;
          await message.save();

          const room = await Room.findOne({ roomId: message.roomId });
          if (room) {
            const cur = room.unreadCount.get(socket.userId.toString()) || 0;
            const nextUnread = Math.max(0, cur - 1);
            room.unreadCount.set(socket.userId.toString(), nextUnread);
            await room.save();

            io.to(`user_${socket.userId}`).emit('room_updated', {
              roomId: message.roomId,
              otherUserId: senderId.toString(),
              unreadCount: nextUnread,
              lastActivity: room.lastActivity,
              lastMessageId: messageId.toString()
            });
          }

          io.to(`user_${senderId}`).emit('message_read_ack', { messageId: messageId.toString(), readAt: now });
        } catch (_err) {
          // ignore read errors
        }
      });

      socket.on('delete_message', async ({ messageId, roomId }) => {
        try {
          if (!messageId || !roomId) return;
          const now = safeNow();

          const message = await Message.findById(messageId);
          if (!message) return;
          if (message.sender.toString() !== socket.userId) return;

          message.isDeleted = true;
          message.deletedAt = now;
          await message.save();

          io.to(roomId).emit('message_deleted', { messageId: messageId.toString() });
        } catch (_err) {
          // ignore delete errors
        }
      });

      socket.on('disconnect', async () => {
        try {
          const userId = socket.userId;
          const now = safeNow();
          await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: now });
          io.emit('user_offline', { userId, lastSeen: now });
        } catch (_err) {
          // ignore disconnect errors
        }
      });
    });
  }
};

