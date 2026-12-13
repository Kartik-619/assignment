import type { IBookingRepository } from "../repositories/interfaces/IBookingRepository";
import type { IEventRepository } from "../repositories/interfaces/IEventRepository";
import type { IUserRepository } from "../repositories/interfaces/IUserRepository";
import type { Booking } from "../entities/Booking";
import type { IOperationCoordinator } from "../utils/operationCoordinator";
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
  InvalidTicketQuantityError,
  NotFoundError,
  UnauthorizedBookingAccessError,
  ValidationError,
} from "../errors/AppError";

export interface BookTicketsInput {
  userId: string;
  eventId: string;
  tickets: number;
}

export interface BookingDetails {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: Booking["status"];
  bookedAt: Date;
  cancelledAt: Date | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    dateTime: Date;
    ticketPrice: number;
  } | null;
}

export interface PaginatedBookings {
  items: BookingDetails[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventRepository: IEventRepository,
    private readonly userRepository: IUserRepository,
    private readonly coordinator: IOperationCoordinator
  ) {}

  async bookTickets(input: BookTicketsInput): Promise<Booking> {
    this.validateTickets(input.tickets);

    return this.coordinator.run(async () => {
      const user = await this.userRepository.findById(input.userId);
      if (!user) {
        throw new NotFoundError("User not found");
      }

      const event = await this.eventRepository.findById(input.eventId);
      if (!event) {
        throw new EventNotFoundError("Event not found");
      }

      const now = new Date();
      if (event.dateTime.getTime() <= now.getTime()) {
        throw new EventAlreadyStartedError("Cannot book tickets for an event that has already started");
      }

      if (event.availableSeats < input.tickets) {
        throw new InsufficientSeatsError("Not enough seats available");
      }

      const totalPrice = this.calculateTotalPrice(event.ticketPrice, input.tickets);

      const reservedEvent = await this.eventRepository.reserveSeats(event.id, input.tickets, now);
      if (!reservedEvent) {
        throw new InsufficientSeatsError("Not enough seats available");
      }

      try {
        const booking = await this.bookingRepository.create({
          userId: user.id,
          eventId: event.id,
          tickets: input.tickets,
          totalPrice,
          status: "CONFIRMED",
          bookedAt: now,
          cancelledAt: null,
        });
        return booking;
      } catch (err) {
        // Restore seats for in-memory repositories; the Prisma transaction also rolls back.
        await this.eventRepository.releaseSeats(event.id, input.tickets, now);
        throw err;
      }
    });
  }

  async getMyBookings(userId: string, page: number, limit: number): Promise<PaginatedBookings> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const all = await this.bookingRepository.findByUserId(userId);
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const pageItems = all.slice(start, start + limit);

    const items: BookingDetails[] = [];
    for (const booking of pageItems) {
      const event = await this.eventRepository.findById(booking.eventId);
      items.push(this.toDetails(booking, event));
    }

    return {
      items,
      pagination: { page, limit, total, totalPages },
    };
  }

  async cancelBooking(bookingId: string, userId: string): Promise<BookingDetails> {
    return this.coordinator.run(async () => {
      const booking = await this.bookingRepository.findById(bookingId);
      if (!booking) {
        throw new BookingNotFoundError("Booking not found");
      }

      if (booking.userId !== userId) {
        throw new UnauthorizedBookingAccessError("You can only cancel your own bookings");
      }

      if (booking.status === "CANCELLED") {
        throw new BookingAlreadyCancelledError("Booking is already cancelled");
      }

      const event = await this.eventRepository.findById(booking.eventId);
      if (!event) {
        throw new EventNotFoundError("Event not found");
      }

      const now = new Date();
      if (event.dateTime.getTime() <= now.getTime()) {
        throw new EventAlreadyStartedError("Cannot cancel a booking after the event has started");
      }

      const restoredSeats = event.availableSeats + booking.tickets;
      if (restoredSeats > event.totalSeats) {
        throw new ValidationError("Seat restoration would exceed total seat capacity");
      }

      const updatedEvent = await this.eventRepository.releaseSeats(event.id, booking.tickets, now);
      if (!updatedEvent) {
        throw new ValidationError("Seat restoration would exceed total seat capacity");
      }

      // Conditional on CONFIRMED status, preventing double cancellation under concurrency.
      const updatedBooking = await this.bookingRepository.cancelIfConfirmed(booking.id, now);
      if (!updatedBooking) {
        // Revert for in-memory repositories; the Prisma transaction rolls back on throw.
        await this.eventRepository.update(event.id, { availableSeats: event.availableSeats });
        throw new BookingAlreadyCancelledError("Booking is already cancelled");
      }
      return this.toDetails(updatedBooking, updatedEvent);
    });
  }

  private validateTickets(tickets: number): void {
    if (!Number.isInteger(tickets) || tickets <= 0) {
      throw new InvalidTicketQuantityError("Tickets must be a positive whole number");
    }
  }

  private calculateTotalPrice(ticketPrice: number, tickets: number): number {
    // ticketPrice is stored as number (may be decimal); keep cents-safe arithmetic.
    return Math.round(ticketPrice * tickets * 100) / 100;
  }

  private toDetails(booking: Booking, event: { id: string; eventCode: string; name: string; venue: string; dateTime: Date; ticketPrice: number } | null): BookingDetails {
    return {
      id: booking.id,
      userId: booking.userId,
      eventId: booking.eventId,
      tickets: booking.tickets,
      totalPrice: booking.totalPrice,
      status: booking.status,
      bookedAt: booking.bookedAt,
      cancelledAt: booking.cancelledAt,
      event: event
        ? {
            id: event.id,
            eventCode: event.eventCode,
            name: event.name,
            venue: event.venue,
            dateTime: event.dateTime,
            ticketPrice: event.ticketPrice,
          }
        : null,
    };
  }
}
