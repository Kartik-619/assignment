import { randomUUID } from "crypto";
import type { IEventRepository } from "../interfaces/IEventRepository";
import type {
  Event,
  CreateEventData,
  UpdateEventData,
  EventSearchFilters,
  PaginationOptions,
  PaginatedResult,
} from "../../entities/Event";

export class InMemoryEventRepository implements IEventRepository {
  private readonly events = new Map<string, Event>();
  private readonly eventCodeIndex = new Map<string, string>();

  async create(data: CreateEventData): Promise<Event> {
    const now = new Date();
    const event: Event = {
      id: randomUUID(),
      ...data,
      eventCode: data.eventCode.trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.events.set(event.id, event);
    this.eventCodeIndex.set(this.normalizeCode(event.eventCode), event.id);
    return { ...event };
  }

  async findById(id: string): Promise<Event | null> {
    const event = this.events.get(id);
    return event ? { ...event } : null;
  }

  async findByEventCode(eventCode: string): Promise<Event | null> {
    const id = this.eventCodeIndex.get(this.normalizeCode(eventCode));
    if (!id) return null;
    return this.findById(id);
  }

  async findUpcoming(now: Date, pagination: PaginationOptions): Promise<PaginatedResult<Event>> {
    const items = Array.from(this.events.values())
      .filter((e) => e.dateTime.getTime() > now.getTime())
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
    return this.paginate(items, pagination);
  }

  async search(
    filters: EventSearchFilters,
    pagination: PaginationOptions,
    now: Date = new Date()
  ): Promise<PaginatedResult<Event>> {
    const name = filters.name?.toLowerCase();
    const venue = filters.venue?.toLowerCase();
    const items = Array.from(this.events.values())
      .filter((e) => e.dateTime.getTime() > now.getTime())
      .filter((e) => (name ? e.name.toLowerCase().includes(name) : true))
      .filter((e) => (venue ? e.venue.toLowerCase().includes(venue) : true))
      .filter((e) => (filters.category ? e.category === filters.category : true))
      .filter((e) => (filters.startDate ? e.dateTime >= filters.startDate : true))
      .filter((e) => (filters.endDate ? e.dateTime <= filters.endDate : true))
      .filter((e) => (filters.minPrice !== undefined ? e.ticketPrice >= filters.minPrice : true))
      .filter((e) => (filters.maxPrice !== undefined ? e.ticketPrice <= filters.maxPrice : true))
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
    return this.paginate(items, pagination);
  }

  async update(id: string, data: UpdateEventData): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing) return null;

    if (data.eventCode) {
      this.eventCodeIndex.delete(this.normalizeCode(existing.eventCode));
      this.eventCodeIndex.set(this.normalizeCode(data.eventCode), id);
    }

    const updated: Event = {
      ...existing,
      ...data,
      eventCode: (data.eventCode ?? existing.eventCode).trim(),
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return { ...updated };
  }

  async delete(id: string): Promise<boolean> {
    const existing = this.events.get(id);
    if (!existing) return false;
    this.events.delete(id);
    this.eventCodeIndex.delete(this.normalizeCode(existing.eventCode));
    return true;
  }

  async reserveSeats(id: string, tickets: number, now: Date): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing) return null;
    if (existing.dateTime.getTime() <= now.getTime()) return null;
    if (existing.availableSeats < tickets) return null;

    const updated: Event = {
      ...existing,
      availableSeats: existing.availableSeats - tickets,
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return { ...updated };
  }

  async releaseSeats(id: string, tickets: number, now: Date): Promise<Event | null> {
    const existing = this.events.get(id);
    if (!existing) return null;
    if (existing.dateTime.getTime() <= now.getTime()) return null;
    if (existing.availableSeats + tickets > existing.totalSeats) return null;

    const updated: Event = {
      ...existing,
      availableSeats: existing.availableSeats + tickets,
      updatedAt: new Date(),
    };
    this.events.set(id, updated);
    return { ...updated };
  }

  async clear(): Promise<void> {
    this.events.clear();
    this.eventCodeIndex.clear();
  }

  private paginate(items: Event[], pagination: PaginationOptions): PaginatedResult<Event> {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
    const start = (pagination.page - 1) * pagination.limit;
    const paged = items.slice(start, start + pagination.limit).map((e) => ({ ...e }));
    return {
      items: paged,
      pagination: { page: pagination.page, limit: pagination.limit, total, totalPages },
    };
  }

  private normalizeCode(code: string): string {
    return code.trim().toLowerCase();
  }
}
