import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryEventRepository } from "../../src/repositories/implementations/InMemoryEventRepository";
import { EventService } from "../../src/services/EventService";

describe("EventService (unit)", () => {
  let repo: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new InMemoryEventRepository();
    service = new EventService(repo);
  });

  it("creates event with availableSeats = totalSeats", async () => {
    const event = await service.createEvent({
      eventCode: "E1",
      name: "Test",
      description: "d",
      venue: "v",
      category: "OTHER",
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 10,
      totalSeats: 50,
    });
    expect(event.availableSeats).toBe(50);
    expect(event.totalSeats).toBe(50);
  });

  it("rejects duplicate event code", async () => {
    const payload = {
      eventCode: "E1",
      name: "Test",
      description: "d",
      venue: "v",
      category: "OTHER" as const,
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 10,
      totalSeats: 50,
    };
    await service.createEvent(payload);
    await expect(service.createEvent(payload)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects past date", async () => {
    await expect(
      service.createEvent({
        eventCode: "E1",
        name: "Test",
        description: "d",
        venue: "v",
        category: "OTHER",
        dateTime: new Date(Date.now() - 1000),
        ticketPrice: 10,
        totalSeats: 50,
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("adjusts available seats when totalSeats changes preserving occupancy", async () => {
    const event = await service.createEvent({
      eventCode: "E1",
      name: "Test",
      description: "d",
      venue: "v",
      category: "OTHER",
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 10,
      totalSeats: 100,
    });
    // simulate 30 sold
    await repo.update(event.id, { availableSeats: 70 });
    const updated = await service.updateEvent(event.id, { totalSeats: 120 });
    expect(updated.totalSeats).toBe(120);
    expect(updated.availableSeats).toBe(90); // 30 still occupied
  });

  it("prevents totalSeats below occupied", async () => {
    const event = await service.createEvent({
      eventCode: "E1",
      name: "Test",
      description: "d",
      venue: "v",
      category: "OTHER",
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 10,
      totalSeats: 100,
    });
    await repo.update(event.id, { availableSeats: 70 });
    await expect(service.updateEvent(event.id, { totalSeats: 20 })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("adds seats atomically to both totals", async () => {
    const event = await service.createEvent({
      eventCode: "E1",
      name: "Test",
      description: "d",
      venue: "v",
      category: "OTHER",
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 10,
      totalSeats: 100,
    });
    const updated = await service.addSeats(event.id, 25);
    expect(updated.totalSeats).toBe(125);
    expect(updated.availableSeats).toBe(125);
  });
});
