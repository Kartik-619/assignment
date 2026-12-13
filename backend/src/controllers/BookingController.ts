import type { Request, Response } from "express";
import type { BookingService } from "../services/BookingService";
import { asyncHandler } from "../utils/asyncHandler";

function getPagination(query: unknown): { page: number; limit: number } {
  const q = query as { page?: number; limit?: number };
  const page = typeof q.page === "number" && Number.isFinite(q.page) && q.page > 0 ? q.page : 1;
  const limitRaw = typeof q.limit === "number" && Number.isFinite(q.limit) && q.limit > 0 ? q.limit : 10;
  const limit = Math.min(limitRaw, 100);
  return { page, limit };
}

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookTickets = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const eventId = String(req.params.id);
    const { tickets } = req.body as { tickets: number };

    const booking = await this.bookingService.bookTickets({ userId, eventId, tickets });
    res.status(201).json({
      success: true,
      message: "Tickets booked successfully",
      data: booking,
    });
  });

  getMyBookings = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const { page, limit } = getPagination(req.query);
    const result = await this.bookingService.getMyBookings(userId, page, limit);
    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: result.items,
      pagination: result.pagination,
    });
  });

  cancelBooking = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const bookingId = String(req.params.id);
    const booking = await this.bookingService.cancelBooking(bookingId, userId);
    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: booking,
    });
  });
}
