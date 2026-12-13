import type { Request, Response } from "express";
import type { EventService } from "../services/EventService";
import { asyncHandler } from "../utils/asyncHandler";
import type { EventSearchFilters, PaginationOptions } from "../entities/Event";

export class EventController {
  constructor(private readonly eventService: EventService) {}

  createEvent = asyncHandler(async (req: Request, res: Response) => {
    const event = await this.eventService.createEvent(req.body);
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  });

  getUpcomingEvents = asyncHandler(async (req: Request, res: Response) => {
    const { page, limit } = req.query as unknown as PaginationOptions;
    const result = await this.eventService.getUpcomingEvents({ page, limit });
    res.status(200).json({
      success: true,
      message: "Upcoming events retrieved successfully",
      data: result.items,
      pagination: result.pagination,
    });
  });

  searchEvents = asyncHandler(async (req: Request, res: Response) => {
    const q = req.query as unknown as EventSearchFilters & PaginationOptions;
    const filters: EventSearchFilters = {
      ...(q.name !== undefined ? { name: q.name } : {}),
      ...(q.venue !== undefined ? { venue: q.venue } : {}),
      ...(q.category !== undefined ? { category: q.category } : {}),
      ...(q.startDate !== undefined ? { startDate: q.startDate } : {}),
      ...(q.endDate !== undefined ? { endDate: q.endDate } : {}),
      ...(q.minPrice !== undefined ? { minPrice: q.minPrice } : {}),
      ...(q.maxPrice !== undefined ? { maxPrice: q.maxPrice } : {}),
    };
    const result = await this.eventService.searchEvents(filters, { page: q.page, limit: q.limit });
    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: result.items,
      pagination: result.pagination,
    });
  });

  getEventById = asyncHandler(async (req: Request, res: Response) => {
    const event = await this.eventService.getEventById(String(req.params.id));
    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event,
    });
  });

  updateEvent = asyncHandler(async (req: Request, res: Response) => {
    const event = await this.eventService.updateEvent(String(req.params.id), req.body);
    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  });

  deleteEvent = asyncHandler(async (req: Request, res: Response) => {
    await this.eventService.deleteEvent(String(req.params.id));
    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
    });
  });

  addSeats = asyncHandler(async (req: Request, res: Response) => {
    const event = await this.eventService.addSeats(String(req.params.id), req.body.seats);
    res.status(200).json({
      success: true,
      message: "Seats added successfully",
      data: event,
    });
  });
}
