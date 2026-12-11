import "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 4000);
const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

const httpServer = createServer(createApp());
const io = new Server(httpServer, { cors: { origin: clientOrigin } });

io.on("connection", (socket) => {
  console.log(`socket connected: ${socket.id}`);
  socket.on("disconnect", () => console.log(`socket disconnected: ${socket.id}`));
});

httpServer.listen(port, () => {
  console.log(`wd-3 chat server listening on http://localhost:${port}`);
});
