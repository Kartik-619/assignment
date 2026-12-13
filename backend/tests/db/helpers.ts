import { PrismaClient } from "@prisma/client";
import { PrismaUserRepository } from "../../src/repositories/implementations/PrismaUserRepository";
import { PrismaEventRepository } from "../../src/repositories/implementations/PrismaEventRepository";
import { PrismaBookingRepository } from "../../src/repositories/implementations/PrismaBookingRepository";
import { PrismaOperationCoordinator } from "../../src/utils/prismaOperationCoordinator";
import { AuthService } from "../../src/services/AuthService";
import { EventService } from "../../src/services/EventService";
import { BookingService } from "../../src/services/BookingService";

export function createTestPrisma(): PrismaClient {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is required for database integration tests. " +
        "Create a dedicated PostgreSQL test database and set TEST_DATABASE_URL in backend/.env."
    );
  }
  return new PrismaClient({ datasourceUrl: url });
}

export function createDatabaseContext(prisma: PrismaClient) {
  const userRepository = new PrismaUserRepository(prisma);
  const eventRepository = new PrismaEventRepository(prisma);
  const bookingRepository = new PrismaBookingRepository(prisma);
  const operationCoordinator = new PrismaOperationCoordinator(prisma);

  const authService = new AuthService(userRepository);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(
    bookingRepository,
    eventRepository,
    userRepository,
    operationCoordinator
  );

  return {
    userRepository,
    eventRepository,
    bookingRepository,
    authService,
    eventService,
    bookingService,
  };
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

export function futureDate(days = 5): Date {
  return new Date(Date.now() + days * 86_400_000);
}

export function sampleEvent(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: "DB-EVT-001",
    name: "Database Test Event",
    description: "Integration test event",
    venue: "Test Hall",
    category: "CONCERT" as const,
    dateTime: futureDate(5),
    ticketPrice: 50,
    totalSeats: 100,
    ...overrides,
  };
}
