import { Router } from "express";
import type { BookingController } from "../controllers/BookingController";
import { authenticate } from "../middleware/authenticate";
import { validateBody, validateQuery } from "../middleware/validate";
import { bookTicketsSchema } from "../validators/bookingValidators";
import { paginationSchema } from "../validators/eventValidators";

export function createBookingRoutes(bookingController: BookingController): Router {
  const router = Router();

  router.get("/me", authenticate, validateQuery(paginationSchema), bookingController.getMyBookings);
  router.post("/:id/cancel", authenticate, bookingController.cancelBooking);

  return router;
}
