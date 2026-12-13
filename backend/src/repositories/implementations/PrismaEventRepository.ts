import { Prisma } from "@prisma/client";
import type { Event as PrismaEvent } from "@prisma/client";
import type { IEventRepository } from "../interfaces/IEventRepository";
import type {
  Event,
  CreateEventData,
  UpdateEventData,
  EventSearchFilters,
  PaginationOptions,
  PaginatedResult,
} from "../../entities/Event";
import { ConflictError } from "../../errors/AppError";
import {
  getPrismaClient,
  isPrismaError,
  resolvePrisma,
  type PrismaDb,
} from "../../database/prisma";

function toDecimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value.toFixed(2));
}

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaDb = getPrismaClient()) {}

  private get db(): PrismaDb {
    return resolvePrisma(this.prisma);
  }

  async create(data: CreateEventData): Promise<Event> {
    try {
      const event = await this.db.event.create({
        data: {
          eventCode: data.eventCode.trim(),
          name: data.name,
          description: data.description,
          venue: data.venue,
          category: data.category,
          dateTime: data.dateTime,
          ticketPrice: toDecimal(data.ticketPrice),
          totalSeats: data.totalSeats,
          availableSeats: data.availableSeats,
        },
      });
      return this.toDomain(event);
    } catch (error) {
      if (isPrismaError(error, "P2002")) {
        throw new ConflictError("Event code already exists");
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Event | null> {
    const event = await this.db.event.findUnique({ where: { id } });
    return event ? this.toDomain(event) : null;
  }

  async findByEventCode(eventCode: string): Promise<Event | null> {
    const event = await this.db.event.findUnique({
      where: { eventCode: eventCode.trim() },
    });
    return event ? this.toDomain(event) : null;
  }

  async findUpcoming(now: Date, pagination: PaginationOptions): Promise<PaginatedResult<Event>> {
    const where: Prisma.EventWhereInput = { dateTime: { gt: now } };
    const [events, total] = await Promise.all([
      this.db.event.findMany({
        where,
        orderBy: { dateTime: "asc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.db.event.count({ where }),
    ]);
    return this.paginate(events, pagination, total);
  }

  async search(
    filters: EventSearchFilters,
    pagination: PaginationOptions,
    now: Date = new Date()
  ): Promise<PaginatedResult<Event>> {
    const where: Prisma.EventWhereInput = {
      dateTime: { gt: now },
      ...(filters.name ? { name: { contains: filters.name, mode: "insensitive" } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue, mode: "insensitive" } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            dateTime: {
              gt: now,
              ...(filters.startDate ? { gte: filters.startDate } : {}),
              ...(filters.endDate ? { lte: filters.endDate } : {}),
            },
          }
        : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            ticketPrice: {
              ...(filters.minPrice !== undefined ? { gte: toDecimal(filters.minPrice) } : {}),
              ...(filters.maxPrice !== undefined ? { lte: toDecimal(filters.maxPrice) } : {}),
            },
          }
        : {}),
    };

    const [events, total] = await Promise.all([
      this.db.event.findMany({
        where,
        orderBy: { dateTime: "asc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.db.event.count({ where }),
    ]);
    return this.paginate(events, pagination, total);
  }

  async update(id: string, data: UpdateEventData): Promise<Event | null> {
    const updateData: Prisma.EventUpdateInput = {
      ...(data.eventCode !== undefined ? { eventCode: data.eventCode.trim() } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
      ...(data.ticketPrice !== undefined ? { ticketPrice: toDecimal(data.ticketPrice) } : {}),
      ...(data.totalSeats !== undefined ? { totalSeats: data.totalSeats } : {}),
      ...(data.availableSeats !== undefined ? { availableSeats: data.availableSeats } : {}),
    };

    try {
      const event = await this.db.event.update({ where: { id }, data: updateData });
      return this.toDomain(event);
    } catch (error) {
      if (isPrismaError(error, "P2025")) return null;
      if (isPrismaError(error, "P2002")) {
        throw new ConflictError("Event code already exists");
      }
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.db.event.delete({ where: { id } });
      return true;
    } catch (error) {
      if (isPrismaError(error, "P2025")) return false;
      if (isPrismaError(error, "P2003")) {
        throw new ConflictError("Cannot delete an event that has bookings");
      }
      throw error;
    }
  }

  async reserveSeats(id: string, tickets: number, now: Date): Promise<Event | null> {
    const result = await this.db.event.updateMany({
      where: {
        id,
        dateTime: { gt: now },
        availableSeats: { gte: tickets },
      },
      data: {
        availableSeats: { decrement: tickets },
      },
    });
    if (result.count === 0) return null;
    return this.findById(id);
  }

  async releaseSeats(id: string, tickets: number, now: Date): Promise<Event | null> {
    const updated = await this.db.$executeRaw`
      UPDATE "Event"
      SET "availableSeats" = "availableSeats" + ${tickets},
          "updatedAt" = NOW()
      WHERE "id" = ${id}::uuid
        AND "dateTime" > ${now}
        AND "availableSeats" + ${tickets} <= "totalSeats"
    `;
    if (updated === 0) return null;
    return this.findById(id);
  }

  async clear(): Promise<void> {
    await this.db.event.deleteMany();
  }

  private paginate(
    events: PrismaEvent[],
    pagination: PaginationOptions,
    total: number
  ): PaginatedResult<Event> {
    return {
      items: events.map((event) => this.toDomain(event)),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
      },
    };
  }

  private toDomain(event: PrismaEvent): Event {
    return {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      description: event.description ?? "",
      venue: event.venue,
      category: event.category,
      dateTime: event.dateTime,
      ticketPrice: event.ticketPrice.toNumber(),
      totalSeats: event.totalSeats,
      availableSeats: event.availableSeats,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    };
  }
}
