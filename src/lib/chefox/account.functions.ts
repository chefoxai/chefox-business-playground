import { apiRequest } from "@/lib/chefox/api";
type PurchaseInput = { planId: string; billingCycle: "monthly" | "yearly"; paymentMethod: "bkash" | "nagad"; senderNumber: string; transactionId: string };
export async function getAccountOverview() { return apiRequest<any>("/api/account/overview", {}, true); }
export async function submitPurchase({ data }: { data: PurchaseInput }) {
  return apiRequest<{ success: boolean; subscription: { id: string; status: string; amount_bdt: number } }>("/api/subscriptions", { method: "POST", body: JSON.stringify(data) }, true);
}
export async function signInWithIdentifier({ data }: { data: { identifier: string; password: string } }) {
  return apiRequest<{ user: any }>("/api/auth/login", { method: "POST", body: JSON.stringify(data) });
}
export async function signUpAccount(data: { fullName: string; username: string; email: string; password: string; termsAccepted: boolean }) {
  return apiRequest<{ verificationRequired: boolean; email: string; message: string }>("/api/auth/signup", { method: "POST", body: JSON.stringify(data) });
}
export async function getAdminOverview() { return apiRequest<any>("/api/admin/overview", {}, true); }
export async function reviewSubscription({ data }: { data: { id: string; status: "active" | "rejected"; adminNote?: string } }) {
  return apiRequest("/api/admin/subscriptions/" + encodeURIComponent(data.id), { method: "PATCH", body: JSON.stringify(data) }, true);
}
export async function updatePageAutomation({ data }: { data: { id: string; status: "connected" | "automation_active" | "paused" } }) {
  return apiRequest("/api/admin/pages/" + encodeURIComponent(data.id), { method: "PATCH", body: JSON.stringify(data) }, true);
}
export async function startFacebookConnection(): Promise<{ url: string }> {
  return apiRequest<{ url: string }>("/api/facebook/connect", { method: "POST" }, true);
}

export async function disconnectFacebookPage(pageId: string) {
  return apiRequest<{ success: boolean }>("/api/facebook/pages/" + encodeURIComponent(pageId), { method: "DELETE" }, true);
}

export async function retryFacebookPageWebhook(pageId: string) {
  return apiRequest<{ success: boolean }>("/api/facebook/pages/" + encodeURIComponent(pageId) + "/resubscribe", { method: "POST" }, true);
}

export async function requestPasswordReset(email: string) {
  return apiRequest<{ success: boolean; message: string }>("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
export async function resetPassword(token: string, password: string) {
  return apiRequest<{ success: boolean; message: string }>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function updateSupportRequest(id: string, status: "open" | "in_progress" | "resolved") {
  return apiRequest<{ request: { id:string; status:string } }>("/api/admin/support/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify({ status }),
  }, true);
}

export async function resendVerification(email: string) {
  return apiRequest<{ success: boolean; message: string }>("/api/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
export async function verifyEmail(token: string) {
  return apiRequest<{ success: boolean; message: string }>("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export async function deleteCustomerAccount(password: string) {
  return apiRequest<{ success: boolean; message: string }>("/api/auth/delete-account", {
    method: "POST",
    body: JSON.stringify({ password }),
  }, true);
}
