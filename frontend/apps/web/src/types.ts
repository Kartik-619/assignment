export type Role = "USER" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE" | "OTHER";
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    dateTime: string;
    ticketPrice: number;
  } | null;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}
