import type {
  Event,
  CreateEventData,
  UpdateEventData,
  EventSearchFilters,
  PaginationOptions,
  PaginatedResult,
} from "../../entities/Event";

export interface IEventRepository {
  create(data: CreateEventData): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByEventCode(eventCode: string): Promise<Event | null>;
  findUpcoming(now: Date, pagination: PaginationOptions): Promise<PaginatedResult<Event>>;
  search(filters: EventSearchFilters, pagination: PaginationOptions, now?: Date): Promise<PaginatedResult<Event>>;
  update(id: string, data: UpdateEventData): Promise<Event | null>;
  delete(id: string): Promise<boolean>;
  /**
   * Atomically reserves seats for a future event.
   * Returns the updated event, or null when there are not enough seats
   * or the event has already started.
   */
  reserveSeats(id: string, tickets: number, now: Date): Promise<Event | null>;
  /**
   * Atomically restores seats for a future event, never exceeding totalSeats.
   * Returns the updated event, or null when the guard conditions fail.
   */
  releaseSeats(id: string, tickets: number, now: Date): Promise<Event | null>;
  clear(): Promise<void>;
}
