const API_BASE = (import.meta.env.VITE_CHEFOX_API_URL || "").replace(/\/+$/, "");
export type ChefoxUser = { id: string; full_name: string; username: string; email: string; role: "user" | "admin"; created_at?: string };
export type ChefoxSession = { access_token: ""; user: { id: string; email: string; user_metadata: { username: string; full_name: string; role: string } } };

export function apiUrl(path: string) {
  if (!API_BASE) throw new Error("Chefox API URL is not configured. Set VITE_CHEFOX_API_URL in the frontend build environment.");
  return API_BASE + path;
}
// Authentication is held only in a Secure, HttpOnly, SameSite cookie set by
// the API. JavaScript never reads or persists session credentials.
export function setAccessToken(_token: string | null) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("chefox-auth-change"));
}
export function toSession(user: ChefoxUser): ChefoxSession {
  return { access_token: "", user: { id: user.id, email: user.email, user_metadata: { username: user.username, full_name: user.full_name, role: user.role } } };
}
export async function apiRequest<T>(path: string, options: RequestInit = {}, _authenticated = false): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(apiUrl(path), { ...options, headers, credentials: "include", cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed (" + response.status + ")");
  return body as T;
}
export async function loadCurrentUser() {
  try { return await apiRequest<{ user: ChefoxUser }>("/api/auth/me"); }
  catch { return null; }
}
export async function endApiSession() {
  try { await apiRequest<{ success: boolean }>("/api/auth/logout", { method: "POST" }); }
  finally { setAccessToken(null); }
}
