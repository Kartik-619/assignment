import type { User, CreateUserData } from "../../entities/User";

export interface IUserRepository {
  create(data: CreateUserData): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  clear(): Promise<void>;
}
