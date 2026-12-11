import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { verifyToken } from "../middleware/auth.js";
import { Conversation } from "../models/Conversation.js";
import { convRoom, setIo, userRoom } from "./realtime.js";

// userId -> set of live socket ids (presence)
const online = new Map<string, Set<string>>();

export function attachSocket(httpServer: HttpServer, clientOrigin: string): Server {
  const io = new Server(httpServer, { cors: { origin: clientOrigin } });
  setIo(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error("Authentication required"));
    try {
      socket.data.userId = verifyToken(token);
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.data.userId as string;
    socket.join(userRoom(userId));
    if (!online.has(userId)) online.set(userId, new Set());
    online.get(userId)!.add(socket.id);
    io.emit("presence", { userId, online: true });
    socket.emit("presence:list", { onlineUserIds: [...online.keys()] });

    // Join rooms for all my conversations so message:new reaches me.
    const convs = await Conversation.find({ participants: userId }).select("_id");
    for (const c of convs) socket.join(convRoom(String(c._id)));

    socket.on("conversation:join", async (conversationId: string) => {
      const conv = await Conversation.findById(conversationId).catch(() => null);
      if (conv?.participants.map(String).includes(userId)) socket.join(convRoom(conversationId));
    });

    socket.on("typing", ({ conversationId, isTyping }: { conversationId: string; isTyping: boolean }) => {
      socket.to(convRoom(conversationId)).emit("typing", { conversationId, userId, isTyping });
    });

    socket.on("disconnect", () => {
      const set = online.get(userId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        online.delete(userId);
        io.emit("presence", { userId, online: false });
      }
    });
  });

  return io;
}
