import express from "express";
import cors from "cors";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "wd-3-realtime-chat-server", timestamp: new Date().toISOString() });
  });

  return app;
}
