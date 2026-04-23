const express = require('express');
const jwt = require('jsonwebtoken');

const auth = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

const signToken = (userId) => {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ userId: userId.toString() }, process.env.JWT_SECRET, { expiresIn });
};

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, publicKey } = req.body || {};

    if (!username || !email || !password || !publicKey) {
      return res.status(400).json({ error: 'username, email, password, and publicKey are required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedUsername = String(username).trim();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }]
    });

    if (existing) {
      return res.status(400).json({ error: 'User with that email or username already exists' });
    }

    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password: String(password),
      publicKey: String(publicKey)
    });

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        publicKey: user.publicKey,
        avatar: user.avatar,
        isOnline: user.isOnline,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    const message = err && err.message ? err.message : 'Registration failed';
    const isBadRequest =
      err?.name === 'ValidationError' || err?.name === 'CastError' || err?.code === 11000;
    return res.status(isBadRequest ? 400 : 500).json({ error: message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await user.comparePassword(String(password));
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    user.isOnline = true;
    await user.save();

    const token = signToken(user._id);
    return res.status(200).json({
      token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        publicKey: user.publicKey,
        avatar: user.avatar,
        isOnline: user.isOnline,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    const message = err && err.message ? err.message : 'Login failed';
    const isBadRequest = err?.name === 'ValidationError' || err?.name === 'CastError';
    return res.status(isBadRequest ? 400 : 500).json({ error: message });
  }
});

router.post('/logout', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.isOnline = false;
    user.lastSeen = new Date();
    await user.save();

    return res.status(200).json({ message: 'Logged out' });
  } catch (err) {
    const message = err && err.message ? err.message : 'Logout failed';
    return res.status(500).json({ error: message });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });

    return res.status(200).json({ user });
  } catch (err) {
    const message = err && err.message ? err.message : 'Failed to fetch user';
    return res.status(500).json({ error: message });
  }
});

module.exports = router;

