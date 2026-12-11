import { Router } from "express";
import { User, publicUser } from "../models/User.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

// List/search other users to start a conversation with.
usersRouter.get("/", async (req: AuthedRequest, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const filter: Record<string, unknown> = { _id: { $ne: req.userId } };
  if (q) filter.$or = [{ name: new RegExp(q, "i") }, { email: new RegExp(q, "i") }];
  const users = await User.find(filter).limit(50).sort({ name: 1 });
  res.json({ users: users.map((u) => publicUser(u as any)) });
});
