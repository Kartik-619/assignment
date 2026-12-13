import type { User as PrismaUser } from "@prisma/client";
import type { IUserRepository } from "../interfaces/IUserRepository";
import type { User, CreateUserData } from "../../entities/User";
import { ConflictError } from "../../errors/AppError";
import {
  getPrismaClient,
  isPrismaError,
  resolvePrisma,
  type PrismaDb,
} from "../../database/prisma";

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaDb = getPrismaClient()) {}

  private get db(): PrismaDb {
    return resolvePrisma(this.prisma);
  }

  async create(data: CreateUserData): Promise<User> {
    try {
      const user = await this.db.user.create({
        data: {
          name: data.name,
          email: data.email.toLowerCase().trim(),
          passwordHash: data.passwordHash,
          role: data.role,
        },
      });
      return this.toDomain(user);
    } catch (error) {
      if (isPrismaError(error, "P2002")) {
        throw new ConflictError("Email already exists");
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.db.user.findUnique({ where: { id } });
    return user ? this.toDomain(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.db.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    return user ? this.toDomain(user) : null;
  }

  async clear(): Promise<void> {
    await this.db.user.deleteMany();
  }

  private toDomain(user: PrismaUser): User {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
