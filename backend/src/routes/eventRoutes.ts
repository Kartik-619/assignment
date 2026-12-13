import { Router } from "express";
import type { EventController } from "../controllers/EventController";
import type { BookingController } from "../controllers/BookingController";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { validateBody, validateQuery } from "../middleware/validate";
import {
  addSeatsSchema,
  createEventSchema,
  eventSearchSchema,
  paginationSchema,
  updateEventSchema,
} from "../validators/eventValidators";
import { bookTicketsSchema } from "../validators/bookingValidators";

export function createEventRoutes(eventController: EventController, bookingController: BookingController): Router {
  const router = Router();

  router.get("/", validateQuery(paginationSchema), eventController.getUpcomingEvents);
  router.get("/search", validateQuery(eventSearchSchema), eventController.searchEvents);
  router.get("/:id", eventController.getEventById);

  router.post("/", authenticate, authorize("ADMIN"), validateBody(createEventSchema), eventController.createEvent);
  router.put("/:id", authenticate, authorize("ADMIN"), validateBody(updateEventSchema), eventController.updateEvent);
  router.delete("/:id", authenticate, authorize("ADMIN"), eventController.deleteEvent);
  router.post(
    "/:id/add-seats",
    authenticate,
    authorize("ADMIN"),
    validateBody(addSeatsSchema),
    eventController.addSeats
  );

  router.post("/:id/book", authenticate, validateBody(bookTicketsSchema), bookingController.bookTickets);

  return router;
}
