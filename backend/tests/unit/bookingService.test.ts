import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryBookingRepository } from "../../src/repositories/implementations/InMemoryBookingRepository";
import { InMemoryEventRepository } from "../../src/repositories/implementations/InMemoryEventRepository";
import { InMemoryUserRepository } from "../../src/repositories/implementations/InMemoryUserRepository";
import { InMemoryOperationCoordinator } from "../../src/utils/operationCoordinator";
import { BookingService } from "../../src/services/BookingService";

function future(days = 5) {
  return new Date(Date.now() + days * 86400000);
}

describe("BookingService (unit)", () => {
  let bookingRepo: InMemoryBookingRepository;
  let eventRepo: InMemoryEventRepository;
  let userRepo: InMemoryUserRepository;
  let service: BookingService;
  let userId: string;
  let eventId: string;

  beforeEach(async () => {
    bookingRepo = new InMemoryBookingRepository();
    eventRepo = new InMemoryEventRepository();
    userRepo = new InMemoryUserRepository();
    service = new BookingService(bookingRepo, eventRepo, userRepo, new InMemoryOperationCoordinator());

    const user = await userRepo.create({ name: "U", email: "u@example.com", passwordHash: "hash", role: "USER" });
    userId = user.id;
    const event = await eventRepo.create({
      eventCode: "E1",
      name: "Event",
      description: "d",
      venue: "v",
      category: "CONCERT",
      dateTime: future(5),
      ticketPrice: 25,
      totalSeats: 10,
      availableSeats: 10,
    });
    eventId = event.id;
  });

  it("books tickets successfully and decreases seats", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 2 });
    expect(booking.status).toBe("CONFIRMED");
    expect(booking.tickets).toBe(2);
    expect(booking.totalPrice).toBe(50);
    expect(booking.cancelledAt).toBeNull();
    const event = await eventRepo.findById(eventId);
    expect(event?.availableSeats).toBe(8);
  });

  it("preserves historical price when event price changes later", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 2 });
    await eventRepo.update(eventId, { ticketPrice: 999 });
    const stored = await bookingRepo.findById(booking.id);
    expect(stored?.totalPrice).toBe(50);
  });

  it("rejects booking for nonexistent event", async () => {
    await expect(service.bookTickets({ userId, eventId: "missing", tickets: 1 })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects booking for nonexistent user", async () => {
    await expect(service.bookTickets({ userId: "missing", eventId, tickets: 1 })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects booking for past event", async () => {
    await eventRepo.update(eventId, { dateTime: new Date(Date.now() - 1000) });
    await expect(service.bookTickets({ userId, eventId, tickets: 1 })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects invalid ticket quantities", async () => {
    for (const tickets of [0, -1, 1.2]) {
      await expect(service.bookTickets({ userId, eventId, tickets })).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  it("rejects booking more seats than available and does not mutate state", async () => {
    await expect(service.bookTickets({ userId, eventId, tickets: 11 })).rejects.toMatchObject({ statusCode: 409 });
    const event = await eventRepo.findById(eventId);
    expect(event?.availableSeats).toBe(10);
    expect((await bookingRepo.findAll()).length).toBe(0);
  });

  it("prevents concurrent oversell", async () => {
    // only 5 seats
    await eventRepo.update(eventId, { totalSeats: 5, availableSeats: 5 });
    const user2 = await userRepo.create({ name: "U2", email: "u2@example.com", passwordHash: "h", role: "USER" });
    const results = await Promise.allSettled([
      service.bookTickets({ userId, eventId, tickets: 4 }),
      service.bookTickets({ userId: user2.id, eventId, tickets: 4 }),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const event = await eventRepo.findById(eventId);
    expect(event?.availableSeats).toBe(1);
    const bookings = await bookingRepo.findAll();
    expect(bookings.filter((b) => b.status === "CONFIRMED")).toHaveLength(1);
  });

  it("cancels booking and restores seats", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 3 });
    const cancelled = await service.cancelBooking(booking.id, userId);
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);
    const event = await eventRepo.findById(eventId);
    expect(event?.availableSeats).toBe(10);
  });

  it("rejects cancellation by another user", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 1 });
    const other = await userRepo.create({ name: "O", email: "o@example.com", passwordHash: "h", role: "USER" });
    await expect(service.cancelBooking(booking.id, other.id)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects double cancellation", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 1 });
    await service.cancelBooking(booking.id, userId);
    await expect(service.cancelBooking(booking.id, userId)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects cancellation after event start and does not mutate state", async () => {
    const booking = await service.bookTickets({ userId, eventId, tickets: 2 });
    await eventRepo.update(eventId, { dateTime: new Date(Date.now() - 1000) });
    await expect(service.cancelBooking(booking.id, userId)).rejects.toMatchObject({ statusCode: 409 });
    const stored = await bookingRepo.findById(booking.id);
    expect(stored?.status).toBe("CONFIRMED");
    const event = await eventRepo.findById(eventId);
    expect(event?.availableSeats).toBe(8);
  });

  it("never restores seats beyond totalSeats", async () => {
    // simulate inconsistent state: availableSeats already at total (should not happen, but guard)
    const booking = await service.bookTickets({ userId, eventId, tickets: 2 });
    // manually corrupt to simulate overfull
    await eventRepo.update(eventId, { availableSeats: 10 });
    await expect(service.cancelBooking(booking.id, userId)).rejects.toMatchObject({ statusCode: 400 });
    const stored = await bookingRepo.findById(booking.id);
    expect(stored?.status).toBe("CONFIRMED");
  });
});
