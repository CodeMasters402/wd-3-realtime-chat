export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:4000";

export interface User { id: string; name: string; email: string; avatarUrl: string }
export interface Attachment { url: string; name: string; mimeType: string; size: number }
export interface Message {
  id: string; conversationId: string; senderId: string; text: string;
  attachment: Attachment | null; readBy: string[]; createdAt: string;
}
export interface Conversation {
  id: string; participants: User[]; lastMessageAt: string;
  lastMessagePreview: string; unreadCount: number;
}

export async function api<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error ?? `Request failed (${res.status})`);
  return data as T;
}
