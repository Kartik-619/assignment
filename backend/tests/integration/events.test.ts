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

async function userToken(app: import("express").Express) {
  await request(app).post("/api/auth/register").send({
    name: "Normal User",
    email: "normal@example.com",
    password: "Password123!",
  });
  const res = await request(app).post("/api/auth/login").send({
    email: "normal@example.com",
    password: "Password123!",
  });
  return res.body.data.token as string;
}

function sampleEvent(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: "EVT-100",
    name: "Music Festival",
    description: "A great music festival",
    venue: "Central Park",
    category: "CONCERT",
    dateTime: futureDate(5),
    ticketPrice: 75,
    totalSeats: 200,
    ...overrides,
  };
}

describe("Event API", () => {
  let ctx: Awaited<ReturnType<typeof createTestContext>>;
  let admin: string;
  let user: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    admin = await adminToken(ctx.app);
    user = await userToken(ctx.app);
  });

  it("creates an event (admin)", async () => {
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent());
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.eventCode).toBe("EVT-100");
    expect(res.body.data.availableSeats).toBe(200);
    expect(res.body.data.totalSeats).toBe(200);
    expect(res.body.data.id).toBeTruthy();
  });

  it("rejects duplicate event code", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent({ name: "Other" }));
    expect(res.status).toBe(409);
  });

  it("rejects invalid event data", async () => {
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent({ ticketPrice: -1, totalSeats: 0, category: "BAD" }));
    expect(res.status).toBe(400);
  });

  it("rejects invalid date (past)", async () => {
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin}`)
      .send(sampleEvent({ dateTime: new Date(Date.now() - 86400000).toISOString() }));
    expect(res.status).toBe(400);
  });

  it("retrieves upcoming events only", async () => {
    // Create an upcoming event via API
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    // Insert a past event directly into repository to simulate an event that already started
    await ctx.container.eventRepository.create({
      eventCode: "PAST-1",
      name: "Old Event",
      description: "Past",
      venue: "Old Hall",
      category: "OTHER",
      dateTime: new Date(Date.now() - 86400000),
      ticketPrice: 10,
      totalSeats: 10,
      availableSeats: 10,
    });

    const res = await request(ctx.app).get("/api/events");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].eventCode).toBe("EVT-100");
    expect(res.body.pagination.total).toBe(1);
  });

  it("excludes past events from listing (by date filter semantics)", async () => {
    await ctx.container.eventRepository.create({
      eventCode: "PAST-2",
      name: "Past Only",
      description: "Past",
      venue: "Hall",
      category: "OTHER",
      dateTime: new Date(Date.now() - 3600000),
      ticketPrice: 10,
      totalSeats: 10,
      availableSeats: 10,
    });
    const res = await request(ctx.app).get("/api/events");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it("searches by name (case-insensitive)", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-200", name: "Tech Conference", category: "CONFERENCE", venue: "Convention Center" })
    );
    const res = await request(ctx.app).get("/api/events/search").query({ name: "music" });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Music Festival");
  });

  it("searches by venue", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-200", name: "Tech Conference", category: "CONFERENCE", venue: "Convention Center" })
    );
    const res = await request(ctx.app).get("/api/events/search").query({ venue: "convention" });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].venue).toBe("Convention Center");
  });

  it("searches by category", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-200", name: "Tech Conference", category: "CONFERENCE", venue: "Convention Center" })
    );
    const res = await request(ctx.app).get("/api/events/search").query({ category: "CONFERENCE" });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].category).toBe("CONFERENCE");
  });

  it("searches by date range", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-1", dateTime: futureDate(2) })
    );
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-2", dateTime: futureDate(10) })
    );
    const res = await request(ctx.app).get("/api/events/search").query({
      startDate: futureDate(5),
      endDate: futureDate(15),
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].eventCode).toBe("EVT-2");
  });

  it("searches by price range", async () => {
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-1", ticketPrice: 25 })
    );
    await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(
      sampleEvent({ eventCode: "EVT-2", ticketPrice: 100 })
    );
    const res = await request(ctx.app).get("/api/events/search").query({ minPrice: "50", maxPrice: "150" });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].eventCode).toBe("EVT-2");
  });

  it("updates an event", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    const id = created.body.data.id as string;
    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ name: "Updated Festival", ticketPrice: 90 });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("Updated Festival");
    expect(res.body.data.ticketPrice).toBe(90);
    expect(res.body.data.eventCode).toBe("EVT-100");
  });

  it("rejects update that would reduce totalSeats below occupied", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent({ totalSeats: 100 }));
    const id = created.body.data.id as string;
    // simulate 30 sold by reducing availableSeats directly
    const stored = await ctx.container.eventRepository.findById(id);
    await ctx.container.eventRepository.update(id, { availableSeats: 70 }); // 30 occupied
    expect(stored).not.toBeNull();

    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ totalSeats: 20 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/occupied/i);
  });

  it("deletes an event", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    const id = created.body.data.id as string;
    const res = await request(ctx.app).delete(`/api/events/${id}`).set("Authorization", `Bearer ${admin}`);
    expect(res.status).toBe(200);
    const get = await request(ctx.app).get(`/api/events/${id}`);
    expect(get.status).toBe(404);
  });

  it("adds seats", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent({ totalSeats: 100 }));
    const id = created.body.data.id as string;
    const res = await request(ctx.app)
      .post(`/api/events/${id}/add-seats`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.data.totalSeats).toBe(150);
    expect(res.body.data.availableSeats).toBe(150);
  });

  it("rejects invalid seat additions", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    const id = created.body.data.id as string;
    const res = await request(ctx.app)
      .post(`/api/events/${id}/add-seats`)
      .set("Authorization", `Bearer ${admin}`)
      .send({ seats: -5 });
    expect(res.status).toBe(400);
  });

  it("rejects unauthorized event creation (no token)", async () => {
    const res = await request(ctx.app).post("/api/events").send(sampleEvent());
    expect(res.status).toBe(401);
  });

  it("rejects unauthorized event modification by USER", async () => {
    const created = await request(ctx.app).post("/api/events").set("Authorization", `Bearer ${admin}`).send(sampleEvent());
    const id = created.body.data.id as string;
    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${user}`)
      .send({ name: "Hacked" });
    expect(res.status).toBe(403);
  });

  it("returns 404 for missing event", async () => {
    const res = await request(ctx.app).get("/api/events/non-existent-id");
    expect(res.status).toBe(404);
  });
});
