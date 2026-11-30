import type { Role } from "../types";
import { api } from "./api";
import { USE_REMOTE_API, wait } from "./resource";

export type TokenResponse = {
  token: string;
  role?: Role;
  name?: string;
};

/**
 * Exchange credentials for an access token.
 * When VITE_USE_REMOTE_API is enabled this posts to the REST API; otherwise it
 * returns a demo token so the prototype keeps working without a backend.
 */
export async function requestToken(email: string, password: string, role: Role): Promise<TokenResponse> {
  if (USE_REMOTE_API) {
    const { data } = await api.post<{ access: string; role?: Role; name?: string }>("/auth/token/", { email, password });
    return { token: data.access, role: data.role ?? role, name: data.name };
  }
  await wait(220);
  return { token: `demo-${role.toLowerCase().replace(/\s+/g, "-")}-${Date.now().toString(36)}`, role };
}

const ROLE_CODES: Record<Role, string> = {
  "Super Admin": "SUPER_ADMIN",
  "Distance Education Coordinator": "COORDINATOR",
  Registrar: "REGISTRAR",
  "Department Head": "DEPARTMENT_HEAD",
  Instructor: "INSTRUCTOR",
  Student: "STUDENT",
  "Finance Officer": "FINANCE"
};

/** Create a real account, then sign in. Only used when remote mode is on. */
export async function registerAccount(name: string, email: string, password: string, role?: Role): Promise<void> {
  await api.post("/auth/register/", { name, email, password, role: role ? ROLE_CODES[role] : undefined });
}

/** Best-effort token revocation when a user signs out. */
export async function revokeToken(): Promise<void> {
  if (USE_REMOTE_API) {
    try {
      await api.post("/auth/logout/");
    } catch {
      // Signing out locally must always succeed, even if the server call fails.
    }
    return;
  }
  await wait(60);
}

const ROLE_FROM_CODE: Record<string, Role> = Object.fromEntries(
  Object.entries(ROLE_CODES).map(([label, code]) => [code, label as Role])
) as Record<string, Role>;

export type ApiUser = {
  id?: number;
  name: string;
  email: string;
  role: string;
  roleDisplay?: string;
  phone_number?: string;
};

/** Normalise the API user payload into the UI role label. */
function mapApiUser(data: ApiUser): { name: string; email: string; role: Role; phone: string } {
  const role = (data.roleDisplay as Role) ?? ROLE_FROM_CODE[data.role] ?? "Student";
  return { name: data.name, email: data.email, role, phone: data.phone_number ?? "" };
}

/** Ask the server to email a password reset link. */
export async function requestPasswordReset(email: string): Promise<void> {
  if (!USE_REMOTE_API) { await wait(200); return; }
  await api.post("/auth/password-reset/", { email });
}

/** Complete a password reset using the uid/token from the emailed link. */
export async function confirmPasswordReset(uid: string, token: string, newPassword: string): Promise<void> {
  if (!USE_REMOTE_API) { await wait(200); return; }
  await api.post("/auth/password-reset/confirm/", { uid, token, new_password: newPassword });
}

/** Change the signed-in user's password. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  if (!USE_REMOTE_API) { await wait(200); return; }
  await api.post("/auth/change-password/", { current_password: currentPassword, new_password: newPassword });
}

/** Fetch the signed-in user's profile. */
export async function fetchCurrentUser(): Promise<{ name: string; email: string; role: Role; phone: string } | null> {
  if (!USE_REMOTE_API) return null;
  const { data } = await api.get<ApiUser>("/auth/me/");
  return mapApiUser(data);
}

/** Update the signed-in user's profile. */
export async function updateCurrentUser(patch: { name?: string; email?: string; phone_number?: string }): Promise<{ name: string; email: string; role: Role; phone: string } | null> {
  if (!USE_REMOTE_API) return null;
  const { data } = await api.patch<ApiUser>("/auth/me/", patch);
  return mapApiUser(data);
}
