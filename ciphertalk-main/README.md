# CipherTalk (E2E Encrypted Chat)

CipherTalk is a full-stack, end-to-end encrypted chat app:
- Frontend: React + Tailwind + React Router + Socket.io-client + Axios
- Backend: Node + Express + Socket.io + Mongoose + JWT + bcryptjs
- Encryption: Browser-native WebCrypto (`window.crypto.subtle`) only (no external crypto libs)
- Database: MongoDB Atlas

## Folder Structure

- `client/` – React app (CRA + Tailwind)
- `server/` – Express + Socket.io + Mongoose
- `.env` files
  - `server/.env` – backend secrets + MongoDB connection
  - `client/.env` – frontend server URL

## Key Security Guarantees

- The private RSA key is stored only in the browser (`localStorage` key `ct_private_key`).
- The private key is never sent to the server:
  - No private key in any REST request/response
  - No private key in any Socket.io event payload
- Each message is end-to-end encrypted:
  - Encrypt content with a random AES-256-GCM key
  - Encrypt (wrap) that AES key twice using RSA-OAEP:
    - `encryptedKey` for the receiver (receiver can decrypt)
    - `senderEncryptedKey` for the sender (sender can also decrypt)

## Crypto Design (What’s Implemented)

Frontend crypto utilities live in `client/src/utils/cryptoUtils.js`.

### Key generation (RSA-OAEP 2048)
- `generateKeyPair()` generates:
  - RSA-OAEP public key (exported as `spki` base64 string)
  - RSA-OAEP private key (exported as `pkcs8` base64 string)
- The private key is stored locally:
  - `localStorage.setItem('ct_private_key', privateKeyBase64)`
- The public key is stored locally and also sent to the backend on registration:
  - `localStorage.setItem('ct_public_key', publicKeyBase64)`

### Encrypting a message (AES-GCM + RSA-OAEP)
- `encryptMessage(messageText, receiverPublicKeyBase64, senderPublicKeyBase64)`
  - Generates AES-GCM 256-bit key
  - Generates random 12-byte IV
  - Encrypts plaintext -> `encryptedContent` (base64)
  - Wraps the AES key:
    - receiver’s RSA public key -> `encryptedKey` (base64)
    - sender’s RSA public key -> `senderEncryptedKey` (base64)

### Decrypting a message (key selection rule)
- `decryptMessage(encryptedContent, encryptedKey, iv, privateKeyBase64)`
- In `client/src/components/Chat/ChatWindow.jsx`, decryption chooses which RSA-wrapped key to use:
  - If `message.sender._id === currentUser._id` -> use `message.senderEncryptedKey`
  - Else -> use `message.encryptedKey`

If decryption fails or keys are missing, the UI shows an “Encrypted message” lock state (no plaintext is revealed).

## Backend (Express + Socket.io)

Backend entry point: `server/server.js`

### Startup / Production Serving
When `NODE_ENV === 'production'`:
- `server/server.js` serves static files from `client/build`
- a catch-all route returns `client/build/index.html`

### Database / JWT / CORS
Backend env vars are loaded from `server/.env`.

Socket.io is configured with CORS using `CLIENT_URL`.

### Models
- `server/src/models/User.js`
  - username, email, hashed password
  - `publicKey` stores RSA-OAEP public key (base64 spki)
  - online state (`isOnline`, `lastSeen`)
  - contacts list (mutual)
  - `toJSON` strips `password`
- `server/src/models/Message.js`
  - sender, receiver
  - `roomId` (room key)
  - `encryptedContent`, `encryptedKey`, `senderEncryptedKey`, `iv`
  - `isRead/readAt`, `isDeleted/deletedAt`
  - `timestamp`
  - `getRoomId(userId1, userId2)` sorts IDs and concatenates with `_`
- `server/src/models/Room.js`
  - `roomId` unique
  - `participants` (2 users)
  - `lastMessage`, `lastActivity`
  - `unreadCount` map (userId -> count)

### Auth Middleware (JWT)
`server/src/middleware/auth.js`:
- Extracts `Authorization: Bearer <token>`
- Verifies with `JWT_SECRET`
- Sets `req.user = decoded payload`

### REST API
Routes:
- `server/src/routes/auth.js`
- `server/src/routes/users.js`
- `server/src/routes/messages.js`

Error format:
- On failure, routes respond with `{ "error": "message" }`

#### `POST /api/auth/register`
Body:
`{ username, email, password, publicKey }`
Response `201`:
`{ token, user: { _id, username, email, publicKey, avatar, isOnline, createdAt } }`

#### `POST /api/auth/login`
Body:
`{ email, password }`
Response `200`:
`{ token, user: { ... } }`

#### `POST /api/auth/logout`
Auth required
Response `200`:
`{ message: 'Logged out' }`

#### `GET /api/auth/me`
Auth required
Response `200`:
`{ user }`

#### `GET /api/users/search?q=...`
Auth required
Response `200` array:
`[{ _id, username, email, avatar, publicKey, isOnline }]`

#### `GET /api/users/:userId/publicKey`
Auth required
Response `200`:
`{ publicKey }`

#### `GET /api/users/contacts`
Auth required
Response `200`:
`{ contacts: [...] }`

#### `POST /api/users/contacts/:userId`
Auth required
Creates mutual contact relationship.
Response `200`:
`{ contacts: [...] }`

