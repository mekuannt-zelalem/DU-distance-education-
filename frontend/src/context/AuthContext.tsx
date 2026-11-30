import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Role } from "../types";
import { fetchCurrentUser, requestToken, revokeToken, updateCurrentUser } from "../services/auth";
import { USE_REMOTE_API } from "../services/resource";

export type AuthUser = {
  name: string;
  email: string;
  role: Role;
  department?: string;
};

export type AuthContextValue = {
  user: AuthUser | null;
  role: Role | null;
  isAuthenticated: boolean;
  /** Instant role preview used by the public landing shortcuts. */
  signIn: (role: Role, email?: string, name?: string) => void;
  /** Credential login: hits the REST API when remote mode is on. */
  signInWithCredentials: (email: string, password: string, role: Role, name?: string) => Promise<void>;
  /** Update the signed-in user's profile (name/email). */
  updateProfile: (patch: { name?: string; email?: string; phone_number?: string }) => Promise<void>;
  signOut: () => void;
  setRole: (role: Role) => void;
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = "dudems.auth";

const defaultNames: Record<Role, string> = {
  "Super Admin": "Administrator",
  "Student": "Abel Tadesse",
  "Instructor": "Martha T.",
  "Registrar": "Registrar Office",
  "Department Head": "Department Head",
  "Finance Officer": "Finance Office",
  "Distance Education Coordinator": "Distance Education"
};

const demoDepartments: Partial<Record<Role, string>> = {
  Student: "Computer Science",
  Instructor: "Computer Science",
  "Department Head": "Computer Science"
};

const buildUser = (role: Role, email?: string, name?: string): AuthUser => ({
  role,
  email: email ?? "you@dudems.edu",
  name: name ?? defaultNames[role],
  department: demoDepartments[role]
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const stored = JSON.parse(raw) as AuthUser;
      return !USE_REMOTE_API && !stored.department
        ? { ...stored, department: demoDepartments[stored.role] }
        : stored;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(STORAGE_KEY);
  }, [user]);

  // A 401 from any API call clears the session so the route guard returns to sign-in.
  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.clear();
      setUser(null);
    };
    window.addEventListener("dudems:unauthorized", onUnauthorized);
    return () => window.removeEventListener("dudems:unauthorized", onUnauthorized);
  }, [queryClient]);

  // In remote mode the effective role must come from the signed-in server account.
  // This corrects a stale or previewed role left in local storage so it can never
  // hide role-gated controls (e.g. the Learning Center staff actions).
  useEffect(() => {
    if (!USE_REMOTE_API || !localStorage.getItem("dudems.token")) return;
    let cancelled = false;
    void fetchCurrentUser()
      .then(profile => {
        if (!cancelled && profile) setUser({ name: profile.name, email: profile.email, role: profile.role });
      })
      .catch(() => {
        // A 401 is already handled by the api interceptor, which clears the session.
      });
    return () => { cancelled = true; };
  }, []);

  const signIn = useCallback((role: Role, email?: string, name?: string) => {
    queryClient.clear();
    setUser(buildUser(role, email, name));
    localStorage.setItem("dudems.token", `demo-${role.toLowerCase().replace(/\s+/g, "-")}`);
  }, [queryClient]);

  const signInWithCredentials = useCallback(async (email: string, password: string, role: Role, name?: string) => {
    const session = await requestToken(email, password, role);
    queryClient.clear();
    localStorage.setItem("dudems.token", session.token);
    setUser(buildUser(session.role ?? role, email, name ?? session.name));
  }, [queryClient]);

  const signOut = useCallback(() => {
    queryClient.clear();
    setUser(null);
    localStorage.removeItem("dudems.token");
    void revokeToken();
  }, [queryClient]);

  const updateProfile = useCallback(async (patch: { name?: string; email?: string; phone_number?: string }) => {
    const updated = await updateCurrentUser(patch);
    setUser(previous => {
      if (!previous) return previous;
      if (updated) return { name: updated.name, email: updated.email, role: updated.role };
      return { ...previous, name: patch.name ?? previous.name, email: patch.email ?? previous.email };
    });
  }, []);

  const setRole = useCallback((role: Role) => {
    // The server owns the role in remote mode; the switcher is a preview-only control.
    if (USE_REMOTE_API) return;
    queryClient.clear();
    setUser(previous => ({
      ...(previous ?? buildUser(role)),
      role,
      department: demoDepartments[role]
    }));
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: user !== null,
      signIn,
      signInWithCredentials,
      updateProfile,
      signOut,
      setRole
    }),
    [user, signIn, signInWithCredentials, updateProfile, signOut, setRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
