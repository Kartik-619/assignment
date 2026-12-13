import type { PrismaClient } from "@prisma/client";
import type { IOperationCoordinator } from "./operationCoordinator";
import { getPrismaClient, runInTransaction } from "../database/prisma";

/**
 * Runs multi-repository booking/cancellation workflows inside a single
 * PostgreSQL transaction. Repositories resolve the active transaction client
 * through AsyncLocalStorage, so the service layer stays persistence-agnostic.
 */
export class PrismaOperationCoordinator implements IOperationCoordinator {
  constructor(private readonly client: PrismaClient = getPrismaClient()) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    return runInTransaction(this.client, work);
  }
}
