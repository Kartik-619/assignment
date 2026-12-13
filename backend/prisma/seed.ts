import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, type EventCategory, type Role } from "@prisma/client";

const prisma = new PrismaClient();

const DEVELOPMENT_PASSWORD = {
  admin: "Admin@12345",
  user: "User@12345",
} as const;

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
}

interface SeedEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  daysFromNow: number;
  hourUtc: number;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
}

const users: SeedUser[] = [
  { name: "Development Admin", email: "admin@example.com", password: DEVELOPMENT_PASSWORD.admin, role: "ADMIN" },
  { name: "John Carter", email: "john@example.com", password: DEVELOPMENT_PASSWORD.user, role: "USER" },
  { name: "Jane Bennett", email: "jane@example.com", password: DEVELOPMENT_PASSWORD.user, role: "USER" },
];

const events: SeedEvent[] = [
  {
    eventCode: "EVT-CONCERT-001",
    name: "Neon Nights Live",
    description: "An electrifying arena concert featuring chart-topping artists and a full live band.",
    venue: "Grand Arena",
    category: "CONCERT",
    daysFromNow: 12,
    hourUtc: 19,
    ticketPrice: "149.99",
    totalSeats: 500,
    availableSeats: 500,
  },
  {
    eventCode: "EVT-CONFERENCE-001",
    name: "FutureStack Developers Conference",
    description: "Two days of talks and workshops on modern backend, cloud, and database engineering.",
    venue: "Innovation Convention Center",
    category: "CONFERENCE",
    daysFromNow: 21,
    hourUtc: 9,
    ticketPrice: "299.00",
    totalSeats: 300,
    availableSeats: 260,
  },
  {
    eventCode: "EVT-SPORTS-001",
    name: "City Rivals Championship",
    description: "A high-stakes football match between the city's two longest-standing rivals.",
    venue: "Riverside Stadium",
    category: "SPORTS",
    daysFromNow: 7,
    hourUtc: 18,
    ticketPrice: "89.50",
    totalSeats: 2000,
    availableSeats: 1750,
  },
  {
    eventCode: "EVT-THEATRE-001",
    name: "The Glass Menagerie",
    description: "A critically acclaimed staging of Tennessee Williams' classic memory play.",
    venue: "Old Town Playhouse",
    category: "THEATRE",
    daysFromNow: 16,
    hourUtc: 20,
    ticketPrice: "64.00",
    totalSeats: 180,
    availableSeats: 150,
  },
  {
    eventCode: "EVT-OTHER-001",
    name: "Night Market Food Festival",
    description: "Street food, artisan stalls, and live acoustic music under the summer sky.",
    venue: "Harbour Square",
    category: "OTHER",
    daysFromNow: 4,
    hourUtc: 17,
    ticketPrice: "25.00",
    totalSeats: 800,
    availableSeats: 800,
  },
  {
    eventCode: "EVT-CONCERT-002",
    name: "Symphony Under the Stars",
    description: "An open-air evening of classical favourites performed by the city philharmonic.",
    venue: "Botanical Gardens Amphitheatre",
    category: "CONCERT",
    daysFromNow: 30,
    hourUtc: 20,
    ticketPrice: "119.00",
    totalSeats: 350,
    availableSeats: 310,
  },
  {
    eventCode: "EVT-CONFERENCE-002",
    name: "Product Leadership Summit",
    description: "A one-day summit for product managers, designers, and engineering leaders.",
    venue: "Skyline Hotel Conference Hall",
    category: "CONFERENCE",
    daysFromNow: 45,
    hourUtc: 10,
    ticketPrice: "199.00",
    totalSeats: 220,
    availableSeats: 220,
  },
  {
    eventCode: "EVT-SPORTS-002",
    name: "Downtown Basketball Classic",
    description: "An exhibition basketball game featuring rising stars from the regional league.",
    venue: "Central Sports Dome",
    category: "SPORTS",
    daysFromNow: 25,
    hourUtc: 19,
    ticketPrice: "55.00",
    totalSeats: 1200,
    availableSeats: 980,
  },
];

function eventDate(daysFromNow: number, hourUtc: number): Date {
  const date = new Date();
  date.setUTCHours(hourUtc, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  if (date.getTime() <= Date.now()) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date;
}

async function seedUsers(): Promise<void> {
  for (const user of users) {
    const passwordHash = await bcrypt.hash(user.password, 10);
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, passwordHash, role: user.role },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
      },
    });
  }
}

async function seedEvents(): Promise<void> {
  for (const event of events) {
    const dateTime = eventDate(event.daysFromNow, event.hourUtc);
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        name: event.name,
        description: event.description,
        venue: event.venue,
        category: event.category,
        dateTime,
        ticketPrice: event.ticketPrice,
        totalSeats: event.totalSeats,
      },
      create: {
        eventCode: event.eventCode,
        name: event.name,
        description: event.description,
        venue: event.venue,
        category: event.category,
        dateTime,
        ticketPrice: event.ticketPrice,
        totalSeats: event.totalSeats,
        availableSeats: event.availableSeats,
      },
    });
  }
}

async function main(): Promise<void> {
  await seedUsers();
  await seedEvents();
  const [userCount, eventCount] = await Promise.all([
    prisma.user.count(),
    prisma.event.count(),
  ]);
  // eslint-disable-next-line no-console
  console.log(`Seed complete: ${userCount} users, ${eventCount} events.`);
  // eslint-disable-next-line no-console
  console.log("Development logins: admin@example.com, john@example.com, jane@example.com (see README for local-only passwords).");
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
