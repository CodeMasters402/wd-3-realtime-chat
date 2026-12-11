import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { conversationsRouter } from "./routes/conversations.js";
import { uploadsRouter, UPLOAD_DIR } from "./routes/uploads.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "wd-3-realtime-chat-server", timestamp: new Date().toISOString() });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/conversations", conversationsRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/uploads", express.static(UPLOAD_DIR));

  return app;
}
