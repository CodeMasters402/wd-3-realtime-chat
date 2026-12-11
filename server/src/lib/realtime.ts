import type { Server } from "socket.io";

// Set by index.ts once Socket.io is attached; routes emit through here.
let io: Server | null = null;
export function setIo(server: Server) { io = server; }
export function getIo(): Server | null { return io; }
export const userRoom = (userId: string) => `user:${userId}`;
export const convRoom = (conversationId: string) => `conv:${conversationId}`;
