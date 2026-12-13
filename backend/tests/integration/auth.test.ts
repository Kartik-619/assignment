import request from "supertest";
import { describe, it, expect, beforeEach } from "vitest";
import { createTestContext, TEST_ADMIN } from "../fixtures/testUtils";
import jwt from "jsonwebtoken";
import { env } from "../../src/config/env";

describe("Auth API", () => {
  let ctx: Awaited<ReturnType<typeof createTestContext>>;

  beforeEach(async () => {
    ctx = await createTestContext();
  });

  it("registers a user successfully", async () => {
    const res = await request(ctx.app).post("/api/auth/register").send({
      name: "John Doe",
      email: "john@example.com",
      password: "SecurePassword123",
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe("john@example.com");
    expect(res.body.data.role).toBe("USER");
    expect(res.body.data).not.toHaveProperty("passwordHash");
    expect(res.body.data).not.toHaveProperty("password");
  });

  it("rejects duplicate email", async () => {
    const payload = { name: "John Doe", email: "john@example.com", password: "SecurePassword123" };
    await request(ctx.app).post("/api/auth/register").send(payload);
    const res = await request(ctx.app).post("/api/auth/register").send(payload);
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it("hashes passwords (never stores plaintext)", async () => {
    const payload = { name: "Jane", email: "jane@example.com", password: "SecurePassword123" };
    const res = await request(ctx.app).post("/api/auth/register").send(payload);
    const stored = await ctx.container.userRepository.findByEmail("jane@example.com");
    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe(payload.password);
    expect(stored!.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(res.body.data).not.toHaveProperty("passwordHash");
  });

  it("logs in successfully and returns token", async () => {
    await request(ctx.app).post("/api/auth/register").send({
      name: "John Doe",
      email: "john@example.com",
      password: "SecurePassword123",
    });
    const res = await request(ctx.app).post("/api/auth/login").send({
      email: "john@example.com",
      password: "SecurePassword123",
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe("john@example.com");
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("rejects invalid password", async () => {
    await request(ctx.app).post("/api/auth/register").send({
      name: "John Doe",
      email: "john@example.com",
      password: "SecurePassword123",
    });
    const res = await request(ctx.app).post("/api/auth/login").send({
      email: "john@example.com",
      password: "WrongPassword",
    });
    expect(res.status).toBe(401);
  });

  it("rejects invalid email on login", async () => {
    const res = await request(ctx.app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "SecurePassword123",
    });
    expect(res.status).toBe(401);
  });

  it("rejects missing token on protected route", async () => {
    const res = await request(ctx.app).post("/api/events").send({});
    expect(res.status).toBe(401);
  });

  it("rejects invalid token", async () => {
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", "Bearer not-a-real-token")
      .send({});
    expect(res.status).toBe(401);
  });

  it("rejects expired token", async () => {
    const expired = jwt.sign({ userId: "u1", role: "ADMIN" }, env.jwtSecret, { expiresIn: -10 });
    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${expired}`)
      .send({});
    expect(res.status).toBe(401);
  });

  it("denies USER access to ADMIN endpoints", async () => {
    await request(ctx.app).post("/api/auth/register").send({
      name: "User",
      email: "user@example.com",
      password: "Password123!",
    });
    const login = await request(ctx.app).post("/api/auth/login").send({
      email: "user@example.com",
      password: "Password123!",
    });
    const token = login.body.data.token as string;

    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send({
        eventCode: "EVT-1",
        name: "Concert",
        description: "Desc",
        venue: "Hall",
        category: "CONCERT",
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 50,
        totalSeats: 100,
      });
    expect(res.status).toBe(403);
  });

  it("grants ADMIN access to ADMIN endpoints", async () => {
    const login = await request(ctx.app).post("/api/auth/login").send({
      email: TEST_ADMIN.email,
      password: TEST_ADMIN.password,
    });
    expect(login.status).toBe(200);
    const token = login.body.data.token as string;

    const res = await request(ctx.app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send({
        eventCode: "EVT-1",
        name: "Concert",
        description: "Desc",
        venue: "Hall",
        category: "CONCERT",
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 50,
        totalSeats: 100,
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });
});
