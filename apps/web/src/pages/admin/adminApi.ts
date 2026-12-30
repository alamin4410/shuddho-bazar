const TOKEN_KEY = "shuddho_admin_token";

export type AdminRole = "admin" | "manager" | "moderator" | "cashier";

export interface AdminUser {
  id: number;
  username: string;
  fullName: string;
  role: AdminRole;
  permissions: string[];
}

export interface StaffMember {
  id: number;
  username: string;
  fullName: string;
  role: AdminRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (data?.offline === true) {
    throw new Error("ব্যাকএন্ড API সার্ভারের সাথে সংযোগ পাওয়া যাচ্ছে না। অনুগ্রহ করে সার্ভার চালু আছে কিনা দেখুন।");
  }
  if (!res.ok) {
    if (
      res.status === 401 &&
      url !== "/api/admin/login" &&
      url !== "/api/admin/change-password" &&
      url !== "/api/admin/reset-orders"
    ) {
      setAdminToken(null);
      window.dispatchEvent(new CustomEvent("shuddho-admin-unauthorized"));
    }
    throw new Error(data?.error || data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const adminApi = {
  login: (username: string, password: string) =>
    adminFetch<{ ok: boolean; token: string; expiresAt: number; user: AdminUser }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  verify: () => adminFetch<{ ok: boolean; user: AdminUser }>("/api/admin/verify"),
  changePassword: (currentPassword: string, newPassword: string) =>
    adminFetch<{ ok: boolean; message: string }>("/api/admin/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  getStaff: () => adminFetch<StaffMember[]>("/api/admin/staff"),
  createStaff: (payload: { username: string; fullName: string; role: AdminRole; password: string; active?: boolean }) =>
    adminFetch<StaffMember>("/api/admin/staff", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateStaff: (
    id: number,
    payload: { fullName?: string; role?: AdminRole; active?: boolean; password?: string }
  ) =>
    adminFetch<StaffMember>(`/api/admin/staff/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteStaff: (id: number) =>
    adminFetch<{ ok: boolean; id: number }>(`/api/admin/staff/${id}`, {
      method: "DELETE",
    }),
  getAnalytics: () => adminFetch<any>("/api/admin/analytics"),
  getOrders: () => adminFetch<any[]>("/api/orders"),
  updateOrder: (id: string, payload: { status?: string; courier?: string; trackingCode?: string; estimatedDelivery?: string }) =>
    adminFetch<any>(`/api/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  createProduct: (payload: any) =>
    adminFetch<any>("/api/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id: number, payload: any) =>
    adminFetch<any>(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  patchProduct: (id: number, payload: any) =>
    adminFetch<any>(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProduct: (id: number) =>
    adminFetch<{ ok: boolean }>(`/api/products/${id}`, { method: "DELETE" }),
  saveCategory: (payload: any) =>
    adminFetch<any>("/api/admin/categories", { method: "POST", body: JSON.stringify(payload) }),
  patchCategory: (slug: string, payload: any) =>
    adminFetch<any>(`/api/admin/categories/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteCategory: (slug: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),
  getCoupons: () => adminFetch<any[]>("/api/admin/coupons"),
  saveCoupon: (payload: { code: string; type: "percent" | "free_shipping"; value: number }) =>
    adminFetch<any>("/api/admin/coupons", { method: "POST", body: JSON.stringify(payload) }),
  toggleCoupon: (code: string, active: boolean) =>
    adminFetch<any>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: JSON.stringify({ active }),
    }),
  deleteCoupon: (code: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: "DELETE",
    }),
  saveSetting: (key: string, value: any) =>
    adminFetch<{ ok: boolean; settings: any }>(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    }),
  getMedia: () => adminFetch<{ uploaded: any[]; builtin: any[] }>("/api/admin/media"),
  uploadImage: (filename: string, dataUrl: string) =>
    adminFetch<{ ok: boolean; url: string; filename: string }>("/api/admin/upload", {
      method: "POST",
      body: JSON.stringify({ filename, dataUrl }),
    }),
  getInbox: () => adminFetch<any[]>("/api/contact"),
  markInboxRead: (id: number, is_read: boolean) =>
    adminFetch<any>(`/api/contact/${id}`, { method: "PATCH", body: JSON.stringify({ is_read }) }),
  deleteInbox: (id: number) =>
    adminFetch<{ ok: boolean }>(`/api/contact/${id}`, { method: "DELETE" }),
  getReviews: () => adminFetch<any[]>("/api/admin/reviews"),
  addReview: (productId: number, payload: { author: string; location: string; rating: number; comment: string }) =>
    adminFetch<{ ok: boolean }>(`/api/products/${productId}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteReview: (productId: number, reviewId: number) =>
    adminFetch<{ ok: boolean }>(`/api/products/${productId}/reviews/${reviewId}`, {
      method: "DELETE",
    }),
  getBackup: () => adminFetch<any>("/api/admin/backup"),
  restoreBackup: (payload: any) =>
    adminFetch<{ ok: boolean }>("/api/admin/restore", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resetOrders: (payload: { confirmText: string; password: string }) =>
    adminFetch<{ ok: boolean; deletedOrders: number; message: string }>("/api/admin/reset-orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
