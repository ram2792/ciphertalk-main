const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomId: { type: String, unique: true, required: true },
    participants: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    ],
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    lastActivity: { type: Date, default: Date.now },
    unreadCount: { type: Map, of: Number, default: {} }
  },
  { timestamps: false }
);

roomSchema.path('participants').validate(function validateParticipants(value) {
  return Array.isArray(value) && value.length === 2;
}, 'A room must have exactly 2 participants.');

roomSchema.index({ participants: 1 });

module.exports = mongoose.model('Room', roomSchema);

