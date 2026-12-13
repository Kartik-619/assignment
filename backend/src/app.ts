import express from "express";
import cors from "cors";
import type { Container } from "./container/container";
import { createAuthRoutes } from "./routes/authRoutes";
import { createEventRoutes } from "./routes/eventRoutes";
import { createBookingRoutes } from "./routes/bookingRoutes";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";

export function createApp(container: Container) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ success: true, message: "OK" });
  });

  app.use("/api/auth", createAuthRoutes(container.authController));
  app.use("/api/events", createEventRoutes(container.eventController, container.bookingController));
  app.use("/api/bookings", createBookingRoutes(container.bookingController));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
