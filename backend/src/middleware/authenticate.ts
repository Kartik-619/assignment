import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UnauthorizedError } from "../errors/AppError";
import type { JwtPayload } from "../types";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Missing or invalid authorization token"));
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return next(new UnauthorizedError("Missing or invalid authorization token"));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret) as JwtPayload;
    if (!payload.userId || !payload.role) {
      return next(new UnauthorizedError("Invalid token payload"));
    }
    req.user = { userId: payload.userId, role: payload.role };
    next();
  } catch {
    return next(new UnauthorizedError("Invalid or expired token"));
  }
}
