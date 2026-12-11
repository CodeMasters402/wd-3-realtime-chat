import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { io, type Socket } from "socket.io-client";
import { api, SERVER_URL, type Conversation, type Message, type User } from "../api";
import { useAuth } from "../context/AuthContext";

export default function ChatPage() {
  const { user, token, logout } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [socketState, setSocketState] = useState("connecting…");
  const socketRef = useRef<Socket | null>(null);
  const activeRef = useRef<string | null>(null);
  activeRef.current = activeId;
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    const d = await api<{ conversations: Conversation[] }>("/api/conversations", token);
    setConversations(d.conversations);
  }, [token]);

  const openConversation = useCallback(async (id: string) => {
    setActiveId(id);
    const d = await api<{ messages: Message[] }>(`/api/conversations/${id}/messages?limit=50`, token);
    setMessages(d.messages);
    await api(`/api/conversations/${id}/read`, token, { method: "POST" });
    socketRef.current?.emit("conversation:join", id);
    loadConversations();
  }, [token, loadConversations]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    const socket = io(SERVER_URL, { auth: { token } });
    socketRef.current = socket;
    socket.on("connect", () => setSocketState("connected"));
    socket.on("disconnect", () => setSocketState("disconnected"));
    socket.on("presence:list", (d: { onlineUserIds: string[] }) => setOnline(new Set(d.onlineUserIds)));
    socket.on("presence", (d: { userId: string; online: boolean }) =>
      setOnline((prev) => { const n = new Set(prev); d.online ? n.add(d.userId) : n.delete(d.userId); return n; }));
    socket.on("message:new", (msg: Message) => {
      if (msg.conversationId === activeRef.current) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        api(`/api/conversations/${msg.conversationId}/read`, token, { method: "POST" }).catch(() => {});
      }
      loadConversations();
    });
    socket.on("conversation:updated", () => loadConversations());
    socket.on("typing", (d: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (d.conversationId === activeRef.current) setTypingUser(d.isTyping ? d.userId : null);
    });
    socket.on("messages:read", (d: { conversationId: string; readerId: string }) => {
      if (d.conversationId === activeRef.current) {
        setMessages((prev) => prev.map((m) =>
          m.readBy.includes(d.readerId) ? m : { ...m, readBy: [...m.readBy, d.readerId] }));
      }
    });
    return () => { socket.disconnect(); };
  }, [token, loadConversations]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function searchUsers(q: string) {
    setSearch(q);
    if (!q.trim()) { setResults([]); return; }
    const d = await api<{ users: User[] }>(`/api/users?q=${encodeURIComponent(q)}`, token);
    setResults(d.users);
  }

  async function startChat(other: User) {
    const d = await api<{ conversation: Conversation }>("/api/conversations", token, {
      method: "POST", body: JSON.stringify({ userId: other.id }),
    });
    setSearch(""); setResults([]);
    await loadConversations();
    openConversation(d.conversation.id);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    const body = text.trim();
    setText("");
    socketRef.current?.emit("typing", { conversationId: activeId, isTyping: false });
    const d = await api<{ message: Message }>(`/api/conversations/${activeId}/messages`, token, {
      method: "POST", body: JSON.stringify({ text: body }),
    });
    setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
    loadConversations();
  }

  async function attach(file: File) {
    if (!activeId) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${SERVER_URL}/api/uploads`, {
      method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form,
    });
    const data = await res.json();
    if (!res.ok) { alert(data.error ?? "Upload failed"); return; }
    const d = await api<{ message: Message }>(`/api/conversations/${activeId}/messages`, token, {
      method: "POST", body: JSON.stringify({ text: "", attachment: data.attachment }),
    });
    setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
    loadConversations();
  }

  const active = conversations.find((c) => c.id === activeId);
  const other = active?.participants[0];

  return (
    <div className="chat-layout">
      <aside className="sidebar">
        <header>
          <strong>{user?.name}</strong>
          <span className="muted"> · socket {socketState}</span>
          <button className="link" onClick={logout}>Log out</button>
        </header>
        <input placeholder="Search users to chat…" value={search} onChange={(e) => searchUsers(e.target.value)} />
        {results.map((u) => (
          <button key={u.id} className="conv" onClick={() => startChat(u)}>
            {u.name} <span className="muted">{u.email}</span>
          </button>
        ))}
        <h3>Conversations</h3>
        {conversations.length === 0 && <p className="muted">None yet — search for a user above.</p>}
        {conversations.map((c) => (
          <button key={c.id} className={`conv ${c.id === activeId ? "active" : ""}`}
            onClick={() => openConversation(c.id)}>
            <span className={`dot ${online.has(c.participants[0]?.id) ? "on" : ""}`} />
            {c.participants[0]?.name ?? "Unknown"}
            {c.unreadCount > 0 && <span className="badge">{c.unreadCount}</span>}
            <div className="muted preview">{c.lastMessagePreview}</div>
          </button>
        ))}
      </aside>
      <section className="chat-main">
        {!active ? (
          <p className="muted center">Pick a conversation, or search for a user to start one.</p>
        ) : (
          <>
            <header className="chat-head">
              <span className={`dot ${online.has(other?.id ?? "") ? "on" : ""}`} />
              <strong>{other?.name}</strong>
              <span className="muted">{online.has(other?.id ?? "") ? "online" : "offline"}</span>
              {typingUser && <span className="muted">typing…</span>}
            </header>
            <div className="messages">
              {messages.map((m) => {
                const mine = m.senderId === user?.id;
                const read = mine && other ? m.readBy.includes(other.id) : false;
                return (
                  <div key={m.id} className={`bubble ${mine ? "mine" : ""}`}>
                    {m.attachment && (m.attachment.mimeType.startsWith("image/")
                      ? <img src={`${SERVER_URL}${m.attachment.url}`} alt={m.attachment.name} />
                      : <a href={`${SERVER_URL}${m.attachment.url}`} target="_blank" rel="noreferrer">📎 {m.attachment.name}</a>)}
                    {m.text && <div>{m.text}</div>}
                    <div className="meta">
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      {mine && (read ? " ·✓✓ read" : " ·✓ sent")}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            <form className="composer" onSubmit={send}>
              <label className="attach" title="Attach image/file (max 5MB)">
                📎
                <input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain"
                  onChange={(e) => e.target.files?.[0] && attach(e.target.files[0])} />
              </label>
              <input placeholder="Type a message…" value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  socketRef.current?.emit("typing", { conversationId: activeId, isTyping: e.target.value.length > 0 });
                }} />
              <button>Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
