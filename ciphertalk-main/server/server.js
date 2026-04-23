const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { Server } = require('socket.io');

const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/users');
const messageRoutes = require('./src/routes/messages');
const { socketHandler } = require('./src/socket/socketHandler');

// Always load the server's own .env, regardless of the current working directory.
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const server = http.createServer(app);

const corsOrigin = process.env.CLIENT_URL || true;

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    credentials: true
  }
});

socketHandler(io);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: corsOrigin,
    credentials: true
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Serve React build in production
if (process.env.NODE_ENV === 'production') {
  const clientBuildPath = path.join(__dirname, '../client/build');
  app.use(express.static(clientBuildPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientBuildPath, 'index.html'));
  });
}

// Generic error handler (routes should return { error } already)
app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

const startServer = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) throw new Error('MONGODB_URI is missing');
    if (mongoUri.includes('REPLACE_WITH_YOUR_MONGODB_ATLAS_URI')) {
      throw new Error('MONGODB_URI still contains the placeholder value. Update server/.env and restart.');
    }
    if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
      throw new Error('Invalid MONGODB_URI format. It must start with mongodb:// or mongodb+srv://');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    // eslint-disable-next-line no-console
    console.log('MongoDB connected');
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('MongoDB connection error:', err);
    process.exit(1);
  }

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`CipherTalk server running on port ${PORT}`);
  });
};

startServer();

