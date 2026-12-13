export type EventCategory = "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE" | "OTHER";

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  description?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: Date;
  ticketPrice?: number;
  totalSeats?: number;
  availableSeats?: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface PaginationOptions {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
