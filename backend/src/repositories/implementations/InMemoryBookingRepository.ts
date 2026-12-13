import { randomUUID } from "crypto";
import type { IBookingRepository } from "../interfaces/IBookingRepository";
import type { Booking, CreateBookingData } from "../../entities/Booking";

export class InMemoryBookingRepository implements IBookingRepository {
  private readonly bookings = new Map<string, Booking>();

  async create(data: CreateBookingData): Promise<Booking> {
    const booking: Booking = {
      id: randomUUID(),
      userId: data.userId,
      eventId: data.eventId,
      tickets: data.tickets,
      totalPrice: data.totalPrice,
      status: data.status,
      bookedAt: data.bookedAt,
      cancelledAt: data.cancelledAt,
    };
    this.bookings.set(booking.id, booking);
    return { ...booking };
  }

  async findById(id: string): Promise<Booking | null> {
    const booking = this.bookings.get(id);
    return booking ? { ...booking } : null;
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values())
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime())
      .map((b) => ({ ...b }));
  }

  async findByEventId(eventId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values())
      .filter((b) => b.eventId === eventId)
      .map((b) => ({ ...b }));
  }

  async findAll(): Promise<Booking[]> {
    return Array.from(this.bookings.values()).map((b) => ({ ...b }));
  }

  async update(
    id: string,
    data: Partial<Omit<Booking, "id" | "userId" | "eventId" | "tickets" | "totalPrice" | "bookedAt">>
  ): Promise<Booking | null> {
    const existing = this.bookings.get(id);
    if (!existing) return null;
    const updated: Booking = {
      ...existing,
      ...data,
    };
    this.bookings.set(id, updated);
    return { ...updated };
  }

  async cancelIfConfirmed(id: string, cancelledAt: Date): Promise<Booking | null> {
    const existing = this.bookings.get(id);
    if (!existing || existing.status !== "CONFIRMED") return null;
    const updated: Booking = {
      ...existing,
      status: "CANCELLED",
      cancelledAt,
    };
    this.bookings.set(id, updated);
    return { ...updated };
  }

  async clear(): Promise<void> {
    this.bookings.clear();
  }
}
