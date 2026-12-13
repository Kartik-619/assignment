import { Prisma } from "@prisma/client";
import type { Booking as PrismaBooking } from "@prisma/client";
import type { IBookingRepository } from "../interfaces/IBookingRepository";
import type { Booking, CreateBookingData } from "../../entities/Booking";
import {
  getPrismaClient,
  isPrismaError,
  resolvePrisma,
  type PrismaDb,
} from "../../database/prisma";

function toDecimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value.toFixed(2));
}

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaDb = getPrismaClient()) {}

  private get db(): PrismaDb {
    return resolvePrisma(this.prisma);
  }

  async create(data: CreateBookingData): Promise<Booking> {
    const booking = await this.db.booking.create({
      data: {
        userId: data.userId,
        eventId: data.eventId,
        tickets: data.tickets,
        totalPrice: toDecimal(data.totalPrice),
        status: data.status,
        bookedAt: data.bookedAt,
        cancelledAt: data.cancelledAt,
      },
    });
    return this.toDomain(booking);
  }

  async findById(id: string): Promise<Booking | null> {
    const booking = await this.db.booking.findUnique({ where: { id } });
    return booking ? this.toDomain(booking) : null;
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    const bookings = await this.db.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: "desc" },
    });
    return bookings.map((booking) => this.toDomain(booking));
  }

  async findByEventId(eventId: string): Promise<Booking[]> {
    const bookings = await this.db.booking.findMany({
      where: { eventId },
      orderBy: { bookedAt: "desc" },
    });
    return bookings.map((booking) => this.toDomain(booking));
  }

  async findAll(): Promise<Booking[]> {
    const bookings = await this.db.booking.findMany({ orderBy: { bookedAt: "desc" } });
    return bookings.map((booking) => this.toDomain(booking));
  }

  async update(
    id: string,
    data: Partial<Omit<Booking, "id" | "userId" | "eventId" | "tickets" | "totalPrice" | "bookedAt">>
  ): Promise<Booking | null> {
    const updateData: Prisma.BookingUpdateInput = {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.cancelledAt !== undefined ? { cancelledAt: data.cancelledAt } : {}),
    };

    try {
      const booking = await this.db.booking.update({ where: { id }, data: updateData });
      return this.toDomain(booking);
    } catch (error) {
      if (isPrismaError(error, "P2025")) return null;
      throw error;
    }
  }

  async cancelIfConfirmed(id: string, cancelledAt: Date): Promise<Booking | null> {
    const result = await this.db.booking.updateMany({
      where: { id, status: "CONFIRMED" },
      data: { status: "CANCELLED", cancelledAt },
    });
    if (result.count === 0) return null;
    return this.findById(id);
  }

  async clear(): Promise<void> {
    await this.db.booking.deleteMany();
  }

  private toDomain(booking: PrismaBooking): Booking {
    return {
      id: booking.id,
      userId: booking.userId,
      eventId: booking.eventId,
      tickets: booking.tickets,
      totalPrice: booking.totalPrice.toNumber(),
      status: booking.status,
      bookedAt: booking.bookedAt,
      cancelledAt: booking.cancelledAt,
    };
  }
}
