# WD-3 — Real-Time Chat App

A full-stack real-time chat application: React + Vite + TypeScript client, Node/Express + Socket.io server, MongoDB storage, JWT authentication, live messaging with typing indicators, online presence, read receipts and file uploads.

![Chat screen](docs/screenshots/02-chat.png)
![Login screen](docs/screenshots/01-login.png)

## Business problem

Teams and communities expect messaging that feels instant: messages appear the moment they are sent, you can see who is online and who is typing, and history is there when you come back. Building that well means combining a normal REST API (accounts, history, uploads) with a persistent real-time channel (live delivery, presence, typing) — the exact split this project demonstrates end to end.

## Features

- **Auth** — register/login, bcrypt-hashed passwords, JWT (7-day), protected routes, `/api/auth/me`.
- **Conversations** — user search, 1:1 conversations (deduplicated), unread counts, last-message preview.
- **Message history** — cursor pagination (`?before=<ISO>&limit=30`).
- **Real-time** — authenticated Socket.io (JWT in handshake), live message delivery, typing indicators, online presence, read receipts (✓ sent / ✓✓ read).
- **File uploads** — image/file attachments in chat, 5MB limit, type allowlist (png/jpg/gif/webp/pdf/txt), served statically.
- **Zero-config dev database** — with no `MONGODB_URI` set, the server runs on ephemeral in-memory MongoDB, so the whole app (and the test suite) runs anywhere with no Atlas account. Set `MONGODB_URI` for persistent local/Atlas storage.

## Architecture

```
┌────────────────────────────┐        REST (auth, history, uploads)
│  client/                   │ ─────────────────────────────────────┐
│  React + Vite + TypeScript │                                      ▼
│  socket.io-client          │        ┌──────────────────────────────────┐
│                            │ ◄────► │  server/                         │
└────────────────────────────┘  WS    │  Express + Socket.io (TypeScript)│
         live messages,               │  JWT auth, bcrypt, multer uploads│
         typing, presence             └───────────────┬──────────────────┘
                                                      ▼
                                              MongoDB via Mongoose
                                     in-memory in dev, Atlas in prod
```

TypeScript on both sides keeps the message/user shapes consistent across the wire and catches contract mistakes at build time instead of runtime.

## Tech stack

| Layer | Choice |
|---|---|
| Client | React 19, Vite, TypeScript, socket.io-client |
| Server | Node.js, Express 5, Socket.io, TypeScript (tsx in dev) |
| Database | MongoDB via Mongoose — in-memory fallback for dev/tests, Atlas for deployment |
| Auth | JWT, bcryptjs password hashing |
| Uploads | multer, local disk (swap storage engine for S3/Cloudinary in prod) |
| Tests | Vitest + Supertest + socket.io-client (13 tests) |

## Setup

Requirements: Node.js 20+.

```bash
# server (terminal 1)
cd server
cp .env.example .env   # set JWT_SECRET; MONGODB_URI optional (in-memory if unset)
npm install
npm run dev            # http://localhost:4000/health

# client (terminal 2)
cd client
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

From the repo root: `npm run dev:server`, `npm run dev:client`, `npm run build`, `npm test`.

**Try it:** register two users (use two browsers or a private window for the second), search for the other user, start a conversation and message back and forth — delivery, typing, presence and read ticks update live. Attach an image with the 📎 button.

## Key results

- 13/13 automated tests passing: auth (register, duplicate 409, wrong password 401, `/me`), user search, conversation dedupe, message history + pagination, unread/read receipts, upload accept/reject, and live Socket.io delivery + typing with bad-token rejection.
- Client and server TypeScript builds pass clean.
- Live two-user smoke test verified end to end (register → conversation → live delivery → history).

## Roadmap

1. ✅ **Skeleton** — client + server scaffolded, `/health`, Socket.io connected.
2. ✅ **Auth** — register/login, JWT, hashed passwords, protected routes.
3. ✅ **Conversations & history API** — user search, conversations, paginated history in MongoDB.
4. ✅ **Real-time messaging** — live delivery, typing, presence, read receipts.
5. ✅ **File uploads** — image/file sharing with limits.
6. ✅ **Polish** — UI, tests, screenshots, this README. ⏳ Live deployment pending a MongoDB Atlas account + host.

## What I would improve next

- Deploy with MongoDB Atlas + a hosted server (Render/Railway) and the client on Vercel.
- Redis adapter for multi-instance Socket.io, and presence stored outside process memory.
- Cloud object storage (S3/Cloudinary) instead of local disk for uploads.
- Group conversations, message editing/deletion, and end-to-end tests (Playwright).
