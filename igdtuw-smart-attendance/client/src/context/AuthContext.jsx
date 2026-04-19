import { createContext, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);

const storageKey = "igdtuw-auth";

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : { token: null, user: null };
  });

  const login = (payload) => {
    localStorage.setItem(storageKey, JSON.stringify(payload));
    setAuth(payload);
  };

  const logout = () => {
    localStorage.removeItem(storageKey);
    setAuth({ token: null, user: null });
  };

  const value = useMemo(
    () => ({ ...auth, isAuthenticated: Boolean(auth.token), login, logout }),
    [auth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
