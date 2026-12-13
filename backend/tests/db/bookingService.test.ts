import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  createDatabaseContext,
  createTestPrisma,
  resetDatabase,
  sampleEvent,
} from "./helpers";
import type { User } from "../../src/entities/User";
import type { Event } from "../../src/entities/Event";

describe("BookingService with Prisma repositories (PostgreSQL)", () => {
  let prisma: PrismaClient;
  let repositories: ReturnType<typeof createDatabaseContext>;
  let userA: User;
  let userB: User;
  let event: Event;

  beforeAll(() => {
    prisma = createTestPrisma();
    repositories = createDatabaseContext(prisma);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    userA = await repositories.userRepository.create({
      name: "User A",
      email: "a@example.com",
      passwordHash: "hash",
      role: "USER",
    });
    userB = await repositories.userRepository.create({
      name: "User B",
      email: "b@example.com",
      passwordHash: "hash",
      role: "USER",
    });
    event = await repositories.eventService.createEvent(sampleEvent({ totalSeats: 10 }));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("books tickets and decreases available seats", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 2,
    });

    expect(booking.status).toBe("CONFIRMED");
    expect(booking.totalPrice).toBe(100);
    expect(booking.cancelledAt).toBeNull();

    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent?.availableSeats).toBe(8);
  });

  it("preserves the booking price after the event price changes", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 2,
    });
    await repositories.eventRepository.update(event.id, { ticketPrice: 999 });

    const storedBooking = await repositories.bookingRepository.findById(booking.id);
    expect(storedBooking?.totalPrice).toBe(100);
  });

  it("rejects insufficient seats without mutating state", async () => {
    await expect(
      repositories.bookingService.bookTickets({ userId: userA.id, eventId: event.id, tickets: 11 })
    ).rejects.toMatchObject({ statusCode: 409 });

    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent?.availableSeats).toBe(10);
    expect(await repositories.bookingRepository.findAll()).toHaveLength(0);
  });

  it("returns only the requested user's bookings", async () => {
    await repositories.bookingService.bookTickets({ userId: userA.id, eventId: event.id, tickets: 2 });
    await repositories.bookingService.bookTickets({ userId: userB.id, eventId: event.id, tickets: 1 });

    const result = await repositories.bookingService.getMyBookings(userA.id, 1, 10);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.userId).toBe(userA.id);
    expect(result.items[0]?.event?.name).toBe("Database Test Event");
  });

  it("cancels a booking and restores seats", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 3,
    });

    const cancelled = await repositories.bookingService.cancelBooking(booking.id, userA.id);
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);

    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent?.availableSeats).toBe(10);
  });

  it("rejects double cancellation", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 1,
    });
    await repositories.bookingService.cancelBooking(booking.id, userA.id);

    await expect(
      repositories.bookingService.cancelBooking(booking.id, userA.id)
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects cancellation by another user", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 1,
    });

    await expect(
      repositories.bookingService.cancelBooking(booking.id, userB.id)
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects booking and cancellation after the event has started", async () => {
    const booking = await repositories.bookingService.bookTickets({
      userId: userA.id,
      eventId: event.id,
      tickets: 2,
    });
    await repositories.eventRepository.update(event.id, { dateTime: new Date(Date.now() - 60_000) });

    await expect(
      repositories.bookingService.bookTickets({ userId: userB.id, eventId: event.id, tickets: 1 })
    ).rejects.toMatchObject({ statusCode: 409 });

    await expect(
      repositories.bookingService.cancelBooking(booking.id, userA.id)
    ).rejects.toMatchObject({ statusCode: 409 });

    const storedBooking = await repositories.bookingRepository.findById(booking.id);
    expect(storedBooking?.status).toBe("CONFIRMED");
    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent?.availableSeats).toBe(8);
  });
});
