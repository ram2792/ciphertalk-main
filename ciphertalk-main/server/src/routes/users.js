const express = require('express');
const mongoose = require('mongoose');

const auth = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/search', auth, async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return res.status(200).json([]);

    const regex = new RegExp(escapeRegExp(q), 'i');
    const meId = req.user.userId;

    const users = await User.find({
      _id: { $ne: meId },
      $or: [{ username: regex }, { email: regex }]
    })
      .select('_id username email avatar publicKey isOnline')
      .limit(10);

    return res.status(200).json(users);
  } catch (err) {
    const message = err && err.message ? err.message : 'Search failed';
    return res.status(500).json({ error: message });
  }
});

router.get('/:userId/publicKey', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }

    const user = await User.findById(userId).select('publicKey');
    if (!user) return res.status(404).json({ error: 'User not found' });

    return res.status(200).json({ publicKey: user.publicKey });
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to fetch publicKey';
    return res.status(500).json({ error: message });
  }
});

router.get('/contacts', auth, async (req, res) => {
  try {
    const meId = req.user.userId;
    const me = await User.findById(meId).populate({
      path: 'contacts',
      select: '_id username email avatar publicKey isOnline lastSeen'
    });

    if (!me) return res.status(404).json({ error: 'User not found' });
    return res.status(200).json({ contacts: me.contacts || [] });
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to fetch contacts';
    return res.status(500).json({ error: message });
  }
});

router.post('/contacts/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const meId = req.user.userId;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }
    if (userId === meId) return res.status(400).json({ error: 'Cannot add yourself' });

    const other = await User.findById(userId).select('_id');
    if (!other) return res.status(404).json({ error: 'User not found' });

    await User.findByIdAndUpdate(meId, { $addToSet: { contacts: userId } });
    await User.findByIdAndUpdate(userId, { $addToSet: { contacts: meId } });

    const me = await User.findById(meId).populate({
      path: 'contacts',
      select: '_id username email avatar publicKey isOnline lastSeen'
    });

    return res.status(200).json({ contacts: me.contacts || [] });
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to add contact';
    return res.status(500).json({ error: message });
  }
});

router.delete('/contacts/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const meId = req.user.userId;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }

    await User.findByIdAndUpdate(meId, { $pull: { contacts: userId } });
    await User.findByIdAndUpdate(userId, { $pull: { contacts: meId } });

    const me = await User.findById(meId).populate({
      path: 'contacts',
      select: '_id username email avatar publicKey isOnline lastSeen'
    });

    if (!me) return res.status(404).json({ error: 'User not found' });
    return res.status(200).json({ contacts: me.contacts || [] });
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to delete contact';
    return res.status(500).json({ error: message });
  }
});

module.exports = router;