#### `DELETE /api/users/contacts/:userId`
Auth required
Removes contact relationship (both directions).

#### `GET /api/messages/:roomId`
Auth required + must be a participant of the roomId
Response `200`:
last 50 messages for room sorted ascending by timestamp.

#### `DELETE /api/messages/:messageId`
Auth required + must be sender
Response `200`:
`{ message: 'Message deleted' }`

### Socket.io Events
Implemented in `server/src/socket/socketHandler.js`.

Socket auth:
- Socket client must connect with `io(serverUrl, { auth: { token } })`

Direct user room:
- The socket joins `user_${userId}` on connect.

Key events:
- On connect:
  - Join `user_${userId}`
  - Set user `isOnline=true`
  - Broadcast `user_online` to all sockets
- `join_room (roomId)`:
  - socket joins `roomId`
  - marks messages for receiver as read
  - emits `messages_read` to the room
  - emits `message_read_ack` to relevant sender user rooms
- `send_message`:
  - creates a `Message` document
  - creates/updates `Room`
  - emits `receive_message` to receiver and sender user rooms
  - emits `room_updated` to both users
- `typing` / `stop_typing`:
  - emits `user_typing` / `user_stop_typing` to `user_${receiverId}`
- `message_read`:
  - updates read state
  - emits `message_read_ack` to `user_${senderId}`
- `delete_message`:
  - marks message as deleted
  - emits `message_deleted` to `roomId`
- On disconnect:
  - sets `isOnline=false` and broadcasts `user_offline`

## Frontend (React)

React entry: `client/src/index.js`
Routes: `client/src/App.jsx`

### Contexts
- `client/src/context/AuthContext.jsx`
  - Restores session via `GET /api/auth/me` when `ct_token` exists
  - `register()`:
    - generates RSA keypair
    - stores private key locally
    - stores public key locally
    - calls `POST /api/auth/register`
  - `login()`:
    - calls `POST /api/auth/login`
    - sets `noPrivateKey` if `ct_private_key` is missing
  - `logout()` clears token + clears stored keys
- `client/src/context/SocketContext.jsx`
  - connects socket only when authenticated
  - tracks `onlineUsers` (Set)
  - tracks `typingUsers` (Map)
  - typing indicators auto-clear after 2 seconds of inactivity

### Pages
- `client/src/components/Auth/Register.jsx`
  - dark themed form
  - password strength bar
  - generates encryption keys during register
- `client/src/components/Auth/Login.jsx`
  - warns if this device has no private key
- `client/src/components/Layout/ChatLayout.jsx`
  - sidebar + chat
  - responsive behavior: on mobile, shows sidebar OR chat

### Sidebar
- `client/src/components/Sidebar/Sidebar.jsx`
- `client/src/components/Sidebar/SearchUsers.jsx`
  - debounced search
  - adds contact and navigates to chat
- `client/src/components/Sidebar/ContactList.jsx`
  - shows “🔒 Encrypted” preview (never attempts decrypting here)
  - shows unread count badge
  - updates online dots via socket events

### Chat
- `client/src/components/Chat/ChatWindow.jsx`
  - fetches encrypted messages on `roomId` change
  - decrypts messages in the browser using the correct RSA-wrapped key
  - scrolls to bottom:
    - after initial load
    - when new messages arrive
  - listens for:
    - `receive_message`
    - `message_deleted`
    - `message_read_ack`
    - `messages_read`
  - typing indicator uses `typingUsers`
- `client/src/components/Chat/MessageBubble.jsx`
  - deleted state
  - encrypted message state (lock + label if decrypt failed)
  - read receipt for self (ticks)
- `client/src/components/Chat/MessageInput.jsx`
  - encrypts message text in browser
  - emits `send_message` via socket
  - emits typing events with debounce

## Setup (Local Development)

### 1) Install dependencies
From repo root:
```powershell
npm run install:all
```

### 2) Environment variables
Edit:
- `server/.env`
  - `MONGODB_URI` must start with `mongodb://` or `mongodb+srv://`
  - `JWT_SECRET` must be a real long random string
  - `CLIENT_URL` should match your frontend dev URL (`http://localhost:3000`)
- `client/.env`
  - `REACT_APP_SERVER_URL=http://localhost:5000`

### 3) Start backend + frontend
In separate terminals:
```powershell
# backend
npm run dev:server
```

```powershell
# frontend
npm run dev:client
```

### 4) Quick deployment check
Production build:
```powershell
npm run build
```
Backend serves `client/build` when `NODE_ENV=production`.

## Troubleshooting: “Invalid scheme” MongoDB error

If you see:
- “Invalid scheme, expected connection string to start with mongodb:// or mongodb+srv://”

That means `server/.env` still contains the placeholder or whitespace/incorrect value.
Verify `server/.env` on disk contains a real value like:
`mongodb+srv://<user>:<pass>@<cluster>/<db>?....`

Then restart the backend after saving the file.

## Restoring Encryption Keys (Import Private Key)

If you logged in on a new device and see:
- `⚠️ Cannot decrypt messages — no keys on this device`

Open the page:
- `/import-keys`

On the device where decryption works:
- Open any chat (while logged in)
- Click `Copy key` in the chat header (it copies your `ct_private_key` from localStorage)

On this new device:
- Paste the copied value into `/import-keys`

After import, your device will be able to decrypt incoming messages for that account.

