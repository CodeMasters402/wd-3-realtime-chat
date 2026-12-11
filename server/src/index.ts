import "dotenv/config";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDb } from "./lib/db.js";
import { attachSocket } from "./lib/socket.js";

const port = Number(process.env.PORT ?? 4000);
const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

const dbMode = await connectDb();
const httpServer = createServer(createApp());
attachSocket(httpServer, clientOrigin);

httpServer.listen(port, () => {
  console.log(`wd-3 chat server listening on http://localhost:${port} (db: ${dbMode})`);
});
