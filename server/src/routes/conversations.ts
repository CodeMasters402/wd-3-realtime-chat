import { Router } from "express";
import mongoose from "mongoose";
import { Conversation } from "../models/Conversation.js";
import { Message, publicMessage } from "../models/Message.js";
import { User, publicUser } from "../models/User.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { convRoom, getIo, userRoom } from "../lib/realtime.js";

export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

async function serializeConversation(conv: any, meId: string) {
  const otherIds = conv.participants.map(String).filter((id: string) => id !== meId);
  const others = await User.find({ _id: { $in: otherIds } });
  const unread = await Message.countDocuments({
    conversation: conv._id, sender: { $ne: meId }, readBy: { $ne: meId },
  });
  return {
    id: String(conv._id),
    participants: others.map((u) => publicUser(u as any)),
    lastMessageAt: conv.lastMessageAt,
    lastMessagePreview: conv.lastMessagePreview,
    unreadCount: unread,
  };
}

async function memberConversation(id: string, meId: string) {
  if (!mongoose.isValidObjectId(id)) return null;
  const conv = await Conversation.findById(id);
  if (!conv || !conv.participants.map(String).includes(meId)) return null;
  return conv;
}

// My conversations, most recent first.
conversationsRouter.get("/", async (req: AuthedRequest, res) => {
  const convs = await Conversation.find({ participants: req.userId }).sort({ lastMessageAt: -1 });
  res.json({ conversations: await Promise.all(convs.map((c) => serializeConversation(c, req.userId!))) });
});

// Create (or return existing 1:1) conversation with another user.
conversationsRouter.post("/", async (req: AuthedRequest, res) => {
  const { userId } = req.body ?? {};
  if (typeof userId !== "string" || !mongoose.isValidObjectId(userId)) return res.status(400).json({ error: "userId is required" });
  if (userId === req.userId) return res.status(400).json({ error: "Cannot start a conversation with yourself" });
  const other = await User.findById(userId);
  if (!other) return res.status(404).json({ error: "User not found" });
  let conv = await Conversation.findOne({
    participants: { $all: [req.userId, userId], $size: 2 },
  });
  if (!conv) conv = await Conversation.create({ participants: [req.userId, userId] });
  res.status(201).json({ conversation: await serializeConversation(conv, req.userId!) });
});

// Message history with cursor pagination (?before=<ISO date>&limit=30).
conversationsRouter.get("/:id/messages", async (req: AuthedRequest, res) => {
  const conv = await memberConversation(String(req.params.id), req.userId!);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  const limit = Math.min(Math.max(Number(req.query.limit ?? 30) || 30, 1), 100);
  const filter: Record<string, unknown> = { conversation: conv._id };
  if (typeof req.query.before === "string" && !Number.isNaN(Date.parse(req.query.before))) {
    filter.createdAt = { $lt: new Date(req.query.before) };
  }
  const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(limit);
  res.json({ messages: messages.reverse().map(publicMessage) });
});

// Send a message (REST). Live delivery happens over Socket.io.
conversationsRouter.post("/:id/messages", async (req: AuthedRequest, res) => {
  const conv = await memberConversation(String(req.params.id), req.userId!);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  const { text, attachment } = req.body ?? {};
  const cleanText = typeof text === "string" ? text.trim() : "";
  if (!cleanText && !attachment) return res.status(400).json({ error: "Message text or attachment is required" });
  if (cleanText.length > 4000) return res.status(400).json({ error: "Message too long" });
  const message = await Message.create({
    conversation: conv._id, sender: req.userId, text: cleanText,
    attachment: attachment ?? null, readBy: [req.userId],
  });
  conv.lastMessageAt = new Date();
  conv.lastMessagePreview = cleanText ? cleanText.slice(0, 80) : `📎 ${attachment.name}`;
  await conv.save();
  const payload = publicMessage(message);
  const io = getIo();
  if (io) {
    io.to(convRoom(String(conv._id))).emit("message:new", payload);
    for (const pid of conv.participants.map(String)) {
      if (pid !== req.userId) io.to(userRoom(pid)).emit("conversation:updated", { conversationId: String(conv._id) });
    }
  }
  res.status(201).json({ message: payload });
});

// Mark all messages in a conversation as read by me (read receipts).
conversationsRouter.post("/:id/read", async (req: AuthedRequest, res) => {
  const conv = await memberConversation(String(req.params.id), req.userId!);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  await Message.updateMany(
    { conversation: conv._id, readBy: { $ne: req.userId } },
    { $addToSet: { readBy: req.userId } },
  );
  const io = getIo();
  if (io) io.to(convRoom(String(conv._id))).emit("messages:read", { conversationId: String(conv._id), readerId: req.userId });
  res.json({ ok: true });
});
