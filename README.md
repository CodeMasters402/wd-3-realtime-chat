# WD-3 — Real-Time Chat App

A full-stack real-time chat application: React + Vite + TypeScript client, Node/Express + Socket.io server, MongoDB storage, JWT authentication and file uploads.

> **Status: Step 1 of 6 (skeleton).** The client and server run and talk to each other (health check + live Socket.io connection). Auth, conversations, messaging and uploads are **planned** — see the roadmap below. Nothing below is claimed as built until it is.

## Business problem

Teams and communities expect messaging that feels instant: messages appear the moment they are sent, you can see who is online and who is typing, and history is there when you come back. Building that well means combining a normal REST API (accounts, history, uploads) with a persistent real-time channel (live delivery, presence, typing) — the exact split this project demonstrates end to end.

## Architecture

```
┌────────────────────────────┐        REST (auth, history, uploads)
│  client/                   │ ─────────────────────────────────────┐
│  React + Vite + TypeScript │                                      ▼
│  socket.io-client          │        ┌──────────────────────────────────┐
│                            │ ◄────► │  server/                         │
└────────────────────────────┘  WS    │  Express + Socket.io (TypeScript)│
         live messages,               │  JWT auth (planned, step 2)      │
         typing, presence             └───────────────┬──────────────────┘
                                                      ▼
                                              MongoDB (step 3+)
                                     local / in-memory in dev, Atlas in prod
```

TypeScript on both sides keeps the message/user shapes consistent across the wire and catches contract mistakes at build time instead of runtime.

## Tech stack

| Layer | Choice |
|---|---|
| Client | React 19, Vite, TypeScript, socket.io-client |
| Server | Node.js, Express, Socket.io, TypeScript (tsx in dev) |
| Database | MongoDB — local/in-memory for development, MongoDB Atlas for deployment (step 3+) |
| Auth | JWT, hashed passwords (step 2) |
| Tests | Vitest + Supertest (server) |

## Setup

Requirements: Node.js 20+.

```bash
# server (terminal 1)
cd server
cp .env.example .env   # adjust values; never commit .env
npm install
npm run dev            # http://localhost:4000/health

# client (terminal 2)
cd client
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

From the repo root: `npm run dev:server`, `npm run dev:client`, `npm run build`, `npm test`.

## Roadmap

1. ✅ **Skeleton** — client + server scaffolded, `/health` endpoint, Socket.io connected, tests.
2. ⏳ **Auth** — register/login, JWT, hashed passwords, protected routes.
3. ⏳ **Conversations & history API** — users, conversations, message history in MongoDB.
4. ⏳ **Real-time messaging** — live delivery, typing indicators, online presence, read receipts.
5. ⏳ **File uploads** — image/file sharing in chat.
6. ⏳ **Polish & deploy** — UI pass, more tests, screenshots, live deployment, portfolio case study.

## What I would improve next

_To be written honestly once the core features land (step 6) — likely candidates: Redis adapter for multi-instance Socket.io, message pagination/virtualisation, and end-to-end tests._
