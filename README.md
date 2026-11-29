# CodeTogether — Real-Time Collaborative Coding Platform

CodeTogether is a full-stack MERN real-time collaborative IDE where developers can create or join shared coding rooms, edit multi-file workspaces simultaneously with conflict-free Yjs CRDT synchronization, communicate via integrated chat, persist snapshots to MongoDB, and optionally execute code through Judge0.

---

## Architecture Overview

- **Frontend (`client/`)**: React + Vite + Tailwind CSS + React Router, integrating **Monaco Editor** (`@monaco-editor/react` + bundled `monaco-editor`) with **`y-monaco`** and **`y-protocols/awareness`** for real-time collaborative editing and live remote cursors/selections.
- **Backend (`server/`)**: Node.js + Express.js + Mongoose + Socket.IO + Yjs.
  - **REST APIs** handle authentication (JWT + `bcrypt`), room management, workspace snapshots, chat history, and Judge0 code execution proxying.
  - **Socket.IO** handles authenticated real-time channels, room membership enforcement, Yjs CRDT state synchronization (`yjs-sync`, `yjs-update`), cursor awareness (`awareness-update`), live participant presence, and room chat.
  - **Persistence**: Active rooms maintain an in-memory `Y.Doc` that auto-saves debounced snapshots (`Buffer`) + extracted file contents to MongoDB `Workspace` documents and flushes immediately on manual save or when the last user leaves.

---

## Project Structure

```text
CodeTogether/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   └── workspace/       # RoomHeader, FileExplorer, CodeEditorPane, RightSidebar, OutputConsole, RoomSettingsModal
│   │   ├── context/             # AuthContext
│   │   ├── hooks/               # useCollaboration (Yjs + Awareness + Socket.IO)
│   │   ├── layouts/             # AuthLayout
│   │   ├── pages/               # LoginPage, RegisterPage, DashboardPage, RoomPage
│   │   ├── services/            # Axios client & Socket.IO factory
│   │   ├── utils/               # Language metadata & formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/              # env.js, db.js
│   │   ├── controllers/         # authController, roomController, workspaceController, executionController
│   │   ├── middleware/          # auth.js, validate.js, rateLimiter.js, errorHandler.js
│   │   ├── models/              # User, Room, Workspace, ChatMessage
│   │   ├── routes/              # authRoutes, roomRoutes, executionRoutes
│   │   ├── services/            # authService, roomService, workspaceService, collaborationService, executionService
│   │   ├── sockets/             # socketHandler.js
│   │   ├── utils/               # AppError, asyncHandler, roomCode, starterTemplates, validators
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                   # Node test runner + Supertest + Socket.IO client integration tests
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

---

## Setup & Installation

### 1. Prerequisites
- Node.js `v20+` (tested on `v24.19.0`)
- MongoDB Atlas cluster or local MongoDB instance
- *(Optional)* Judge0 RapidAPI key or self-hosted Judge0 instance for remote code execution

### 2. Configure Environment Variables

Copy the example environment files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster>.mongodb.net/codetogether?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d

# Optional Judge0 Configuration
JUDGE0_API_URL=https://ce.judge0.com
JUDGE0_API_KEY=
JUDGE0_API_HOST=judge0-ce.p.rapidapi.com

# Optional Google Gemini AI Configuration
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
```

