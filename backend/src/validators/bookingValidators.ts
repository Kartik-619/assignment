import { z } from "zod";

export const bookTicketsSchema = z.object({
  tickets: z.number().int().positive(),
});

export const bookingIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const eventIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
