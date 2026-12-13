import { z } from "zod";

export const eventCategorySchema = z.enum(["CONCERT", "CONFERENCE", "SPORTS", "THEATRE", "OTHER"]);

const dateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .or(z.string().datetime())
  .transform((val) => new Date(val));

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().min(1).max(2000),
  venue: z.string().trim().min(1).max(200),
  category: eventCategorySchema,
  dateTime: dateTimeSchema,
  ticketPrice: z.number().nonnegative(),
  totalSeats: z.number().int().positive(),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().min(1).max(2000).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: eventCategorySchema.optional(),
    dateTime: dateTimeSchema.optional(),
    ticketPrice: z.number().nonnegative().optional(),
    totalSeats: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const addSeatsSchema = z.object({
  seats: z.number().int().positive(),
});

const positiveIntQuery = z
  .string()
  .regex(/^\d+$/)
  .transform((v) => Number(v))
  .refine((n) => n > 0, "Must be a positive integer");

export const paginationSchema = z
  .object({
    page: positiveIntQuery.optional().default(1),
    limit: positiveIntQuery.optional().default(10),
  })
  .transform((v) => ({ page: v.page, limit: Math.min(v.limit, 100) }));

export const eventSearchSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: eventCategorySchema.optional(),
    startDate: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
    endDate: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
    minPrice: z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .transform(Number)
      .optional(),
    maxPrice: z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .transform(Number)
      .optional(),
    page: positiveIntQuery.optional().default(1),
    limit: positiveIntQuery.optional().default(10),
  })
  .transform((v) => ({
    ...v,
    startDate: v.startDate ? new Date(v.startDate) : undefined,
    endDate: v.endDate ? new Date(v.endDate) : undefined,
    page: v.page,
    limit: Math.min(v.limit, 100),
  }));

export type CreateEventBody = z.infer<typeof createEventSchema>;
export type UpdateEventBody = z.infer<typeof updateEventSchema>;
