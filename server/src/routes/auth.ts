import { Router } from "express";
import bcrypt from "bcryptjs";
import { User, publicUser } from "../models/User.js";
import { requireAuth, signToken, type AuthedRequest } from "../middleware/auth.js";

export const authRouter = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRouter.post("/register", async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== "string" || !name.trim()) return res.status(400).json({ error: "Name is required" });
  if (typeof email !== "string" || !EMAIL_RE.test(email)) return res.status(400).json({ error: "Valid email is required" });
  if (typeof password !== "string" || password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ error: "Email already registered" });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name: name.trim(), email, passwordHash });
  res.status(201).json({ token: signToken(String(user._id)), user: publicUser(user as any) });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") return res.status(400).json({ error: "Email and password are required" });
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, (user as any).passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  res.json({ token: signToken(String(user._id)), user: publicUser(user as any) });
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ error: "User not found" });
  res.json({ user: publicUser(user as any) });
});
