import type { IEventRepository } from "../repositories/interfaces/IEventRepository";
import type {
  Event,
  CreateEventData,
  EventSearchFilters,
  PaginationOptions,
  PaginatedResult,
  UpdateEventData,
} from "../entities/Event";
import { ConflictError, NotFoundError, ValidationError } from "../errors/AppError";

export interface CreateEventInput {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Event["category"];
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
}

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await this.eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError("Event code already exists");
    }

    const now = new Date();
    if (input.dateTime.getTime() <= now.getTime()) {
      throw new ValidationError("Event date must be in the future");
    }

    const data: CreateEventData = {
      ...input,
      eventCode: input.eventCode.trim(),
      name: input.name.trim(),
      description: input.description.trim(),
      venue: input.venue.trim(),
      availableSeats: input.totalSeats,
    };

    return this.eventRepository.create(data);
  }

  async getUpcomingEvents(pagination: PaginationOptions): Promise<PaginatedResult<Event>> {
    return this.eventRepository.findUpcoming(new Date(), pagination);
  }

  async searchEvents(
    filters: EventSearchFilters,
    pagination: PaginationOptions
  ): Promise<PaginatedResult<Event>> {
    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      throw new ValidationError("startDate must be before or equal to endDate");
    }
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ValidationError("minPrice must be less than or equal to maxPrice");
    }
    return this.eventRepository.search(filters, pagination, new Date());
  }

  async getEventById(id: string): Promise<Event> {
    const event = await this.eventRepository.findById(id);
    if (!event) throw new NotFoundError("Event not found");
    return event;
  }

  async updateEvent(id: string, input: UpdateEventData): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) throw new NotFoundError("Event not found");

    if (input.eventCode && input.eventCode.trim().toLowerCase() !== existing.eventCode.toLowerCase()) {
      const conflict = await this.eventRepository.findByEventCode(input.eventCode);
      if (conflict) throw new ConflictError("Event code already exists");
    }

    if (input.dateTime && input.dateTime.getTime() <= Date.now()) {
      throw new ValidationError("Event date must be in the future");
    }

    const nextTotalSeats = input.totalSeats ?? existing.totalSeats;
    const occupiedSeats = existing.totalSeats - existing.availableSeats;

    if (input.totalSeats !== undefined && input.totalSeats < occupiedSeats) {
      throw new ValidationError("totalSeats cannot be reduced below occupied seats");
    }

    let nextAvailableSeats = input.availableSeats ?? existing.availableSeats;
    if (input.totalSeats !== undefined && input.availableSeats === undefined) {
      // Adjust available seats by the delta to preserve occupancy.
      nextAvailableSeats = existing.availableSeats + (input.totalSeats - existing.totalSeats);
    }

    if (nextAvailableSeats < 0) {
      throw new ValidationError("availableSeats cannot be negative");
    }
    if (nextAvailableSeats > nextTotalSeats) {
      throw new ValidationError("availableSeats cannot exceed totalSeats");
    }

    const updateData: UpdateEventData = {
      ...input,
      ...(input.eventCode !== undefined ? { eventCode: input.eventCode.trim() } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.venue !== undefined ? { venue: input.venue.trim() } : {}),
      availableSeats: nextAvailableSeats,
      totalSeats: nextTotalSeats,
    };

    const updated = await this.eventRepository.update(id, updateData);
    if (!updated) throw new NotFoundError("Event not found");
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const deleted = await this.eventRepository.delete(id);
    if (!deleted) throw new NotFoundError("Event not found");
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) throw new NotFoundError("Event not found");
    if (!Number.isInteger(seats) || seats <= 0) {
      throw new ValidationError("Seats must be a positive whole number");
    }
    const updated = await this.eventRepository.update(id, {
      totalSeats: existing.totalSeats + seats,
      availableSeats: existing.availableSeats + seats,
    });
    if (!updated) throw new NotFoundError("Event not found");
    return updated;
  }
}
