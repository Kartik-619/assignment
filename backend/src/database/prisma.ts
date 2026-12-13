import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, PrismaClient } from "@prisma/client";
import { env } from "../config/env";

export type PrismaDb = PrismaClient | Prisma.TransactionClient;

const transactionStorage = new AsyncLocalStorage<Prisma.TransactionClient>();

let prismaClient: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  if (!prismaClient) {
    if (!env.databaseUrl) {
      throw new Error(
        "Missing required environment variable: DATABASE_URL. Configure PostgreSQL before using the Prisma repositories."
      );
    }
    prismaClient = new PrismaClient({
      datasourceUrl: env.databaseUrl,
    });
  }
  return prismaClient;
}

export function resolvePrisma(base: PrismaDb): PrismaDb {
  return transactionStorage.getStore() ?? base;
}

export function runInTransaction<T>(client: PrismaClient, work: () => Promise<T>): Promise<T> {
  return client.$transaction(
    async (tx) => transactionStorage.run(tx, work),
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5_000,
      timeout: 15_000,
    }
  );
}

export async function connectPrisma(): Promise<void> {
  await getPrismaClient().$connect();
}

export async function disconnectPrisma(): Promise<void> {
  if (!prismaClient) return;
  await prismaClient.$disconnect();
  prismaClient = undefined;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
