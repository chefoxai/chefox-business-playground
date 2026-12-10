const API_BASE = (import.meta.env.VITE_CHEFOX_API_URL || "").replace(/\/+$/, "");
const TOKEN_KEY = "chefox_access_token";
export type ChefoxUser = { id: string; full_name: string; username: string; email: string; role: "user" | "admin"; created_at?: string };
export type ChefoxSession = { access_token: string; user: { id: string; email: string; user_metadata: { username: string; full_name: string; role: string } } };

export function apiUrl(path: string) {
  if (!API_BASE) throw new Error("Chefox API URL is not configured. Set VITE_CHEFOX_API_URL in the frontend build environment.");
  return API_BASE + path;
}
export function getAccessToken() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(TOKEN_KEY) || "";
}
export function setAccessToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event("chefox-auth-change"));
}
export function toSession(user: ChefoxUser, accessToken: string): ChefoxSession {
  return { access_token: accessToken, user: { id: user.id, email: user.email, user_metadata: { username: user.username, full_name: user.full_name, role: user.role } } };
}
export async function apiRequest<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (authenticated) {
    const token = getAccessToken();
    if (!token) throw new Error("Please log in to continue");
    headers.set("Authorization", "Bearer " + token);
  }
  const response = await fetch(apiUrl(path), { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed (" + response.status + ")");
  return body as T;
}
export async function loadCurrentUser() {
  if (!getAccessToken()) return null;
  try { return await apiRequest<{ user: ChefoxUser }>("/api/auth/me", {}, true); }
  catch { setAccessToken(null); return null; }
}
