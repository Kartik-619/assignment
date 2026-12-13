import bcrypt from "bcryptjs";
import type { IUserRepository } from "../repositories/interfaces/IUserRepository";
import { env } from "../config/env";

export interface SeedAdminOptions {
  name?: string;
  email?: string;
  password?: string;
}

export async function seedAdminUser(
  userRepository: IUserRepository,
  options: SeedAdminOptions = {}
): Promise<void> {
  const name = options.name ?? env.adminName;
  const email = (options.email ?? env.adminEmail).toLowerCase();
  const password = options.password ?? env.adminPassword;

  const existing = await userRepository.findByEmail(email);
  if (existing) return;
  const passwordHash = await bcrypt.hash(password, 10);
  await userRepository.create({
    name,
    email,
    passwordHash,
    role: "ADMIN",
  });
}
