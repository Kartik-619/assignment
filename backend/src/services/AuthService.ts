import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { IUserRepository } from "../repositories/interfaces/IUserRepository";
import type { JwtPayload, Role } from "../types";
import type { User } from "../entities/User";
import { ConflictError, UnauthorizedError } from "../errors/AppError";
import { env } from "../config/env";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResult {
  token: string;
  user: SafeUser;
}

export class AuthService {
  constructor(private readonly userRepository: IUserRepository) {}

  async register(input: RegisterInput): Promise<SafeUser> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError("Email already exists");
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.userRepository.create({
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      passwordHash,
      role: "USER",
    });
    return this.toSafeUser(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid credentials");
    }
    const token = this.signToken(user);
    return { token, user: this.toSafeUser(user) };
  }

  async getById(id: string): Promise<User | null> {
    return this.userRepository.findById(id);
  }

  private signToken(user: User): string {
    const payload: JwtPayload = { userId: user.id, role: user.role };
    // Cast needed due to jsonwebtoken type defs + exactOptionalPropertyTypes
    return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn } as SignOptions);
  }

  toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
