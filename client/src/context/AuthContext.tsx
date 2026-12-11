import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type User } from "../api";

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("wd3_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    api<{ user: User }>("/api/auth/me", token)
      .then((d) => setUser(d.user))
      .catch(() => { setToken(null); localStorage.removeItem("wd3_token"); })
      .finally(() => setLoading(false));
  }, [token]);

  const save = (t: string, u: User) => {
    localStorage.setItem("wd3_token", t);
    setToken(t); setUser(u);
  };
  const login = async (email: string, password: string) => {
    const d = await api<{ token: string; user: User }>("/api/auth/login", null, {
      method: "POST", body: JSON.stringify({ email, password }),
    });
    save(d.token, d.user);
  };
  const register = async (name: string, email: string, password: string) => {
    const d = await api<{ token: string; user: User }>("/api/auth/register", null, {
      method: "POST", body: JSON.stringify({ name, email, password }),
    });
    save(d.token, d.user);
  };
  const logout = () => {
    localStorage.removeItem("wd3_token");
    setToken(null); setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
