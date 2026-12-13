import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createDatabaseContext, createTestPrisma, resetDatabase, sampleEvent } from "./helpers";
import type { User } from "../../src/entities/User";

describe("Booking concurrency against PostgreSQL", () => {
  let prisma: PrismaClient;
  let repositories: ReturnType<typeof createDatabaseContext>;
  let users: User[];

  beforeAll(() => {
    prisma = createTestPrisma();
    repositories = createDatabaseContext(prisma);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    users = [];
    for (let i = 0; i < 6; i += 1) {
      users.push(
        await repositories.userRepository.create({
          name: `Concurrent User ${i}`,
          email: `concurrent-${i}@example.com`,
          passwordHash: "hash",
          role: "USER",
        })
      );
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("never oversells seats under concurrent booking requests", async () => {
    const event = await repositories.eventService.createEvent(sampleEvent({ totalSeats: 10 }));
    const results = await Promise.allSettled(
      users.map((user) =>
        repositories.bookingService.bookTickets({ userId: user.id, eventId: event.id, tickets: 3 })
      )
    );

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled.length).toBeLessThanOrEqual(3);
    expect(rejected.length).toBeGreaterThan(0);

    for (const result of rejected) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({ statusCode: 409 });
      }
    }

    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent).not.toBeNull();
    expect(storedEvent!.availableSeats).toBeGreaterThanOrEqual(0);
    expect(storedEvent!.availableSeats).toBe(10 - fulfilled.length * 3);

    const bookings = await repositories.bookingRepository.findAll();
    const confirmed = bookings.filter((booking) => booking.status === "CONFIRMED");
    expect(confirmed).toHaveLength(fulfilled.length);
    expect(confirmed.reduce((sum, booking) => sum + booking.tickets, 0)).toBeLessThanOrEqual(10);
  });

  it("restores seats exactly once under concurrent cancellation requests", async () => {
    const event = await repositories.eventService.createEvent(sampleEvent({ totalSeats: 10 }));
    const booking = await repositories.bookingService.bookTickets({
      userId: users[0]!.id,
      eventId: event.id,
      tickets: 2,
    });

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        repositories.bookingService.cancelBooking(booking.id, users[0]!.id)
      )
    );

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const result of rejected) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({ statusCode: 409 });
      }
    }

    const storedEvent = await repositories.eventRepository.findById(event.id);
    expect(storedEvent?.availableSeats).toBe(10);

    const storedBooking = await repositories.bookingRepository.findById(booking.id);
    expect(storedBooking?.status).toBe("CANCELLED");
  });
});
