import type { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError";
import { env } from "../config/env";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: err.code,
      ...(err.details && env.nodeEnv !== "production" ? { details: err.details } : {}),
    });
    return;
  }

  if (env.nodeEnv !== "production") {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error",
    error: "INTERNAL_SERVER_ERROR",
  });
}
