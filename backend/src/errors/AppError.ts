export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode: number, code: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Insufficient permissions") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", code = "NOT_FOUND") {
    super(message, 404, code);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = "CONFLICT") {
    super(message, 409, code);
  }
}

export class EventNotFoundError extends NotFoundError {
  constructor(message = "Event not found") {
    super(message, "EVENT_NOT_FOUND");
  }
}

export class BookingNotFoundError extends NotFoundError {
  constructor(message = "Booking not found") {
    super(message, "BOOKING_NOT_FOUND");
  }
}

export class InsufficientSeatsError extends ConflictError {
  constructor(message = "Insufficient seats available") {
    super(message, "INSUFFICIENT_SEATS");
  }
}

export class InvalidTicketQuantityError extends ValidationError {
  constructor(message = "Ticket quantity must be a positive whole number") {
    super(message);
  }
}

export class EventAlreadyStartedError extends ConflictError {
  constructor(message = "Event has already started") {
    super(message, "EVENT_ALREADY_STARTED");
  }
}

export class BookingAlreadyCancelledError extends ConflictError {
  constructor(message = "Booking is already cancelled") {
    super(message, "BOOKING_ALREADY_CANCELLED");
  }
}

export class UnauthorizedBookingAccessError extends ForbiddenError {
  constructor(message = "You do not have permission to access this booking") {
    super(message);
  }
}

export class InvalidBookingOperationError extends AppError {
  constructor(message: string) {
    super(message, 400, "INVALID_BOOKING_OPERATION");
  }
}
