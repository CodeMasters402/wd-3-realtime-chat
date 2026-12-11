import { useEffect, useState } from "react";
import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:4000";

export default function App() {
  const [health, setHealth] = useState("checking…");
  const [socketState, setSocketState] = useState("connecting…");

  useEffect(() => {
    fetch(`${SERVER_URL}/health`)
      .then((r) => r.json())
      .then((d) => setHealth(d.status))
      .catch(() => setHealth("unreachable"));

    const socket = io(SERVER_URL);
    socket.on("connect", () => setSocketState(`connected (${socket.id})`));
    socket.on("disconnect", () => setSocketState("disconnected"));
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
      <h1>WD-3 Real-Time Chat</h1>
      <p>Step 1 skeleton — auth, conversations and messaging arrive in steps 2–4.</p>
      <ul>
        <li>Server health: <strong>{health}</strong></li>
        <li>Socket.io: <strong>{socketState}</strong></li>
      </ul>
    </main>
  );
}
