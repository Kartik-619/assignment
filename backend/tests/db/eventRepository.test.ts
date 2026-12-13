import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createDatabaseContext, createTestPrisma, resetDatabase, sampleEvent, futureDate } from "./helpers";

describe("PrismaEventRepository (PostgreSQL)", () => {
  let prisma: PrismaClient;
  let repositories: ReturnType<typeof createDatabaseContext>;

  beforeAll(() => {
    prisma = createTestPrisma();
    repositories = createDatabaseContext(prisma);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("creates and retrieves an event", async () => {
    const event = await repositories.eventService.createEvent(sampleEvent());
    expect(event.availableSeats).toBe(100);
    expect(await repositories.eventRepository.findById(event.id)).toMatchObject({ id: event.id });
  });

  it("rejects duplicate event codes", async () => {
    await repositories.eventService.createEvent(sampleEvent());
    await expect(
      repositories.eventService.createEvent(sampleEvent({ name: "Another Event" }))
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("searches events by name, category, date, and price", async () => {
    await repositories.eventService.createEvent(sampleEvent());
    await repositories.eventService.createEvent(
      sampleEvent({
        eventCode: "DB-EVT-002",
        name: "Database Conference",
        venue: "Convention Center",
        category: "CONFERENCE",
        dateTime: futureDate(10),
        ticketPrice: 150,
      })
    );

    const byName = await repositories.eventService.searchEvents({ name: "conference" }, { page: 1, limit: 10 });
    expect(byName.items).toHaveLength(1);
    expect(byName.items[0]?.eventCode).toBe("DB-EVT-002");

    const byCategory = await repositories.eventService.searchEvents(
      { category: "CONFERENCE" },
      { page: 1, limit: 10 }
    );
    expect(byCategory.items).toHaveLength(1);

    const byDate = await repositories.eventService.searchEvents(
      { startDate: futureDate(7), endDate: futureDate(12) },
      { page: 1, limit: 10 }
    );
    expect(byDate.items).toHaveLength(1);

    const byPrice = await repositories.eventService.searchEvents(
      { minPrice: 100, maxPrice: 200 },
      { page: 1, limit: 10 }
    );
    expect(byPrice.items).toHaveLength(1);
  });

  it("updates and deletes an event", async () => {
    const event = await repositories.eventService.createEvent(sampleEvent());
    const updated = await repositories.eventService.updateEvent(event.id, {
      name: "Updated Database Event",
      ticketPrice: 75.5,
    });
    expect(updated.name).toBe("Updated Database Event");
    expect(updated.ticketPrice).toBe(75.5);

    await repositories.eventService.deleteEvent(event.id);
    expect(await repositories.eventRepository.findById(event.id)).toBeNull();
  });

  it("adds seats to the event", async () => {
    const event = await repositories.eventService.createEvent(sampleEvent());
    const updated = await repositories.eventService.addSeats(event.id, 25);
    expect(updated.totalSeats).toBe(125);
    expect(updated.availableSeats).toBe(125);
  });
});
