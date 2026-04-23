const express = require('express');
const mongoose = require('mongoose');

const auth = require('../middleware/auth');
const Message = require('../models/Message');

const router = express.Router();

router.get('/:roomId', auth, async (req, res) => {
  try {
    const { roomId } = req.params;
    if (!roomId || typeof roomId !== 'string') {
      return res.status(400).json({ error: 'Invalid roomId' });
    }

    const parts = roomId.split('_');
    if (parts.length !== 2) {
      return res.status(400).json({ error: 'Invalid roomId format' });
    }

    const meId = req.user.userId.toString();
    if (!parts.includes(meId)) {
      return res.status(401).json({ error: 'Not authorized' });
    }

    const messages = await Message.find({ roomId })
      .populate({ path: 'sender', select: 'username avatar _id' })
      .sort({ timestamp: -1 })
      .limit(50);

    messages.reverse();
    return res.status(200).json(messages);
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to fetch messages';
    return res.status(500).json({ error: message });
  }
});

router.delete('/:messageId', auth, async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ error: 'Invalid messageId' });
    }

    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });

    if (message.sender.toString() !== req.user.userId.toString()) {
      return res.status(401).json({ error: 'Not authorized' });
    }

    message.isDeleted = true;
    message.deletedAt = new Date();
    await message.save();

    return res.status(200).json({ message: 'Message deleted' });
  } catch (err) {
    const msg = err && err.message ? err.message : 'Failed to delete message';
    return res.status(500).json({ error: msg });
  }
});

module.exports = router;

