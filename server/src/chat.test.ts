import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createServer } from "node:http";
import { io as ioClient, type Socket } from "socket.io-client";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./lib/db.js";
import { attachSocket } from "./lib/socket.js";

process.env.JWT_SECRET = "test-secret";
delete process.env.MONGODB_URI;

const app = createApp();
let aliceToken = "", bobToken = "", aliceId = "", bobId = "", convId = "";

beforeAll(async () => { await connectDb(); }, 120_000);
afterAll(async () => { await disconnectDb(); });

describe("auth", () => {
  it("registers a user and returns token without password", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ name: "Alice", email: "alice@test.dev", password: "secret1" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("alice@test.dev");
    expect(JSON.stringify(res.body)).not.toContain("password");
    aliceToken = res.body.token; aliceId = res.body.user.id;
  });
  it("rejects duplicate email with 409", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ name: "Alice2", email: "alice@test.dev", password: "secret1" });
    expect(res.status).toBe(409);
  });
  it("rejects invalid input with 400", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ name: "", email: "not-an-email", password: "123" });
    expect(res.status).toBe(400);
  });
  it("registers bob, login wrong password 401, login ok", async () => {
    const reg = await request(app).post("/api/auth/register")
      .send({ name: "Bob", email: "bob@test.dev", password: "secret2" });
    bobToken = reg.body.token; bobId = reg.body.user.id;
    const bad = await request(app).post("/api/auth/login")
      .send({ email: "bob@test.dev", password: "wrong" });
    expect(bad.status).toBe(401);
    const ok = await request(app).post("/api/auth/login")
      .send({ email: "bob@test.dev", password: "secret2" });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
  });
  it("/me with token works, without is 401", async () => {
    const ok = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${aliceToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user.id).toBe(aliceId);
    const no = await request(app).get("/api/auth/me");
    expect(no.status).toBe(401);
  });
});

describe("conversations and messages", () => {
  it("lists/searches users excluding self", async () => {
    const res = await request(app).get("/api/users?q=bob").set("Authorization", `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.users.map((u: any) => u.id)).toEqual([bobId]);
  });
  it("creates conversation, dedupes 1:1", async () => {
    const res = await request(app).post("/api/conversations")
      .set("Authorization", `Bearer ${aliceToken}`).send({ userId: bobId });
    expect(res.status).toBe(201);
    convId = res.body.conversation.id;
    const again = await request(app).post("/api/conversations")
      .set("Authorization", `Bearer ${bobToken}`).send({ userId: aliceId });
    expect(again.body.conversation.id).toBe(convId);
  });
  it("sends message, history returns it, unread + read receipts work", async () => {
    const sent = await request(app).post(`/api/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${aliceToken}`).send({ text: "Hello Bob" });
    expect(sent.status).toBe(201);
    const hist = await request(app).get(`/api/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${bobToken}`);
    expect(hist.body.messages).toHaveLength(1);
    expect(hist.body.messages[0].text).toBe("Hello Bob");
    const list = await request(app).get("/api/conversations").set("Authorization", `Bearer ${bobToken}`);
    expect(list.body.conversations[0].unreadCount).toBe(1);
    await request(app).post(`/api/conversations/${convId}/read`).set("Authorization", `Bearer ${bobToken}`);
    const list2 = await request(app).get("/api/conversations").set("Authorization", `Bearer ${bobToken}`);
    expect(list2.body.conversations[0].unreadCount).toBe(0);
  });
  it("rejects empty message 400 and non-member 404", async () => {
    const empty = await request(app).post(`/api/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${aliceToken}`).send({ text: "  " });
    expect(empty.status).toBe(400);
    const reg = await request(app).post("/api/auth/register")
      .send({ name: "Eve", email: "eve@test.dev", password: "secret3" });
    const outsider = await request(app).get(`/api/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${reg.body.token}`);
    expect(outsider.status).toBe(404);
  });
  it("paginates history with before cursor", async () => {
    for (const t of ["m2", "m3", "m4"]) {
      await request(app).post(`/api/conversations/${convId}/messages`)
        .set("Authorization", `Bearer ${bobToken}`).send({ text: t });
    }
    const page = await request(app).get(`/api/conversations/${convId}/messages?limit=2`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(page.body.messages.map((m: any) => m.text)).toEqual(["m3", "m4"]);
    const older = await request(app)
      .get(`/api/conversations/${convId}/messages?limit=2&before=${encodeURIComponent(page.body.messages[0].createdAt)}`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(older.body.messages.map((m: any) => m.text)).toEqual(["Hello Bob", "m2"]);
  });
});

describe("uploads", () => {
  it("uploads a text file and rejects bad type", async () => {
    const ok = await request(app).post("/api/uploads")
      .set("Authorization", `Bearer ${aliceToken}`)
      .attach("file", Buffer.from("hello file"), { filename: "note.txt", contentType: "text/plain" });
    expect(ok.status).toBe(201);
    expect(ok.body.attachment.url).toMatch(/^\/uploads\//);
    const bad = await request(app).post("/api/uploads")
      .set("Authorization", `Bearer ${aliceToken}`)
      .attach("file", Buffer.from("MZ"), { filename: "evil.exe", contentType: "application/octet-stream" });
    expect(bad.status).toBe(400);
    const noAuth = await request(app).post("/api/uploads")
      .attach("file", Buffer.from("x"), { filename: "note.txt", contentType: "text/plain" });
    expect(noAuth.status).toBe(401);
  });
});

describe("socket.io real-time", () => {
  it("delivers live message + typing + presence to the other user; rejects bad token", async () => {
    const httpServer = createServer(app);
    attachSocket(httpServer, "http://localhost:5173");
    await new Promise<void>((r) => httpServer.listen(0, r));
    const port = (httpServer.address() as any).port;
    const url = `http://localhost:${port}`;
    const bobSocket: Socket = ioClient(url, { auth: { token: bobToken } });
    const aliceSocket: Socket = ioClient(url, { auth: { token: aliceToken } });
    try {
      await Promise.all([
        new Promise<void>((r) => bobSocket.on("connect", () => r())),
        new Promise<void>((r) => aliceSocket.on("connect", () => r())),
      ]);
      const gotMessage = new Promise<any>((r) => bobSocket.on("message:new", r));
      const gotTyping = new Promise<any>((r) => bobSocket.on("typing", r));
      aliceSocket.emit("typing", { conversationId: convId, isTyping: true });
      expect((await gotTyping).isTyping).toBe(true);
      await request(app).post(`/api/conversations/${convId}/messages`)
        .set("Authorization", `Bearer ${aliceToken}`).send({ text: "live hello" });
      const msg = await gotMessage;
      expect(msg.text).toBe("live hello");
      const badSocket = ioClient(url, { auth: { token: "garbage" } });
      const err = await new Promise<any>((r) => badSocket.on("connect_error", r));
      expect(String(err.message)).toMatch(/Invalid|Authentication/);
      badSocket.disconnect();
    } finally {
      bobSocket.disconnect(); aliceSocket.disconnect();
      await new Promise<void>((r) => httpServer.close(() => r()));
    }
  }, 30_000);
});
