import type { Booking, CreateBookingData } from "../../entities/Booking";

export interface IBookingRepository {
  create(data: CreateBookingData): Promise<Booking>;
  findById(id: string): Promise<Booking | null>;
  findByUserId(userId: string): Promise<Booking[]>;
  findByEventId(eventId: string): Promise<Booking[]>;
  findAll(): Promise<Booking[]>;
  update(id: string, data: Partial<Omit<Booking, "id" | "userId" | "eventId" | "tickets" | "totalPrice" | "bookedAt">>): Promise<Booking | null>;
  /**
   * Atomically cancels a booking only when it is still CONFIRMED.
   * Returns null when the booking does not exist or was already cancelled.
   */
  cancelIfConfirmed(id: string, cancelledAt: Date): Promise<Booking | null>;
  clear(): Promise<void>;
}
