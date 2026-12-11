export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  console.warn("WARNING: JWT_SECRET not set — using insecure dev fallback. Set JWT_SECRET in server/.env");
  return "dev-only-insecure-secret-change-me";
}
