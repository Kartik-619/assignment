import { InMemoryUserRepository } from "../repositories/implementations/InMemoryUserRepository";
import { InMemoryEventRepository } from "../repositories/implementations/InMemoryEventRepository";
import { InMemoryBookingRepository } from "../repositories/implementations/InMemoryBookingRepository";
import { PrismaUserRepository } from "../repositories/implementations/PrismaUserRepository";
import { PrismaEventRepository } from "../repositories/implementations/PrismaEventRepository";
import { PrismaBookingRepository } from "../repositories/implementations/PrismaBookingRepository";
import type { IUserRepository } from "../repositories/interfaces/IUserRepository";
import type { IEventRepository } from "../repositories/interfaces/IEventRepository";
import type { IBookingRepository } from "../repositories/interfaces/IBookingRepository";
import { AuthService } from "../services/AuthService";
import { EventService } from "../services/EventService";
import { BookingService } from "../services/BookingService";
import { AuthController } from "../controllers/AuthController";
import { EventController } from "../controllers/EventController";
import { BookingController } from "../controllers/BookingController";
import { InMemoryOperationCoordinator, type IOperationCoordinator } from "../utils/operationCoordinator";
import { PrismaOperationCoordinator } from "../utils/prismaOperationCoordinator";
import { env, type RepositoryMode } from "../config/env";

export interface ContainerOptions {
  mode?: RepositoryMode;
  userRepository?: IUserRepository;
  eventRepository?: IEventRepository;
  bookingRepository?: IBookingRepository;
  operationCoordinator?: IOperationCoordinator;
}

export class Container {
  public readonly mode: RepositoryMode;
  public readonly userRepository: IUserRepository;
  public readonly eventRepository: IEventRepository;
  public readonly bookingRepository: IBookingRepository;
  public readonly operationCoordinator: IOperationCoordinator;

  public readonly authService: AuthService;
  public readonly eventService: EventService;
  public readonly bookingService: BookingService;

  public readonly authController: AuthController;
  public readonly eventController: EventController;
  public readonly bookingController: BookingController;

  constructor(options: ContainerOptions = {}) {
    this.mode = options.mode ?? "memory";

    if (this.mode === "prisma") {
      this.userRepository = options.userRepository ?? new PrismaUserRepository();
      this.eventRepository = options.eventRepository ?? new PrismaEventRepository();
      this.bookingRepository = options.bookingRepository ?? new PrismaBookingRepository();
      this.operationCoordinator =
        options.operationCoordinator ?? new PrismaOperationCoordinator();
    } else {
      this.userRepository = options.userRepository ?? new InMemoryUserRepository();
      this.eventRepository = options.eventRepository ?? new InMemoryEventRepository();
      this.bookingRepository = options.bookingRepository ?? new InMemoryBookingRepository();
      this.operationCoordinator =
        options.operationCoordinator ?? new InMemoryOperationCoordinator();
    }

    this.authService = new AuthService(this.userRepository);
    this.eventService = new EventService(this.eventRepository);
    this.bookingService = new BookingService(
      this.bookingRepository,
      this.eventRepository,
      this.userRepository,
      this.operationCoordinator
    );

    this.authController = new AuthController(this.authService);
    this.eventController = new EventController(this.eventService);
    this.bookingController = new BookingController(this.bookingService);
  }
}

export function createContainer(mode: RepositoryMode = env.repositoryMode): Container {
  return new Container({ mode });
}

let singleton: Container | undefined;

export function getContainer(): Container {
  singleton ??= createContainer();
  return singleton;
}
