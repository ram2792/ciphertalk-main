const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roomId: { type: String, required: true, index: true },
    encryptedContent: { type: String, required: true },
    encryptedKey: { type: String, required: true },
    senderEncryptedKey: { type: String, required: true },
    iv: { type: String, required: true },
    messageType: { type: String, enum: ['text', 'image'], default: 'text' },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    timestamp: { type: Date, default: Date.now }
  },
  { timestamps: false }
);

messageSchema.statics.getRoomId = function getRoomId(userId1, userId2) {
  return [userId1.toString(), userId2.toString()].sort().join('_');
};

messageSchema.index({ roomId: 1, timestamp: 1 });

module.exports = mongoose.model('Message', messageSchema);

