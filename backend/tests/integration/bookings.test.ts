import request from "supertest";
import { describe, it, expect, beforeEach } from "vitest";
import { createTestContext, TEST_ADMIN } from "../fixtures/testUtils";

function futureDate(days = 1) {
  return new Date(Date.now() + days * 86400000).toISOString();
}

async function adminToken(app: import("express").Express) {
  const res = await request(app).post("/api/auth/login").send({
    email: TEST_ADMIN.email,
    password: TEST_ADMIN.password,
  });
  return res.body.data.token as string;
}

async function registerAndLogin(app: import("express").Express, name: string, email: string) {
  await request(app).post("/api/auth/register").send({ name, email, password: "Password123!" });
  const res = await request(app).post("/api/auth/login").send({ email, password: "Password123!" });
  return { token: res.body.data.token as string, user: res.body.data.user as { id: string; email: string } };
}

async function createEvent(app: import("express").Express, admin: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${admin}`)
    .send({
      eventCode: overrides.eventCode ?? "EVT-BOOK-1",
      name: "Bookable Event",
      description: "Desc",
      venue: "Hall",
      category: "CONCERT",
      dateTime: overrides.dateTime ?? futureDate(5),
      ticketPrice: overrides.ticketPrice ?? 50,
      totalSeats: overrides.totalSeats ?? 100,
      ...overrides,
    });
  return res.body.data;
}

describe("Booking API", () => {
  let ctx: Awaited<ReturnType<typeof createTestContext>>;
  let admin: string;
  let userA: { token: string; user: { id: string; email: string } };
  let userB: { token: string; user: { id: string; email: string } };

  beforeEach(async () => {
    ctx = await createTestContext();
    admin = await adminToken(ctx.app);
    userA = await registerAndLogin(ctx.app, "User A", "a@example.com");
    userB = await registerAndLogin(ctx.app, "User B", "b@example.com");
  });

  it("books tickets successfully", async () => {
    const event = await createEvent(ctx.app, admin, { ticketPrice: 25, totalSeats: 50 });
    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tickets).toBe(2);
    expect(res.body.data.totalPrice).toBe(50);
    expect(res.body.data.status).toBe("CONFIRMED");
    expect(res.body.data.userId).toBe(userA.user.id);
    expect(res.body.data.eventId).toBe(event.id);
    expect(res.body.data.cancelledAt).toBeNull();

    const eventAfter = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventAfter.body.data.availableSeats).toBe(48);
  });

  it("rejects booking without auth", async () => {
    const event = await createEvent(ctx.app, admin);
    const res = await request(ctx.app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it("rejects booking for nonexistent event", async () => {
    const res = await request(ctx.app)
      .post("/api/events/no-such-event/book")
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(404);
  });

  it("rejects booking when insufficient seats", async () => {
    const event = await createEvent(ctx.app, admin, { totalSeats: 2 });
    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 3 });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("INSUFFICIENT_SEATS");
  });

  it("rejects invalid ticket quantities", async () => {
    const event = await createEvent(ctx.app, admin);
    const cases = [{}, { tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, { tickets: "2" }];
    for (const body of cases) {
      const res = await request(ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userA.token}`)
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  it("rejects booking for past/started event", async () => {
    const event = await createEvent(ctx.app, admin, { totalSeats: 10 });
    // Move event to past directly in repo to simulate started event.
    await ctx.container.eventRepository.update(event.id, { dateTime: new Date(Date.now() - 3600000) });
    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("EVENT_ALREADY_STARTED");
  });

  it("returns only my bookings with event info", async () => {
    const event = await createEvent(ctx.app, admin, { eventCode: "EVT-MY-1" });
    await request(ctx.app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${userA.token}`).send({ tickets: 2 });
    await request(ctx.app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${userB.token}`).send({ tickets: 1 });

    const res = await request(ctx.app).get("/api/bookings/me").set("Authorization", `Bearer ${userA.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].userId).toBe(userA.user.id);
    expect(res.body.data[0].tickets).toBe(2);
    expect(res.body.data[0].totalPrice).toBe(100);
    expect(res.body.data[0].status).toBe("CONFIRMED");
    expect(res.body.data[0].event.name).toBe("Bookable Event");
    expect(res.body.pagination.total).toBe(1);
  });

  it("rejects get my bookings without auth", async () => {
    const res = await request(ctx.app).get("/api/bookings/me");
    expect(res.status).toBe(401);
  });

  it("cancels a booking and restores seats", async () => {
    const event = await createEvent(ctx.app, admin, { totalSeats: 10 });
    const book = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 3 });
    const bookingId = book.body.data.id as string;

    const cancel = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send();
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe("CANCELLED");
    expect(cancel.body.data.cancelledAt).toBeTruthy();

    const eventAfter = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventAfter.body.data.availableSeats).toBe(10);
  });

  it("rejects cancellation by another user", async () => {
    const event = await createEvent(ctx.app, admin);
    const book = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 1 });
    const bookingId = book.body.data.id as string;

    const res = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userB.token}`)
      .send();
    expect(res.status).toBe(403);
  });

  it("rejects double cancellation", async () => {
    const event = await createEvent(ctx.app, admin);
    const book = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 1 });
    const bookingId = book.body.data.id as string;

    await request(ctx.app).post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${userA.token}`).send();
    const res = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send();
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("BOOKING_ALREADY_CANCELLED");
  });

  it("rejects cancellation after event started", async () => {
    const event = await createEvent(ctx.app, admin);
    const book = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ tickets: 2 });
    const bookingId = book.body.data.id as string;

    await ctx.container.eventRepository.update(event.id, { dateTime: new Date(Date.now() - 3600000) });

    const res = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userA.token}`)
      .send();
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("EVENT_ALREADY_STARTED");
  });

  it("returns 404 for cancelling nonexistent booking", async () => {
    const res = await request(ctx.app)
      .post("/api/bookings/nope/cancel")
      .set("Authorization", `Bearer ${userA.token}`)
      .send();
    expect(res.status).toBe(404);
  });

  it("prevents overselling under concurrent requests", async () => {
    const event = await createEvent(ctx.app, admin, { totalSeats: 5 });
    const [r1, r2] = await Promise.all([
      request(ctx.app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${userA.token}`).send({ tickets: 4 }),
      request(ctx.app).post(`/api/events/${event.id}/book`).set("Authorization", `Bearer ${userB.token}`).send({ tickets: 4 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const eventAfter = await request(ctx.app).get(`/api/events/${event.id}`);
    expect(eventAfter.body.data.availableSeats).toBe(1);

    const all = await ctx.container.bookingRepository.findAll();
    const confirmed = all.filter((b) => b.status === "CONFIRMED");
    expect(confirmed).toHaveLength(1);
    const first = confirmed[0]!;
    expect(first.tickets).toBe(4);
  });
});
