const BASE_URL = import.meta.env.VITE_API_URL || "";

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getToken(): string | null {
  return localStorage.getItem("token");
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.message || "Request failed", res.status, data.error, data.details);
  }
  return data as T;
}

export const authApi = {
  register: (body: { name: string; email: string; password: string }) =>
    api<{ success: boolean; data: import("./types").User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    api<{ success: boolean; data: import("./types").AuthResponse }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

export const eventsApi = {
  list: (params: Record<string, string | number | undefined> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") q.set(k, String(v));
    });
    const qs = q.toString();
    return api<import("./types").ApiResponse<import("./types").Event[]>>(
      `/api/events${qs ? `?${qs}` : ""}`
    );
  },
  search: (params: Record<string, string | number | undefined> = {}) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") q.set(k, String(v));
    });
    const qs = q.toString();
    return api<import("./types").ApiResponse<import("./types").Event[]>>(
      `/api/events/search${qs ? `?${qs}` : ""}`
    );
  },
  get: (id: string) =>
    api<import("./types").ApiResponse<import("./types").Event>>(`/api/events/${id}`),
  create: (body: Partial<import("./types").Event>) =>
    api<import("./types").ApiResponse<import("./types").Event>>("/api/events", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  update: (id: string, body: Partial<import("./types").Event>) =>
    api<import("./types").ApiResponse<import("./types").Event>>(`/api/events/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  remove: (id: string) =>
    api<{ success: boolean }>(`/api/events/${id}`, { method: "DELETE" }),
  addSeats: (id: string, seats: number) =>
    api<import("./types").ApiResponse<import("./types").Event>>(`/api/events/${id}/add-seats`, {
      method: "POST",
      body: JSON.stringify({ seats }),
    }),
};

export const bookingsApi = {
  book: (eventId: string, tickets: number) =>
    api<import("./types").ApiResponse<import("./types").Booking>>(`/api/events/${eventId}/book`, {
      method: "POST",
      body: JSON.stringify({ tickets }),
    }),
  mine: (page = 1, limit = 10) =>
    api<import("./types").ApiResponse<import("./types").Booking[]>>(
      `/api/bookings/me?page=${page}&limit=${limit}`
    ),
  cancel: (bookingId: string) =>
    api<import("./types").ApiResponse<import("./types").Booking>>(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
    }),
};
