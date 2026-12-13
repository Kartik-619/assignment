import { randomUUID } from "crypto";
import type { IUserRepository } from "../interfaces/IUserRepository";
import type { User, CreateUserData } from "../../entities/User";

export class InMemoryUserRepository implements IUserRepository {
  private readonly users = new Map<string, User>();
  private readonly emailIndex = new Map<string, string>();

  async create(data: CreateUserData): Promise<User> {
    const now = new Date();
    const user: User = {
      id: randomUUID(),
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    this.emailIndex.set(user.email, user.id);
    return { ...user };
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const id = this.emailIndex.get(email.toLowerCase());
    if (!id) return null;
    return this.findById(id);
  }

  async clear(): Promise<void> {
    this.users.clear();
    this.emailIndex.clear();
  }
}
