import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createDatabaseContext, createTestPrisma, resetDatabase } from "./helpers";

describe("PrismaUserRepository (PostgreSQL)", () => {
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

  it("creates, retrieves, and finds a user by email", async () => {
    const created = await repositories.userRepository.create({
      name: "DB User",
      email: "DB.User@Example.com",
      passwordHash: "hash",
      role: "USER",
    });

    expect(created.id).toBeTruthy();
    expect(created.email).toBe("db.user@example.com");
    expect(await repositories.userRepository.findById(created.id)).toMatchObject({ id: created.id });
    expect(await repositories.userRepository.findByEmail("DB.USER@example.com")).toMatchObject({
      id: created.id,
    });
  });

  it("rejects duplicate email addresses", async () => {
    await repositories.userRepository.create({
      name: "DB User",
      email: "duplicate@example.com",
      passwordHash: "hash",
      role: "USER",
    });

    await expect(
      repositories.userRepository.create({
        name: "Other",
        email: "duplicate@example.com",
        passwordHash: "hash",
        role: "USER",
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});