Edit `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 3. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 4. Run in Development

Start the backend server:
```bash
cd server
npm run dev
```

Start the frontend Vite dev server in a second terminal:
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

### 5. Run Tests & Production Build

Backend API, authorization, Socket.IO collaboration, and persistence tests:
```bash
cd server
npm test
```

Frontend production build:
```bash
cd client
npm run build
```

---

## MongoDB Models

### `User`
| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Required, 2–60 chars |
| `email` | String | Required, unique, lowercase |
| `passwordHash` | String | `bcrypt` hash, excluded from queries by default |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose timestamps |

### `Room`
| Field | Type | Notes |
| --- | --- | --- |
| `roomCode` | String | Unique 8-character uppercase invite code |
| `title` | String | Required, 2–80 chars |
| `owner` | ObjectId (`User`) | Room creator with owner permissions |
| `members` | Array | `{ user: ObjectId, role: 'owner' \| 'editor', joinedAt, lastAccessedAt }` |
| `language` | String | `'javascript' \| 'typescript' \| 'python' \| 'cpp' \| 'java'` |
| `visibility` | String | `'public' \| 'private'` |
| `createdAt` / `updatedAt` | Date | Indexed for dashboard recents & public discovery |

### `Workspace`
| Field | Type | Notes |
| --- | --- | --- |
| `roomId` | ObjectId (`Room`) | Unique reference to room |
| `files` | Array | `{ id, name, language, content, updatedAt }` |
| `activeFile` | String | Active file ID |
| `snapshot` | Buffer | Binary Yjs CRDT state (`Y.encodeStateAsUpdate`) |
| `updatedAt` | Date | Last saved timestamp |

### `ChatMessage`
| Field | Type | Notes |
| --- | --- | --- |
| `roomId` | ObjectId (`Room`) | Indexed with `createdAt` |
| `sender` | ObjectId (`User`) | Reference to sender |
| `message` | String | 1–2000 chars |
| `createdAt` | Date | Message timestamp |

---

## REST API Reference

All protected routes require `Authorization: Bearer <jwt>`.

### Authentication
- `POST /api/auth/register` — Register a new user (`name`, `email`, `password`).
- `POST /api/auth/login` — Authenticate user and issue JWT (`email`, `password`).
- `GET /api/auth/me` — Return the authenticated user's profile.

### Rooms
- `POST /api/rooms` — Create a new room + initial workspace (`title`, `language`, `visibility`).
- `GET /api/rooms` — List `myRooms` and discoverable `publicRooms`.
- `GET /api/rooms/:roomId` — Fetch room details by MongoDB ID or `roomCode` (enforces private room membership).
- `POST /api/rooms/:roomId/join` — Join a public room or join a private room using its `roomCode`.
- `PATCH /api/rooms/:roomId` — Update room settings (owner only).
- `POST /api/rooms/:roomId/leave` — Leave a room (non-owner members).
- `DELETE /api/rooms/:roomId/members/:userId` — Remove a participant (owner only).
- `DELETE /api/rooms/:roomId` — Delete room, workspace, and messages (owner only).
- `GET /api/rooms/:roomId/messages` — Retrieve persisted room chat history (members only).

### Workspace
- `GET /api/rooms/:roomId/workspace` — Fetch saved (or live) workspace files and Yjs snapshot (members only).
- `PUT /api/rooms/:roomId/workspace` — Persist workspace files, active file, and snapshot (members only).

### Code Execution (Optional Judge0)
- `GET /api/execute/status` — Check whether Judge0 credentials are configured on the server.
- `POST /api/execute` — Execute `javascript`, `typescript`, `python`, `cpp`, `c`, or `java` via Judge0 (`language`, `code`, `stdin`, optional `roomId`). Returns `503 EXECUTION_NOT_CONFIGURED` when credentials are absent.

### AI Code Translation (Optional Google Gemini)
- `GET /api/ai/status` — Check whether `GEMINI_API_KEY` is configured on the server.
- `POST /api/ai/convert` — Translate active file code across supported languages (`sourceLanguage`, `targetLanguage`, `code`, optional `roomId`) using Google Gemini (`@google/genai`) while preserving program logic and I/O behavior. Returns `503 TRANSLATION_NOT_CONFIGURED` when `GEMINI_API_KEY` is not set.

---

## Socket.IO Events

Connections authenticate during the handshake via `socket.handshake.auth.token` (JWT).

### Client → Server
- `join-room` `{ roomId }` — Validates room membership, subscribes socket to room channel, triggers `yjs-sync` and `participants-updated`.
- `leave-room` `{ roomId }` — Leaves room channel, cleans up awareness cursors, and persists workspace if room becomes empty.
- `yjs-update` `{ roomId, update }` — Applies base64-encoded Yjs update to the room's `Y.Doc` and broadcasts to other room sockets.
- `awareness-update` `{ roomId, update, activeFileName }` — Broadcasts cursor/selection awareness and updates active file presence.
- `chat-message` `{ roomId, message }` — Validates membership, saves to `ChatMessage`, and broadcasts to room.
- `save-workspace` `{ roomId, activeFile }` — Persists live `Y.Doc` files + binary snapshot to MongoDB immediately.

### Server → Client
- `yjs-sync` `{ roomId, state, activeFile }` — Initial full CRDT state synchronization.
- `yjs-update` `{ roomId, update }` — Incremental CRDT update from another collaborator.
- `awareness-update` `{ roomId, update }` — Remote collaborator cursor/selection state.
- `participants-updated` `{ participants }` — Updated list of online users in the room.
- `user-joined` / `user-left` `{ userId, name, timestamp }` — Presence notifications.
- `chat-message` `{ _id, roomId, sender, message, createdAt }` — Delivered chat message.
- `workspace-saved` `{ savedAt, savedBy }` — Confirmation that snapshot was persisted.
- `room-kicked` `{ roomId, reason }` / `room-deleted` `{ roomId }` — Moderation/lifecycle notifications.

