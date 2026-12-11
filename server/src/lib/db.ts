import mongoose from "mongoose";

let memoryServer: { stop: () => Promise<boolean> } | null = null;

export async function connectDb(): Promise<string> {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    await mongoose.connect(uri);
    return "mongodb (MONGODB_URI)";
  }
  // Dev/test fallback: ephemeral in-memory MongoDB, no Atlas account needed.
  // Data is lost on restart. Set MONGODB_URI for persistent storage.
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const mem = await MongoMemoryServer.create();
  memoryServer = mem;
  await mongoose.connect(mem.getUri());
  console.warn("WARNING: MONGODB_URI not set — using in-memory MongoDB (data lost on restart)");
  return "in-memory mongodb (dev fallback)";
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = null;
}
